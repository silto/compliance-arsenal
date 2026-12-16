import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readProgress, saveProgress } from '../src/progress.mjs';

const cli = fileURLToPath(new URL('../src/cli.mjs', import.meta.url));
const inputs = {
  package: { reference: 'package.txt', revision: 'one' },
  report: { reference: 'report.txt', revision: 'one' },
  policy: { reference: 'policy.txt', revision: 'one' },
};
const shared = {
  sharedInputs: ['report'],
  steps: [
    { id: 'release-evidence', status: 'open', reason: 'Release test cites the package digest.' },
    {
      id: 'annex-i-part-ii-1-sbom',
      status: 'open',
      reason: 'Report verifies the inventory for this build.',
    },
  ],
};

function assessment(t) {
  const root = mkdtempSync(join(tmpdir(), 'evidence-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const file = join(root, 'record.md');
  const data = join(root, 'input.json');
  function write(value) {
    writeFileSync(data, JSON.stringify(value));
    return data;
  }
  function read(view = 'full', observed = inputs) {
    return readProgress(file, write(observed), { view });
  }
  function patch(changes) {
    return saveProgress(file, write(changes), readProgress(file).revision, { patch: true });
  }
  saveProgress(
    file,
    write({
      version: 2,
      assessment: {
        id: 'product',
        regulation: 'cra',
        sourceVersion: '2024/2847',
        scope: 'Desktop',
        workflow: 'preparation',
        workflowVersion: '2',
        stage: 'Review',
      },
      inputs,
      steps: [],
      approvals: [],
      deliverables: [],
      publication: { status: 'unissued' },
    }),
    'missing',
    { seed: true },
  );
  return { file, read, patch };
}

test('one observation supports explicit findings independently, with selective rechecks', (t) => {
  const { file, read, patch } = assessment(t);
  patch({
    steps: [
      { id: 'release-evidence', inputs: ['package'] },
      {
        id: 'reporting-readiness',
        inputs: ['policy'],
        reason: 'The support lead verified the reporting procedure.',
      },
    ],
  });
  execFileSync(
    process.execPath,
    [cli, 'progress-save', '--record', file, '--revision', read().revision, '--patch', '-'],
    { input: JSON.stringify(shared) },
  );
  const linked = read();
  const ids = ['release-evidence', 'annex-i-part-ii-1-sbom', 'reporting-readiness'];
  const selected = (result) => ids.map((id) => result.steps.find((row) => row.id === id));
  const rows = selected(linked);
  assert.deepEqual(
    rows.map((row) => row.inputs),
    [['package', 'report'], ['report'], ['policy']],
  );
  assert.deepEqual(
    rows.map((row) => row.status),
    ['ready', 'ready', 'ready'],
  );
  assert.deepEqual(
    rows.slice(0, 2).map((row) => row.reason),
    shared.steps.map((step) => step.reason),
  );
  patch({ steps: rows.map((row) => ({ id: row.id, status: 'complete', reviewed: row.binding })) });
  assert.deepEqual(
    selected(read()).map((row) => row.status),
    ['complete', 'complete', 'complete'],
  );
  const revised = (id) => ({ ...inputs, [id]: { ...inputs[id], revision: 'two' } });
  assert.deepEqual(
    selected(read('full', revised('package'))).map((row) => row.status),
    ['recheck', 'complete', 'complete'],
  );
  assert.deepEqual(
    selected(read('full', revised('report'))).map((row) => row.status),
    ['recheck', 'recheck', 'complete'],
  );
  assert.deepEqual(
    selected(read('full', { ...inputs, report: null })).map((row) => row.status),
    ['verify-inputs', 'verify-inputs', 'complete'],
  );
});

test('shared evidence cannot erase prerequisites, supply approval or apply a blanket conclusion', (t) => {
  const { read, patch } = assessment(t);
  patch({
    steps: [
      { id: 'release-evidence', dependsOn: ['scope-route'] },
      { id: 'annex-i-part-ii-1-sbom', inputs: ['package'], requiresApproval: true },
    ],
  });
  const first = read();
  const [a, b] = shared.steps;
  for (const changes of [
    { sharedInputs: [] },
    { sharedInputs: ['unknown'] },
    { steps: [a] },
    { steps: [a, a] },
    { steps: [a, { ...b, reason: ' ' + a.reason.toUpperCase() }] },
    { steps: [a, { ...b, id: 'missing' }] },
    { steps: [a, { ...b, reason: undefined }] },
    { steps: [a, { ...b, status: undefined }] },
    { steps: [{ ...a, dependsOn: [] }, b] },
    { steps: [a, { ...b, inputs: [] }] },
    { steps: [a, { ...b, requiresApproval: false }] },
    { steps: [a, { ...b, status: 'complete' }] },
  ])
    assert.throws(() => patch({ ...shared, ...changes }));
  assert.equal(first.revision, read().revision);
  patch(shared);
  const review = read();
  assert.equal(review.steps.find((row) => row.id === a.id).status, 'depends-on');
  assert.equal(review.steps.find((row) => row.id === b.id).status, 'needs-approval');
  assert.equal(review.handoff.distributionAuthorized, false);
});

test('identified work leads the queue and untouched checks stay distinct from actual blockers', (t) => {
  const { file, read, patch } = assessment(t);
  const count = read().steps.length;
  assert.equal(read('summary').unassessedCount, count);
  const [a, b] = shared.steps;
  patch({
    ...shared,
    steps: [
      a,
      {
        ...b,
        status: 'waiting-for-evidence',
        owner: 'Engineering',
        resolvedWhen: 'Engineering validates the inventory against the installed package.',
      },
    ],
  });
  const summary = read('summary');
  assert.equal(summary.outcome, 'continue');
  assert.equal(summary.next.id, a.id);
  assert.equal(summary.unassessedCount, count - 2);
  assert.equal(summary.activeCount, 1);
  assert.equal(summary.blockerCount, 1);
  assert.equal(summary.blockers[0].id, b.id);
  const queue = read('queue');
  assert.equal(queue.rows[0].id, a.id);
  assert.equal(queue.rows[1].unassessed, true);
  assert.ok(read('coverage').coverage.unassessed.includes(queue.rows[1].id));
  assert.match(readFileSync(file, 'utf8'), /1 active · 1 blocked · \d+ unassessed/);
  patch({ steps: [{ id: a.id, status: 'complete', reviewed: summary.next.binding }] });
  const handoff = read('handoff');
  assert.equal(handoff.handoff.outcome, 'continue');
  assert.equal(handoff.next.unassessed, true);
  assert.equal(handoff.handoff.activeCount, 0);
  assert.equal(handoff.handoff.unassessedCount, count - 2);
  assert.equal(handoff.handoff.blockerCount, 1);
});

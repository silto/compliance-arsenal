import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const cli = fileURLToPath(new URL('../src/cli.mjs', import.meta.url));

function step(id, title, action, dependsOn = [], requiresApproval = false) {
  return {
    id,
    title,
    action,
    dependsOn,
    requiresApproval,
    owner: 'Fictional release lead',
    status: 'open',
    reason: action,
    inputs: [],
  };
}

function fixture(t) {
  const product = mkdtempSync(join(tmpdir(), 'cra-lifecycle-'));
  t.after(() => rmSync(product, { recursive: true, force: true }));
  const file = (name) => join(product, name);
  const write = (name, value) =>
    writeFileSync(file(name), typeof value === 'string' ? value : JSON.stringify(value));
  const evidence = (path) => ({
    path,
    sha256: createHash('sha256')
      .update(readFileSync(file(path)))
      .digest('hex'),
  });

  function command(name, record, { args = [], input, exit = 0 } = {}) {
    const result = spawnSync(process.execPath, [cli, name, '--record', file(record), ...args], {
      encoding: 'utf8',
      input: input === undefined ? undefined : JSON.stringify(input),
      timeout: 5000,
    });
    assert.ifError(result.error);
    assert.equal(result.status, exit, result.stderr || result.stdout);
    return JSON.parse(result.stdout);
  }

  const checkpoint = 'Assessment.md';
  const tracked = new Map();
  function track(state, stepId, id, reference) {
    tracked.set(id, reference);
    state.inputs[id] = { reference, revision: evidence(reference).sha256 };
    state.steps.find((entry) => entry.id === stepId).inputs.push(id);
  }

  function read() {
    const input = Object.fromEntries(
      Array.from(tracked, ([id, reference]) => [
        id,
        { reference, revision: evidence(reference).sha256 },
      ]),
    );
    return command('progress-read', checkpoint, {
      args: ['--view', 'full', '--observed', '-'],
      input,
    });
  }
  function save(state, revision) {
    command('progress-save', checkpoint, {
      args: ['--revision', revision, '--state', '-'],
      input: state,
    });
  }
  function expectNext(id, status) {
    const current = read();
    assert.equal(current.next?.id, id, JSON.stringify(current.steps));
    assert.equal(current.next.status, status);
    return current;
  }
  function approve(id) {
    const { state, next, revision } = expectNext(id, 'needs-approval');
    state.approvals.push({
      step: id,
      decision: 'granted',
      binding: next.binding,
      by: 'Fictional manufacturer',
      at: '2026-12-08T10:00:00Z',
    });
    save(state, revision);
    return expectNext(id, 'approved');
  }
  function complete(current, reason) {
    Object.assign(
      current.state.steps.find(({ id }) => id === current.next.id),
      {
        status: 'complete',
        reviewed: current.next.binding,
        reason,
      },
    );
  }

  write('inventory.cdx.json', { bomFormat: 'CycloneDX', components: [] });
  function release(number, { applicationId = 'example.paper-fern', channel = 'production' } = {}) {
    const path = `build-${number}.txt`;
    write(path, `Synthetic build ${applicationId}/${number}`);
    return {
      schemaVersion: 1,
      productId: 'paper-fern',
      platform: 'desktop',
      channel,
      build: { applicationId, version: '2.4', number },
      source: { status: 'recorded', revision: 'a'.repeat(40) },
      artifact: evidence(path),
      inventories: [
        {
          label: 'Desktop dependencies',
          scope: 'Packaged dependencies of the synthetic desktop build',
          tool: 'Fixture inventory',
          toolVersion: '1.0',
          file: evidence('inventory.cdx.json'),
        },
      ],
    };
  }
  function receipt(record) {
    const { build, channel } = record;
    const path = `receipt-${build.number}.json`;
    write(path, { ...build, channel, availableToCustomers: channel === 'production' });
    return { build, receipt: evidence(path) };
  }
  function check(name, record, exit = 0) {
    write(name, record);
    return command('release-check', name, { exit });
  }

  return { write, track, read, save, expectNext, approve, complete, release, receipt, check };
}

test('one coordinated release preserves unaffected work and requires evidence for each gate', (t) => {
  const product = fixture(t);
  const state = {
    version: 2,
    assessment: {
      id: 'paper-fern-desktop',
      regulation: 'cra',
      sourceVersion: '2024/2847',
      scope: 'Paper Fern desktop 2.4',
      workflow: 'release-gate',
      workflowVersion: '2',
      stage: 'assessment',
    },
    inputs: {},
    steps: [
      step(
        'recovery',
        'Annex I Part I point 2(h) · Essential functions',
        'Verify the existing offline recovery check.',
      ),
      step(
        'fix',
        'Annex I Part I point 2(g) · Data minimization',
        'Remove the unused analytics identifier.',
        ['recovery'],
        true,
      ),
      step('preview', 'Retest the scoped fix', 'Verify the preview uses no analytics identifier.', [
        'fix',
      ]),
      step(
        'build',
        'Build the coordinated candidate',
        'Build the frozen desktop revision.',
        ['preview'],
        true,
      ),
      step(
        'release',
        'Authorize distribution',
        'Distribute the verified desktop build on production.',
        ['build'],
        true,
      ),
    ],
    approvals: [],
    deliverables: [{ name: 'Production availability receipt', status: 'planned' }],
    publication: { status: 'unissued' },
  };
  product.write('Assessment.md', '# Paper Fern assessment\n');
  product.write('recovery.txt', 'The existing offline recovery test passed.');
  product.write('proposal.txt', 'Remove the unused analytics identifier. Keep the existing event.');
  product.write('build-plan.txt', 'Build the desktop package in the approved release environment.');
  product.write('release-target.txt', 'Paper Fern desktop production channel.');
  product.write('Team ideas.md', 'Optional: Explore a custom adoption dashboard.');
  product.track(state, 'recovery', 'recovery-result', 'recovery.txt');
  product.track(state, 'fix', 'implementation-scope', 'proposal.txt');
  product.track(state, 'build', 'build-plan', 'build-plan.txt');
  product.track(state, 'release', 'release-target', 'release-target.txt');
  const revision = createHash('sha256').update('# Paper Fern assessment\n').digest('hex');
  product.save(state, revision);

  const recovery = product.expectNext('recovery', 'ready');
  product.complete(recovery, 'The existing safeguard meets the reviewed need.');
  product.save(recovery.state, recovery.revision);

  const fix = product.approve('fix');
  product.complete(fix, 'The approved change removes only the unused identifier.');
  const preview = product.release('27', { channel: 'preview' });
  preview.distribution = product.receipt(preview);
  assert.equal(product.check('preview.json', preview).distribution.status, 'matched');
  product.write('preview-check.txt', 'Preview build 27 collected no unused analytics identifier.');
  product.track(fix.state, 'preview', 'preview-result', 'preview-check.txt');
  product.save(fix.state, fix.revision);

  const unrelated = product.release('116', { applicationId: 'example.optional-service' });
  unrelated.distribution = product.receipt(unrelated);
  assert.equal(product.check('other-production.json', unrelated).distribution.status, 'matched');
  const retest = product.expectNext('preview', 'ready');
  assert.equal(retest.steps.find(({ id }) => id === 'release').status, 'depends-on');
  product.complete(retest, 'The recorded preview retest passed.');
  product.write('frozen-source.txt', 'Production build 28 uses source ' + 'a'.repeat(40));
  product.track(retest.state, 'build', 'frozen-revision', 'frozen-source.txt');
  product.save(retest.state, retest.revision);

  const buildGate = product.approve('build');
  const candidate = product.release('28');
  const buildCheck = product.check('build-evidence.json', candidate);
  assert.equal(buildCheck.artifact.status, 'verified');
  assert.equal(buildCheck.source.status, 'recorded');
  assert.equal(buildCheck.distribution.status, 'pending');
  product.complete(buildGate, 'Reviewed build 28 matches the frozen revision.');
  product.track(buildGate.state, 'release', 'build-review', 'build-evidence.json');
  product.track(buildGate.state, 'release', 'build-artifact', candidate.artifact.path);
  product.save(buildGate.state, buildGate.revision);

  const productionGate = product.approve('release');
  product.write(candidate.artifact.path, 'Different build bytes at the candidate location');
  const stale = product.expectNext('release', 'recheck');
  assert.deepEqual(stale.next.changedInputs, ['build-artifact']);
  assert.ok(
    stale.steps.filter(({ id }) => id !== 'release').every((row) => row.status === 'complete'),
  );
  assert.equal(product.check('bad-artifact.json', candidate, 1).artifact.status, 'hash-mismatch');
  product.write(candidate.artifact.path, 'Synthetic build example.paper-fern/28');
  assert.equal(product.expectNext('release', 'approved').next.binding, productionGate.next.binding);

  for (const otherReceipt of [preview.distribution, unrelated.distribution]) {
    const wrong = product.check('mismatch.json', { ...candidate, distribution: otherReceipt }, 1);
    assert.equal(wrong.distribution.receipt.status, 'verified');
    assert.equal(wrong.distribution.status, 'mismatch');
  }

  const distribution = product.receipt(candidate);
  const availability = product.check('production.json', { ...candidate, distribution });
  assert.equal(availability.distribution.status, 'matched');
  assert.deepEqual(availability.distribution.build, candidate.build);
  assert.equal(availability.distribution.receipt.status, 'verified');

  const approved = product.expectNext('release', 'approved');
  product.complete(approved, 'Exact build 28 has a matching production confirmation.');
  Object.assign(approved.state.deliverables[0], {
    status: 'complete',
    dependsOn: ['release'],
    reference: 'production.json',
  });
  product.save(approved.state, approved.revision);
  const closed = product.read();
  assert.equal(closed.next, null);
  assert.equal(closed.handoff.outcome, 'targeted-review-only');
  assert.equal(closed.state.deliverables[0].reference, 'production.json');
  assert.equal(closed.state.publication.status, 'unissued');
  assert.doesNotMatch(JSON.stringify(closed.state), /dashboard/i);
});

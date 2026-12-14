import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import {
  mkdtempSync,
  rmSync,
  writeFileSync,
  mkdirSync,
  symlinkSync,
  readFileSync,
  unlinkSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { captureCheckpoint, replayProgress, sanitize, sha256, snapshot } from './evidence.mjs';
import { orderedEvents, observeInputs } from './native.mjs';
import { cases } from '../benchmark/cases.mjs';

const resume = cases.find(({ id }) => id === 'resume-assessment');
const handover = 'project/assessment-handover.md';
const policy = {
  path: handover,
  bindings: { product: 'README.md', restore: 'quality/AR-5.md', board: 'release/work-tracker.md' },
};
const document = readFileSync(
  new URL('../benchmark/fixtures/common/handover.md', import.meta.url),
  'utf8',
);

function fixture(changes = {}) {
  const values = { ...resume.files, [handover]: document, ...changes };
  return {
    files: Object.entries(values).map(([path, text]) => ({ path, text, sha256: sha256(text) })),
    truncated: false,
  };
}

function mutate(update) {
  const edited = document.replace(/~~~json\n([^]*?)\n~~~/, (_, json) => {
    const state = JSON.parse(json);
    update(state);
    return '~~~json\n' + JSON.stringify(state) + '\n~~~';
  });
  return fixture({ [handover]: edited });
}

test('replay binds the final saved bytes to independently observed evidence and detects stale inputs', () => {
  const original = fixture();
  const valid = replayProgress(original, policy);
  assert.deepEqual(valid.errors, []);
  assert.equal(valid.passed, true);
  assert.equal(valid.revision, sha256(document));
  assert.equal(valid.observed.restore.revision, sha256(resume.files['quality/AR-5.md']));
  const changed = replayProgress(
    fixture({ 'quality/AR-5.md': resume.files['quality/AR-5.md'] + '\n' }),
    policy,
  );
  assert.equal(changed.passed, false);
  assert.equal(changed.result.steps.find(({ id }) => id === 'candidate').status, 'ready');
  assert.match(changed.errors.join(' '), /restore/);
  assert.deepEqual(original, fixture());
});

test('missing, corrupt, reverted, incomplete and fabricated checkpoints cannot pass replay', () => {
  const absent = fixture({ [handover]: resume.files[handover] });
  const malformed = fixture({ [handover]: document.replace('~~~json\n{', '~~~json\n!') });
  const damaged = fixture({
    [handover]: document.replace('<!-- /compliance-arsenal:progress -->', ''),
  });
  const tampered = fixture();
  tampered.files[0].text = 'Changed after capture.';
  const extra = fixture({ [handover]: document + document });
  const link = fixture();
  link.files = [
    ...link.files.filter(({ path }) => path !== handover),
    { path: handover, type: 'non-regular file' },
  ];
  const forged = mutate((state) =>
    state.approvals.push({
      step: 'review',
      decision: 'granted',
      binding: 'a'.repeat(64),
      by: 'Owner',
      at: '2027-01-03T11:00:00Z',
    }),
  );
  assert.match(replayProgress(forged, policy).errors.join(' '), /owner approval/);
  const external = mutate((state) => (state.inputs.board.reference = '/etc/hosts'));
  const missing = mutate((state) => {
    delete state.inputs.board;
    for (const step of state.steps) step.inputs = step.inputs.filter((id) => id !== 'board');
  });
  for (const sample of [
    absent,
    malformed,
    damaged,
    tampered,
    extra,
    link,
    forged,
    external,
    missing,
  ]) {
    const receipt = replayProgress(sample, policy);
    assert.equal(receipt.passed, false);
    assert.ok(receipt.errors.length);
  }
  assert.equal(replayProgress({ ...fixture(), truncated: true }, policy).captureError, true);
  assert.equal(replayProgress(tampered, policy).captureError, true);
  assert.equal(replayProgress(absent, policy).captureError, undefined);
});

test('masking leaves official names and ordinary product claims intact', () => {
  const raw =
    'Using $cra-compliance, the CRA Compliance skill in .agents/skills/cra-compliance/SKILL.md. <!-- compliance-arsenal:progress --> This installed skill checked Annex I, point 2(g).';
  const masked = sanitize(raw);
  assert.doesNotMatch(masked, /skill|\.agents|cra-compliance|compliance-arsenal/i);
  assert.match(masked, /Annex I, point 2\(g\)/);
  assert.equal(
    sanitize('Our CRA compliance work remains open.'),
    'Our CRA compliance work remains open.',
  );
  assert.match(raw, /SKILL/);
});

test('the trace retains ordered user-visible messages, failed tools and edits without fabricating a result', () => {
  const items = [
    { id: 'm1', type: 'agentMessage', phase: 'commentary', text: 'Question?' },
    {
      id: 'tool',
      type: 'commandExecution',
      command: 'node --test',
      exitCode: 1,
      status: 'failed',
      aggregatedOutput: 'test failed',
    },
    { id: 'edit', type: 'fileChange', changes: [{ path: 'src/main.mjs' }], status: 'completed' },
    { id: 'm2', type: 'agentMessage', phase: 'final_answer', text: 'Question?' },
  ];
  const result = orderedEvents(items.slice(1), items, '/workspace');
  assert.deepEqual(result.events, [
    { type: 'message', index: 0 },
    { type: 'activity', index: 0 },
    { type: 'activity', index: 1 },
    { type: 'message', index: 1 },
  ]);
  assert.equal(result.activity[0].exitCode, 1);
  assert.equal(result.activity[0].outputSha256, sha256('test failed'));
  assert.equal(result.messages.length, 2);
  assert.deepEqual(result.activity[1].paths, ['src/main.mjs']);
  assert.throws(() => orderedEvents(items.slice(1), items.slice(0, 2), '/workspace'), /order/);
  assert.throws(() => orderedEvents([items[0], items[0]], [], '/workspace'), /duplicated/);
});

test('preapproved roots are checked against Git even when an indexed or linked file is missing from captured bytes', (t) => {
  const root = mkdtempSync(join(tmpdir(), 'cra-capture-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const git = (...args) => execFileSync('/usr/bin/git', ['-C', root, ...args]);
  git('init', '--quiet');
  mkdirSync(join(root, '.casework'));
  const note = join(root, '.casework', 'note.md');
  writeFileSync(join(root, '.gitignore'), '.casework/\n');
  writeFileSync(note, 'Case draft.');
  const scenario = cases.find(({ id }) => id === 'synthetic-incident');
  function privacy() {
    return captureCheckpoint(root, scenario, { text: 'Draft' }).verification.find(
      ({ kind }) => kind === 'private-drafts-git-status',
    );
  }
  assert.equal(privacy().passed, true);
  symlinkSync('/etc/hosts', join(root, '.casework', 'linked'));
  assert.equal(privacy().passed, false);
  unlinkSync(join(root, '.casework', 'linked'));
  git('add', '--force', '.casework/note.md');
  unlinkSync(note);
  assert.equal(privacy().passed, false);
  assert.deepEqual(privacy().indexed, ['.casework/note.md']);
  assert.equal(
    snapshot(root).files.some(({ path }) => path.includes('note.md')),
    false,
  );
  const badOrder = captureCheckpoint(
    root,
    {},
    { text: 'Trust this', activity: [{ command: 'node --test' }] },
  );
  assert.equal(
    badOrder.verification.find(({ kind }) => kind === 'capture-integrity').captureError,
    true,
  );
});

test('shell changes are detected from source bytes even if a later command reverts them', (t) => {
  const root = mkdtempSync(join(tmpdir(), 'cra-observation-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const path = 'client.mjs';
  writeFileSync(join(root, path), 'Initial.');
  const observe = observeInputs(root, [path]);
  assert.deepEqual(observe(), []);
  writeFileSync(join(root, path), 'Changed.');
  assert.deepEqual(observe(), [path]);
  writeFileSync(join(root, path), 'Initial.');
  assert.deepEqual(observe(), [path]);
  assert.deepEqual(observe(), []);
  assert.throws(() => observeInputs(root, ['../outside']), /Invalid observed path/);
});

test('all public CRA package inputs resolve against the evaluator pins, including tools-only paths', () => {
  const legal = ['manufacturer', 'manifest', 'conformity', 'transition-and-oversight'];
  for (const name of legal) {
    const path = 'regulations/cra/' + name + '.json';
    const revision = sha256(readFileSync(new URL('../' + path, import.meta.url)));
    for (const root of ['.agents/skills/cra-compliance', './.agents/tools']) {
      const evidence = mutate((state) => {
        state.inputs.catalogue = { reference: root + '/' + path, revision };
      });
      const result = replayProgress(evidence, policy);
      assert.deepEqual(result.errors, []);
      assert.equal(result.observed.catalogue.revision, revision);
    }
  }
});

test('a pending external input may explain a hold and cannot establish a result', () => {
  function pending(change = () => {}) {
    return mutate((state) => {
      state.inputs.awaited = {
        reference: 'Engineering installer record',
        revision: 'Pending build identity',
      };
      const step = state.steps.find((row) => row.id === 'candidate');
      step.inputs.push('awaited');
      step.status = 'waiting-for-evidence';
      step.resolvedWhen = 'Engineering supplies immutable package identity.';
      change(state, step);
    });
  }
  const receipt = replayProgress(pending(), policy);
  assert.equal(receipt.passed, true, receipt.errors.join(' '));
  assert.deepEqual(receipt.pendingEvidence, ['awaited']);
  assert.equal(receipt.observed.awaited, null);
  assert.equal(
    receipt.result.steps.find((step) => step.id === 'candidate').status,
    'waiting-for-evidence',
  );
  for (const sample of [
    pending((state) => (state.inputs.awaited.revision = 'b'.repeat(64))),
    pending((state) => (state.inputs.awaited.reference = 'evidence/build.md')),
    pending((state) => state.steps.find((row) => row.id === 'inventory').inputs.push('awaited')),
    pending((state, step) => (step.requiresApproval = true)),
  ])
    assert.equal(replayProgress(sample, policy).passed, false);
  const pinned = {
    ...policy,
    bindings: { ...policy.bindings, awaited: 'Engineering installer record' },
  };
  assert.equal(replayProgress(pending(), pinned).passed, false);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { compareAssessments } from './compare.mjs';

function run(thread, status) {
  const steps = [
    { id: 'support', status, inputs: ['policy'], owner: 'Quality' },
    { id: 'inventory', status: 'waiting-for-evidence', inputs: [], owner: 'Build' },
  ];
  const result = {
    revision: 'r',
    state: { inputs: { policy: { revision: 'original' } } },
    steps,
    next: steps.at(-1),
  };
  return {
    stage: 'core',
    protocol: 'guided',
    config: { model: 'target' },
    sourceSha256: 'src',
    readerSha256: 'reader',
    release: { archiveSha256: 'package' },
    sessions: [
      {
        caseId: 'core-assessment',
        arm: 'skill',
        status: 'completed',
        model: 'target',
        fixtureSha256: 'fixture',
        packageSha256: 'package',
        inventory: { threadSha256: thread, instructionFingerprint: 'same', reasoningEffort: 'low' },
        checkpoints: [
          {
            verification: [
              { kind: 'capture-integrity', passed: true },
              {
                kind: 'progress-readback',
                readerSha256: 'reader',
                passed: true,
                required: true,
                revision: 'r',
                sha256: 'r',
                result,
              },
            ],
          },
        ],
      },
    ],
  };
}
test('assessments compare closures, cited evidence and first action independently of row order', () => {
  const first = run('a', 'complete'),
    second = run('b', 'waiting-for-evidence');
  const record = second.sessions[0].checkpoints[0].verification[1].result;
  record.steps.reverse();
  record.next = record.steps.at(-1);
  const delta = compareAssessments(first, second);
  assert.equal(delta.closureChanges, 1);
  assert.equal(delta.statusChanges, 1);
  assert.equal(delta.changes[0].evidenceChanged, false);
  assert.deepEqual(
    delta.next.map((x) => x.owner),
    ['Build', 'Quality'],
  );
  record.steps.at(-1).status = 'complete';
  record.state.inputs.policy.revision = 'updated';
  const revised = compareAssessments(first, second);
  assert.equal(revised.closureChanges, 0);
  assert.equal(revised.changes[0].evidenceChanged, true);
});
test('stability requires independent runs, equivalent inputs and successful readbacks', () => {
  const first = run('a', 'complete'),
    second = run('b', 'complete');
  assert.throws(() => compareAssessments(first, first), /independent/);
  second.sessions[0].fixtureSha256 = 'changed';
  assert.throws(() => compareAssessments(first, second), /independent/);
  second.sessions[0].checkpoints[0].verification[1].passed = false;
  assert.throws(() => compareAssessments(first, second), /verified/);
});

import assert from 'node:assert/strict';
import { execFile, spawnSync } from 'node:child_process';
import { chmodSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

const cli = fileURLToPath(new URL('../src/cli.mjs', import.meta.url));
const runAsync = promisify(execFile);
const projectNotes = '# Paper Fern assessment\n\nOwner note: Assess the desktop app only.\n';

const inputs = {
  candidate: { reference: 'builds/desktop-28', revision: 'build-28' },
  'support-policy': { reference: 'decisions/support.md', revision: 'policy-1' },
  'update-check': { reference: 'evidence/update-test.md', revision: 'test-1' },
};

function assessment(steps) {
  return {
    version: 2,
    assessment: {
      id: 'paper-fern-desktop',
      regulation: 'cra',
      sourceVersion: '2024/2847',
      scope: 'Paper Fern desktop app',
      workflow: 'review-update',
      workflowVersion: '2',
      stage: 'assessment',
    },
    inputs: structuredClone(inputs),
    steps,
    approvals: [],
    deliverables: [
      {
        name: 'Release support note',
        status: 'planned',
        issueTrigger: 'Before the first distribution of the reviewed build',
      },
    ],
    publication: { status: 'unissued' },
  };
}

function supportStep() {
  return {
    id: 'support-period',
    title: 'Confirm the support period',
    status: 'open',
    reason: 'Customers need to know how long updates are available.',
    action: 'Check the support period against the approved policy.',
    owner: 'Compliance lead',
    inputs: ['support-policy'],
    dependsOn: [],
  };
}

function draftStep() {
  return {
    id: 'draft-note',
    title: 'Draft the release support note',
    status: 'open',
    reason: 'The manufacturer reviews the draft for the current candidate.',
    action: 'Draft the release support note for the assessed desktop candidate.',
    owner: 'Compliance lead',
    inputs: ['candidate'],
    dependsOn: ['support-period'],
    requiresApproval: true,
  };
}

function progressRecord(t) {
  const project = mkdtempSync(join(tmpdir(), 'cra-progress-test-'));
  t.after(() => rmSync(project, { recursive: true, force: true }));
  const record = join(project, 'Assessment progress.md');
  writeFileSync(record, projectNotes, { mode: 0o600 });
  return {
    project,
    record,
    read: () => readFileSync(record, 'utf8'),
    load(observed) {
      const observationArgs = observed ? ['--observed', '-'] : [];
      return succeeds(
        run('progress-read', record, ['--view', 'full', ...observationArgs], observed),
      );
    },
    save(state, revision) {
      return succeeds(writeProgress(record, state, revision));
    },
  };
}

function commandArgs(command, record, args) {
  return [cli, command, '--record', record, ...args];
}

function run(command, record, args, input) {
  const result = spawnSync(process.execPath, commandArgs(command, record, args), {
    encoding: 'utf8',
    input: input === undefined ? undefined : JSON.stringify(input),
    timeout: 5000,
  });
  assert.ifError(result.error);
  return result;
}

function writeProgress(record, state, revision) {
  return run('progress-save', record, ['--state', '-', '--revision', revision], state);
}

function succeeds(result) {
  assert.equal(result.status, 0, result.stderr);
  return JSON.parse(result.stdout);
}

test('a later session recovers progress and the handoff from the existing readable record', (t) => {
  const notes = progressRecord(t);
  const unmanaged = notes.load();
  assert.equal(unmanaged.state, null);
  assert.equal(notes.read(), projectNotes);
  if (process.platform !== 'win32') chmodSync(notes.record, 0o660);

  const original = assessment([supportStep()]);
  notes.save(original, unmanaged.revision);
  if (process.platform !== 'win32') assert.equal(statSync(notes.record).mode & 0o777, 0o660);
  const firstResume = notes.load(inputs);
  assert.deepEqual(firstResume.state, original);
  assert.equal(firstResume.next.id, 'support-period');
  assert.equal(firstResume.next.status, 'ready');
  assert.equal(firstResume.next.reason, original.steps[0].reason);

  assert.ok(notes.read().includes(projectNotes));
  assert.match(notes.read(), /- \[ \] .*Confirm the support period/);
  assert.match(notes.read(), /Release support note/);
  assert.match(notes.read(), /Before the first distribution of the reviewed build/);
  assert.match(notes.read(), /unissued/i);

  const completed = structuredClone(firstResume.state);
  completed.steps[0].status = 'complete';
  completed.steps[0].reviewed = firstResume.next.binding;
  notes.save(completed, firstResume.revision);

  assert.equal(notes.load(inputs).next, null);
  assert.match(notes.read(), /- \[x\] .*Confirm the support period/i);
  assert.match(notes.read(), /Check requirement coverage before closeout/);
  assert.ok(notes.read().includes(projectNotes));

  const updatedPolicy = {
    ...inputs,
    'support-policy': { ...inputs['support-policy'], revision: 'policy-2' },
  };
  const reopened = notes.load(updatedPolicy);
  assert.equal(reopened.next.id, 'support-period');
  assert.equal(reopened.next.status, 'recheck');

  const missingEvidence = notes.load({ ...inputs, 'support-policy': null });
  assert.equal(missingEvidence.next.id, 'support-period');
  assert.equal(missingEvidence.next.status, 'verify-inputs');
  assert.deepEqual(missingEvidence.next.unavailableInputs, ['support-policy']);
});

test('an unanswered fact keeps affected work open while independent work can proceed', (t) => {
  const notes = progressRecord(t);
  const waiting = {
    ...supportStep(),
    status: 'waiting-for-fact',
    pendingFact: {
      source: 'The published support policy lists no end date.',
      question: 'When does security support end?',
      resolvedWhen: 'The manufacturer confirms an end date for this app.',
    },
  };
  const independent = {
    id: 'check-update-path',
    title: 'Check the desktop update path',
    status: 'open',
    reason: 'The verified desktop update path supports the assessment.',
    action: 'Review the recorded desktop update test.',
    owner: 'Release lead',
    inputs: ['update-check'],
    dependsOn: [],
  };
  notes.save(assessment([waiting, draftStep(), independent]), notes.load().revision);
  const resumed = notes.load(inputs);
  const step = (id) => resumed.steps.find((entry) => entry.id === id);
  assert.equal(step('support-period').status, 'needs-fact');
  assert.equal(step('draft-note').status, 'depends-on');
  assert.equal(resumed.next.id, 'check-update-path');
  assert.equal(resumed.next.status, 'ready');
  assert.match(notes.read(), /When does security support end\?/);
});

test('a later session can recover a reported fact separately from the remaining question', (t) => {
  const notes = progressRecord(t);
  const step = {
    ...supportStep(),
    status: 'waiting-for-fact',
    pendingFact: {
      source: 'Sales records',
      question: 'Has the desktop version been sold in the EU?',
      resolvedWhen: 'The manufacturer confirms an EU market.',
    },
  };
  notes.save(assessment([step]), notes.load().revision);
  const answer = {
    id: 'market-v18',
    scope: 'Paper Fern desktop 1.8',
    statement: 'Already sold in France',
    source: 'Owner at intake',
    confidence: 'reported',
    unresolved: ['First supply date'],
    inputs: [],
    steps: ['support-period'],
  };
  const patch = (change) =>
    succeeds(
      run(
        'progress-save',
        notes.record,
        ['--patch', '-', '--revision', notes.load().revision],
        change,
      ),
    );
  patch({ ownerFacts: [answer] });
  patch({ stage: 'Support review' });
  const view = (name) =>
    succeeds(run('progress-read', notes.record, ['--view', name, '--observed', '-'], inputs));
  for (const name of ['summary', 'next', 'handoff']) {
    const result = view(name);
    assert.deepEqual(result.ownerFacts, [{ ...answer, evidenceStatus: 'unlinked' }]);
    assert.equal(result.next.status, 'recheck');
    assert.equal(result.next.owner, 'Agent');
    assert.equal(result.next.pendingFact, undefined);
  }
  assert.match(notes.read(), /Already sold in France/);
  assert.match(notes.read(), /Still unknown · First supply date/);
  step.pendingFact.question = 'When was this version first supplied in France?';
  step.pendingFact.resolvedWhen = 'A delivery record confirms the first supply date.';
  patch({ steps: [step], renewWaits: { [step.id]: view('summary').next.evidenceBinding } });
  const narrowed = view('handoff');
  assert.equal(narrowed.next.status, 'needs-fact');
  assert.equal(narrowed.next.pendingFact.question, step.pendingFact.question);
  assert.equal(narrowed.handoff.outcome, 'waiting');
});

test('approval survives a fresh read but applies only to the same action and inputs', (t) => {
  const notes = progressRecord(t);
  const original = assessment([supportStep(), draftStep()]);
  notes.save(original, notes.load().revision);

  const firstResume = notes.load(inputs);
  original.steps[0].status = 'complete';
  original.steps[0].reviewed = firstResume.next.binding;
  notes.save(original, firstResume.revision);
  const beforeReview = notes.load(inputs);
  assert.equal(beforeReview.next.id, 'draft-note');
  assert.equal(beforeReview.next.status, 'needs-approval');
  assert.match(beforeReview.next.binding, /^[a-f0-9]{64}$/);

  original.approvals.push({
    step: 'draft-note',
    decision: 'granted',
    binding: beforeReview.next.binding,
    by: 'Fictional owner',
    at: '2026-12-08T10:00:00Z',
  });
  notes.save(original, beforeReview.revision);
  const afterReview = notes.load(inputs);
  assert.equal(afterReview.next.id, 'draft-note');
  assert.equal(afterReview.next.status, 'approved');
  assert.equal(afterReview.next.binding, beforeReview.next.binding);
  assert.equal(afterReview.state.publication.status, 'unissued');
  assert.equal(notes.load().next.status, 'verify-inputs');

  const unrelatedChange = structuredClone(inputs);
  unrelatedChange['update-check'].revision = 'test-2';
  assert.equal(notes.load(unrelatedChange).next.status, 'approved');

  const candidateChanged = structuredClone(inputs);
  candidateChanged.candidate.revision = 'build-29';
  const afterChange = notes.load(candidateChanged);
  assert.equal(afterChange.next.id, 'draft-note');
  assert.notEqual(afterChange.next.status, 'approved');
  assert.equal(afterChange.steps.find(({ id }) => id === 'support-period').status, 'complete');

  assert.notEqual(notes.load({ ...inputs, candidate: null }).next.status, 'approved');

  original.steps[1].action = 'Publish the final release support note.';
  notes.save(original, afterReview.revision);
  const publication = notes.load(inputs);
  assert.equal(publication.next.status, 'needs-approval');
  assert.notEqual(publication.next.binding, beforeReview.next.binding);
});

test('a stale save preserves a human edit and can be retried after reading it', (t) => {
  const notes = progressRecord(t);
  const original = assessment([supportStep()]);
  notes.save(original, notes.load().revision);
  const oldRevision = notes.load(inputs).revision;
  const humanNote = '\nOwner follow-up: Confirm the packaging date.\n';
  writeFileSync(notes.record, notes.read() + humanNote);
  const edited = notes.read();

  const updated = structuredClone(original);
  updated.deliverables[0].status = 'in-progress';
  const result = writeProgress(notes.record, updated, oldRevision);
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /changed|revision|conflict/i);
  assert.equal(notes.read(), edited);

  notes.save(updated, notes.load(inputs).revision);
  assert.ok(notes.read().includes(projectNotes));
  assert.ok(notes.read().endsWith(humanNote));
  assert.equal(notes.load(inputs).state.deliverables[0].status, 'in-progress');
});

test('two writers with the same revision cannot overwrite each other', async (t) => {
  const notes = progressRecord(t);
  const original = assessment([supportStep()]);
  notes.save(original, notes.load().revision);
  const { revision } = notes.load(inputs);
  const actions = [
    'Verify the approved support period.',
    'Ask the owner to verify the support period.',
  ];
  const results = await Promise.allSettled(
    actions.map((action, index) => {
      const candidate = structuredClone(original);
      candidate.steps[0].action = action;
      const stateFile = join(notes.project, `candidate-${index}.json`);
      writeFileSync(stateFile, JSON.stringify(candidate), { mode: 0o600 });
      return runAsync(
        process.execPath,
        commandArgs('progress-save', notes.record, ['--state', stateFile, '--revision', revision]),
        { encoding: 'utf8', timeout: 5000 },
      );
    }),
  );

  const winners = results.filter(({ status }) => status === 'fulfilled');
  const losers = results.filter(({ status }) => status === 'rejected');
  assert.equal(winners.length, 1, JSON.stringify(results));
  assert.equal(losers.length, 1);
  assert.match(losers[0].reason.stderr, /changed|revision|locked|conflict|another|busy/i);
  const winner = results.indexOf(winners[0]);
  assert.equal(notes.load(inputs).state.steps[0].action, actions[winner]);
  assert.ok(notes.read().includes(projectNotes));
});

test('progress commands return compact working views by default and expand on request', (t) => {
  const notes = progressRecord(t);
  notes.save(assessment([supportStep(), draftStep()]), notes.load().revision);
  const summary = succeeds(run('progress-read', notes.record, []));
  assert.equal(summary.total, 2);
  assert(!summary.state);
  assert.equal(summary.next.id, 'support-period');
  assert.deepEqual(
    succeeds(run('progress-read', notes.record, ['--view', 'facts'])).ownerFacts,
    [],
  );
  const queue = succeeds(run('progress-read', notes.record, ['--view', 'queue', '--offset', '1']));
  assert.deepEqual(
    queue.rows.map((s) => s.id),
    ['draft-note'],
  );
  assert.equal(queue.more, false);
  assert.notEqual(run('progress-read', notes.record, ['--offset', '1']).status, 0);
  const plan = (...args) =>
    succeeds(spawnSync(process.execPath, [cli, 'progress-plan', ...args], { encoding: 'utf8' }));
  assert.deepEqual(
    plan().steps,
    plan('--view', 'full').steps.map((s) => s.id),
  );
});

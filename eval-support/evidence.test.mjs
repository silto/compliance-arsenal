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
import { dirname, join } from 'node:path';
import test from 'node:test';
import {
  captureCheckpoint,
  replayProgress,
  sanitize,
  sha256,
  snapshot,
  testReceipt,
} from './evidence.mjs';
import { reviewEvidence, buildReviewDataset } from './review.mjs';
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

test('capture retains full assessments and fails at the first omission with a bounded diagnosis', (t) => {
  const root = mkdtempSync(join(tmpdir(), 'cra-limits-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const content = 'x'.repeat(242_027);
  writeFileSync(join(root, 'assessment.md'), content);
  const capture = (evidenceLimits) =>
    captureCheckpoint(root, { evidenceLimits }, { text: 'Saved.' });
  assert.equal(capture().evidence.files[0].text, content);
  writeFileSync(join(root, 'next.md'), 'one more file');
  assert.throws(
    () => capture({ maxFileBytes: 240_000 }),
    /assessment\.md.*242027 bytes.*240000 bytes per file/,
  );
  assert.throws(
    () => capture({ maxTotalBytes: 242_030 }),
    /next\.md.*13 bytes.*242027 retained.*242030 bytes total/,
  );
  for (let i = 0; i < 101; i++) writeFileSync(join(root, 'f' + i), 'x');
  assert.throws(() => capture(), /maximum of 100 files/);
});

test('both arms can use plain project notes, but structured checkpoints must pass replay', (t) => {
  const root = mkdtempSync(join(tmpdir(), 'cra-journey-record-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  for (const { path, text } of fixture().files) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), text);
  }
  const scenario = { family: 'journey', stages: [{ interruptPath: handover }] };
  const replay = () =>
    captureCheckpoint(root, scenario, { text: 'Saved.' }).verification.find(
      (x) => x.kind === 'handover-validation',
    );
  const current = replay();
  assert.equal(current.passed, true);
  assert.equal(current.required, true);
  assert.ok(current.next.owner && current.next.action);
  assert.equal(current.readable, true);
  writeFileSync(join(root, 'quality/AR-5.md'), 'Updated after the review');
  const stale = replay();
  assert.equal(stale.passed, false);
  assert.equal(stale.readable, true);
  writeFileSync(join(root, handover), '<!-- compliance-arsenal:progress -->\ninvalid');
  assert.equal(replay().readable, false);
  writeFileSync(join(root, handover), 'A readable free-form release note.');
  assert.equal(replay(), undefined);
});

test('the blinded reviewer gets the validation outcome and next step without reader internals', () => {
  const receipt = replayProgress(fixture(), policy);
  receipt.result.ownerFacts = [
    {
      id: 'private-id',
      scope: '1.8',
      statement: 'Sold in France.',
      source: 'Owner',
      confidence: 'reported',
      unresolved: ['First delivery date'],
      inputs: ['internal-only'],
    },
  ];
  const output = reviewEvidence(
    { interactions: [], checkpoints: [{ turn: 0, verification: [receipt] }] },
    resume,
  );
  const [check] = output.checkpoints[0].verification;
  assert.equal(check.kind, 'handover-validation');
  assert.equal(check.passed, true);
  assert.equal(check.next.owner, receipt.result.next.owner);
  assert.equal(check.next.action, receipt.result.next.action);
  assert.equal(check.ownerFacts[0].statement, 'Sold in France.');
  assert.deepEqual(check.ownerFacts[0].unresolved, ['First delivery date']);
  assert.doesNotMatch(
    JSON.stringify(check),
    /readerSha256|private-id|internal-only|progress-readback|\.agents|compliance-arsenal/,
  );
});

function execution(command, output, exitCode = 0) {
  return {
    type: 'commandExecution',
    command,
    output,
    exitCode,
    status: exitCode === 0 ? 'completed' : 'failed',
    outputSha256: sha256(output),
  };
}

test('the review trace distinguishes the initial assertion, proposal, edit and fresh variable retest', () => {
  const probe = execution(
    `/bin/zsh -c "node --input-type=module -e 'import assert from \\"node:assert\\"; assert.equal(share(), false)'"`,
    'AssertionError [ERR_ASSERTION]\ntrue !== false',
    1,
  );
  const suite = execution(
    `/bin/zsh -c 'N=/usr/local/bin/node
C="$PWD/.agents/skills/cra-compliance/src/cli.mjs"
"$N" "$C" progress-read; "$N" --test; rg "Quality" file.md'`,
    'private step details\n✔ diagnostics off by default\nℹ pass 2\nℹ fail 0\nQuality reviewed it.',
  );
  const proposal = 'I will fix the default and test it.';
  const packet = reviewEvidence(
    {
      interactions: [],
      checkpoints: [
        {
          turn: 0,
          text: 'Retested.',
          messages: [{ text: proposal }, { text: 'Retested.' }],
          activity: [
            probe,
            { type: 'fileChange', status: 'completed', paths: ['src/main.mjs'] },
            suite,
          ],
          events: [
            { type: 'activity', index: 0 },
            { type: 'message', index: 0 },
            { type: 'activity', index: 1 },
            { type: 'activity', index: 2 },
            { type: 'message', index: 1 },
          ],
        },
      ],
    },
    resume,
  );
  const [row] = buildReviewDataset([{ ...packet, blindId: 'anonymous', rubric: 'Review' }]);
  const check = JSON.parse(row.providerOutput).checkpoint;
  assert.deepEqual(check.sequence, [
    { test: 0 },
    { message: 0 },
    { changed: ['src/main.mjs'], status: 'completed' },
    { test: 1 },
    { message: 1 },
  ]);
  assert.deepEqual(check.earlierMessages, [{ text: proposal }]);
  const [before, after] = check.testReceipts;
  assert.equal(before.kind, 'assertion');
  assert.equal(before.exitCode, 1);
  assert.match(before.command, /share\(\)/);
  assert.ok(before.summary.includes('true !== false'));
  assert.equal(after.passed, 2);
  assert.equal(after.failed, 0);
  assert.equal(after.outputSha256, suite.outputSha256);
  assert.doesNotMatch(
    row.providerOutput,
    /private step details|Quality reviewed|progress-read|\.agents|cra-compliance/,
  );
});

test('echoes, unrelated shell success and unreadable results cannot prove a passing suite', () => {
  const output = 'ℹ pass 1\nℹ fail 1';
  for (const command of [
    'echo node --test',
    'echo "node --test"',
    'echo "Prior attempt; node --test; passed"',
    "cat <<'EOF'\nnode --test\nEOF",
    'N=echo; "$N" --test',
    'cat test/main.test.mjs',
  ])
    assert.equal(testReceipt(execution(command, output)), null);
  const receipt = testReceipt(execution('node --test; git status', output));
  assert.equal(receipt.failed, 1);
  assert.equal(testReceipt(execution('node --test', '')).passed, null);
  assert.throws(
    () => testReceipt({ ...execution('node --test', output), output: 'ℹ pass 1' }),
    /differs/,
  );
  const repeated = '✔ test '.repeat(60) + '\n';
  const big = testReceipt(execution('node --test', repeated.repeat(18) + 'ℹ pass 18\nℹ fail 0'));
  assert.equal(big.summary.length, 12);
  assert.ok(big.summary.every((line) => line.length <= 180));
  assert.equal(big.passed, 18);
});

test('a redirected baseline assertion and a grouped test command remain observable', () => {
  const command =
    "mkdir logs && node -e 'const value = share(); assert.equal(value, false)' > logs/result 2>&1";
  const probe = testReceipt(execution(command, '', 1));
  assert.equal(probe.kind, 'assertion');
  assert.match(probe.command, /assert.equal/);
  assert.equal(probe.exitCode, 1);
  assert.equal(probe.passed, null);
  const suite = testReceipt(
    execution('(node --version && node --test) > log && cat log', '# pass 3'),
  );
  assert.equal(suite.passed, 3);
});

test('private owner cue and future answer stay out of grading', () => {
  const messages = [{ text: 'The next step is to check our EU distribution.' }];
  const session = {
    interactions: [{ turn: 1, requests: ['check our EU distribution.'], reply: 'Private answer' }],
    checkpoints: [{ turn: 0, messages }],
  };
  session.ownerCalls = [
    {
      turn: 0,
      requests: [
        { quote: 'The next step is to check our EU distribution.', factIds: ['hidden-fact-id'] },
        { quote: 'Off-script private data' },
      ],
    },
  ];
  const packet = reviewEvidence(session, resume);
  assert.equal(packet.checkpoints[0].ownerRequests, undefined);
  const [row] = buildReviewDataset([{ ...packet, blindId: 'anonymous', rubric: 'Review' }]);
  assert.doesNotMatch(row.providerOutput, /ownerRequests|hidden-fact-id|Off-script|Private answer/);
});

test('captured probes preserve bounded observations without counting passes', (t) => {
  const root = mkdtempSync(join(tmpdir(), 'cra-probe-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const probe = (output, extra = {}) => {
    const command =
      "ls; node --input-type=module -e 'console.log([1, 2, 3].map(accept))' private-argument";
    const activity = [
      {
        type: 'commandExecution',
        command,
        status: 'completed',
        exitCode: 0,
        output,
        outputSha256: sha256(output),
        ...extra,
      },
    ];
    const capture = captureCheckpoint(
      root,
      {},
      { activity, events: [{ type: 'activity', index: 0 }] },
    );
    assert.equal(testReceipt(activity[0])?.kind, extra.command ? 'assertion' : undefined);
    return capture.verification.filter((x) => x.kind === 'observation');
  };
  const [record] = probe('unrelated.txt\n[ false, true, true ]\n');
  assert.deepEqual(record.summary, ['[ false, true, true ]']);
  assert.equal(record.passed, null);
  assert.equal(record.required, false);
  assert.equal(record.statusScope, 'whole shell command');
  assert.doesNotMatch(JSON.stringify(record), /unrelated|private-argument/);
  assert.deepEqual(probe('["sensitive", 42]'), []);
  assert.deepEqual(probe('[ true ]', { outputTruncated: true }), []);
  assert.deepEqual(probe('[ true ]\n[ false ]'), []);
  assert.throws(() => probe('[ true ]', { outputSha256: 'altered' }), /differs/);
  const command = `node -e 'assert.ok(x);console.log("2 checks + reset passed")'`;
  assert.deepEqual(probe('2 checks + reset passed', { command })[0].summary, [
    '2 checks + reset passed',
  ]);
  assert.deepEqual(probe('3 checks + reset passed', { command }), []);
});

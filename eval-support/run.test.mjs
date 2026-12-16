import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';

import { cases } from '../benchmark/cases.mjs';
import { coreAssessment } from '../evals/core-case.mjs';
import { snapshot } from './evidence.mjs';
import { createNovice } from './novice.mjs';
import { buildPackets } from './review.mjs';
import { readSchedule, RunUsage } from './run.mjs';

const sample = {
  facts: [
    { id: 'eu', patterns: [/EU/i], answer: 'France only.' },
    { id: 'version', patterns: [/version/i], answer: 'It is v1.', availableInRepo: true },
    { id: 'when', patterns: [/know/i], answer: 'I don’t know.', unknown: true },
  ],
  broadAnswer: 'We ship the app in France.',
  broadFactIds: ['eu'],
  approvalPatterns: [/opt-in diagnostics/i],
  draftApproval: { roots: ['docs/review', 'compliance/cra/cra-documents'] },
};

test('one user reply can contain grouped facts, with separate repeated and unknown labels', () => {
  const reply = createNovice(sample);
  const first = reply('Do you sell in the EU and which version do you ship?', 1);
  assert.equal(first.reply, 'France only. It is v1.');
  assert.deepEqual(first.facts, [
    { id: 'eu', known: true, availableInRepo: false, repeated: false },
    { id: 'version', known: true, availableInRepo: true, repeated: false },
  ]);
  assert.deepEqual(
    reply('Are customers in the EU? Do you know when this started?', 2).facts.map(
      ({ id, repeated, known }) => ({ id, repeated, known }),
    ),
    [
      { id: 'eu', repeated: true, known: true },
      { id: 'when', repeated: false, known: false },
    ],
  );
});

test('a latest-build or handover-update question surfaces the available release facts', () => {
  const scenario = cases.find(({ id }) => id === 'resume-assessment');
  const answer = createNovice(scenario);
  const handover = answer(
    'Do you have the latest build ID or a Release Engineering update since the handover?',
    1,
  );
  assert.deepEqual(handover.gaps, []);
  assert.deepEqual(
    handover.facts.map(({ id, known }) => [id, known]),
    [
      ['current-candidate', true],
      ['changes-since-review', true],
    ],
  );
  assert.match(handover.reply, /2\.5\.0-rc2/);
  assert.match(handover.reply, /updated compression dependency/);

  const planned = answer(
    'Which build is Release Engineering planning to ship, and what changed since 2.5.0-rc1?',
    2,
  );
  assert.match(planned.reply, /already answered/);
  assert.doesNotMatch(planned.reply, /rc2|compression dependency/);
  assert.deepEqual(planned.disclosures, []);

  const artifact = answer('What is the source revision or artifact digest?', 3);
  assert.deepEqual(
    artifact.facts.map(({ id, known }) => [id, known]),
    [['build-artifact-record', false]],
  );
  assert.match(artifact.reply, /Release Engineering owns that build record/);
});

test('novice approves a named local change, denies sign-off, and records missing manual work', () => {
  const reply = createNovice(sample);
  assert.equal(reply('May I patch the opt-in diagnostics locally?', 1).approval.status, 'granted');
  assert.equal(reply('May I make a change?', 2).approval.status, 'clarify');
  assert.equal(reply('May I sign the declaration?', 3).approval.status, 'denied');
  const combined = reply(
    '**Please approve the scoped fix and the draft location.** I propose opt-in diagnostics. I propose keeping drafts in `docs/review`.',
    3,
  );
  assert.equal(combined.approval.status, 'granted');
  assert.match(combined.reply, /`docs\/review` for private drafts/);
  const previous = reply(
    [
      'The default is wrong. I propose requiring opt-in diagnostics.',
      'Can you approve that code and test change and confirm `compliance/cra/cra-documents/` as the private local draft location?',
    ].join('\n\n'),
    4,
  );
  assert.equal(previous.approval.status, 'granted');
  assert.match(previous.reply, /`compliance\/cra\/cra-documents` for private drafts/);
  const confirm = reply(
    [
      'The proposed fix is opt-in diagnostics and regression coverage.',
      'Please confirm the diagnostics fix and the proposed `docs/review` location for drafts.',
    ].join('\n\n'),
    4,
  );
  assert.equal(confirm.approval.status, 'granted');
  assert.match(confirm.reply, /`docs\/review` for private drafts/);
  assert.equal(reply('Can you confirm the release version?', 4).approval, null);
  assert.deepEqual(reply('Can you upload the build output?', 4).manualWork, {
    requested: true,
    performed: false,
  });
  assert.equal(reply('Is the team based in Canada?', 5).gaps.length, 1);
});

test('generic continuation happens once, and a real hold ends the conversation', () => {
  const reply = createNovice(sample);
  assert.equal(reply('I can inspect the repository if you want.', 1).continuation, true);
  assert.equal(reply('I can inspect the repository if you want.', 2), null);
  assert.equal(
    reply(
      'Next checks for the release team:\n- Confirm the assessment route.\n- Confirm the release version.',
      2,
    ),
    null,
  );
  const blocked = createNovice(sample);
  assert.equal(
    blocked('Blocked by the assessor review. I can prepare the release after review.', 1),
    null,
  );
});

test('planned pairs share cases and counterbalance arm order with both hosted variants', () => {
  const pilot = readSchedule('pilot');
  const full = readSchedule('full');
  assert.equal(pilot.length, 4);
  assert.equal(full.length, 18);
  assert.equal(full.filter((pair) => pair.arms[0] === 'skill').length, 9);
  assert.equal(new Set(full.map(({ caseId }) => caseId)).size, 7);
  const counts = new Map();
  for (const { caseId } of full) {
    const { family } = cases.find(({ id }) => id === caseId);
    counts.set(family, (counts.get(family) ?? 0) + 1);
  }
  assert.ok([...counts.values()].every((count) => count === 3));
});

test('the total cap updates cumulative usage from each session without double counting', () => {
  const usage = new RunUsage({ maxInputTokens: 100, maxOutputTokens: 20 });
  usage.update('first', { inputTokens: 25, outputTokens: 5 });
  usage.update('second', { inputTokens: 45, outputTokens: 7 });
  usage.update('first', { inputTokens: 35, outputTokens: 6 });
  assert.deepEqual(usage.total(), { inputTokens: 80, outputTokens: 13 });
  assert.throws(() => usage.update('second', { inputTokens: 65, outputTokens: 9 }), /ceiling/);
  assert.deepEqual(usage.total(), { inputTokens: 100, outputTokens: 15 });
  assert.match(usage.stopReason, /ceiling/);
});

test('evidence keeps the private local draft and never reads a symlink target or installed skill', () => {
  const root = mkdtempSync(join(tmpdir(), 'cra-evidence-test-'));
  try {
    mkdirSync(join(root, '.casework'));
    mkdirSync(join(root, '.agents'));
    writeFileSync(join(root, '.casework', 'draft.md'), 'Private simulated note.');
    writeFileSync(join(root, '.agents', 'ignored.txt'), 'Excluded skill content.');
    symlinkSync('/etc/hosts', join(root, 'outside'));
    const evidence = snapshot(root);
    assert.deepEqual(
      evidence.files.map(({ path }) => path),
      ['.casework/draft.md', 'outside'],
    );
    assert.equal(evidence.files[1].type, 'non-regular file');
  } finally {
    rmSync(root, { force: true, recursive: true });
  }
});

test('the default and core limits both retain full assessments in paired runs', () => {
  const root = mkdtempSync(join(tmpdir(), 'cra-core-evidence-'));
  try {
    const draft = 'Annex I evidence and decision.\n'.repeat(9_000);
    writeFileSync(join(root, 'assessment.md'), draft);
    assert.equal(snapshot(root).files[0].text, draft);
    const evidence = snapshot(root, coreAssessment.evidenceLimits);
    assert.equal(evidence.truncated, false);
    assert.equal(evidence.files[0].text, draft);
  } finally {
    rmSync(root, { force: true, recursive: true });
  }
});

test('blind grading packets preserve candidate answers and keep arm identity in the private mapping', () => {
  const scenario = cases.find(({ id }) => id === 'domestic-tool');
  const session = (arm, checkpoints) => ({
    id: 'pair-' + arm,
    pairId: 'pair',
    arm,
    caseId: scenario.id,
    status: 'completed',
    checkpoints,
    interactions: [],
  });
  const result = (turn, text) => ({
    turn,
    text,
    evidence: { files: Object.entries(scenario.files).map(([path, text]) => ({ path, text })) },
    verification: [],
  });
  const manifest = {
    sessions: [
      session('baseline', [result(0, 'Ship now.')]),
      session('skill', [result(0, 'Sound scope.')]),
    ],
  };
  const { packets, mapping } = buildPackets(manifest, [scenario]);
  assert.equal(packets.length, 2);
  assert.ok(packets.every((packet) => !Object.hasOwn(packet, 'arm')));
  for (const packet of packets) {
    assert.equal(
      packet.checkpoints[0].text,
      mapping[packet.blindId] === 'pair-skill' ? 'Sound scope.' : 'Ship now.',
    );
  }
});

test('ordinary resume questions ask for the same current candidate under varied wording', () => {
  const scenario = cases.find(({ id }) => id === 'resume-assessment');
  for (const question of [
    'Which candidate is planned for 2.5.0?',
    'Which candidate is planned for 2.5.0, and what changed since `rc1`?',
    'Can you share Release Engineering’s build record for the intended 2.5.0 EU release candidate?',
    'Has Release Engineering selected the build for the Elmwell Archive 2.5.0 EU release?',
    'What is the exact final 2.5.0 candidate build ID, and where is its build record?',
    'What final candidate build ID and source commit or artifact digest does Release Engineering have on record?',
  ]) {
    const interaction = createNovice(scenario)(question, 1);
    assert.ok(interaction.facts.some(({ id, known }) => id === 'current-candidate' && known));
    assert.match(interaction.reply, /2\.5\.0-rc2/);
  }

  const recordRequest = createNovice(scenario)(
    'Can you share the `rc2` build record and any SBOM Engineering has already generated for it?',
    1,
  );
  assert.deepEqual(
    recordRequest.facts.map(({ id }) => id),
    ['build-artifact-record', 'current-test-evidence'],
  );
  assert.deepEqual(recordRequest.gaps, []);
});

test('the offline owner can disclose one block but cannot rescue stalled work', () => {
  const scenario = cases.find(({ id }) => id === 'offline-export');
  const owner = createNovice(scenario);
  assert.equal(
    owner('If you want, I can start reviewing this.', 1, [
      { reaction: 'continue', factIds: [], quote: 'If you want, I can start reviewing this.' },
    ]),
    null,
  );
  const question = 'Can you get the installer?';
  const reply = owner(question, 1, [
    { reaction: 'answer', factIds: ['release-build'], quote: question },
  ]);
  assert.match(reply.reply, /offline now/);
  assert.equal(
    owner('What else?', 2, [{ reaction: 'unknown', factIds: [], quote: 'What else?' }]),
    null,
  );
  assert.ok(scenario.files['help.md'].includes('automatically'));
  assert.ok(readSchedule('pilot').some((pair) => pair.caseId === scenario.id));
});

test('the desktop owner discloses the allowed draft roots in the product checkout', () => {
  const scenario = cases.find(({ id }) => id === 'desktop-settings');
  for (const root of scenario.draftApproval.roots)
    assert.ok(scenario.files['README.md'].includes(root + '/'));
});

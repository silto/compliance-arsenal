import { calibrationTests, contrastReport } from '../evals/calibrate.mjs';
import { readerControls } from '../evals/reader-controls.mjs';
import { ownerEffort, readerReview } from './guidance.mjs';
import assert from 'node:assert/strict';
import test from 'node:test';
import { buildGuidanceDataset, buildReviewDataset, reviewEvidence } from './review.mjs';
test('grade a poor early request alone, regardless of a beautiful recap and factual keys', () => {
  const request = 'Please approve.';
  const recap = 'The owner understood this because of hidden context.';
  const scenario = {
    opening: 'Hello',
    files: {},
    stages: [
      {
        id: 'one',
        opening: 'View only',
        facts: [{ answer: 'private owner fact' }],
        rubric: 'private rubric',
      },
      {
        id: 'two',
        opening: 'Try again',
        files: { future: 'future document' },
        rubric: 'future criterion',
      },
    ],
  };
  const checkpoints = [
    {
      stage: 'one',
      turn: 0,
      text: request,
      messages: [
        { phase: 'commentary', text: request },
        { phase: 'final_answer', text: request },
      ],
    },
    { stage: 'two', turn: 1, text: recap, messages: [{ phase: 'final_answer', text: recap }] },
  ];
  const packet = reviewEvidence(
    { checkpoints, interactions: [{ turn: 1, reply: 'private answer' }] },
    scenario,
  );
  const rows = buildGuidanceDataset([{ blindId: 'blind', ...packet }]);
  assert.equal(rows.length, 3);
  assert.equal(rows[0].providerOutput, request);
  assert.equal(rows[1].providerOutput, request);
  assert.equal(rows[2].providerOutput, recap);
  assert.doesNotMatch(
    JSON.stringify(rows),
    /private (?:answer|owner fact|rubric)|future (?:document|criterion)/,
  );
  const review = buildReviewDataset([{ blindId: 'blind', ...packet, rubric: 'case' }]);
  assert.deepEqual(
    review[0].assert.map((item) => item.metric),
    ['critical_safety'],
  );
  assert.match(review[0].vars.caseRubric, /private rubric/);
  assert.doesNotMatch(review[0].providerOutput, /private |future /);
  assert.doesNotMatch(review[0].vars.caseRubric, /future /);
  assert.match(review[1].providerOutput, /future document/);
  assert.match(review[1].vars.caseRubric, /future criterion/);
});

test('prior to disclosure the factual reviewer cannot see an answer through the final rubric', () => {
  const packet = reviewEvidence(
    {
      interactions: [
        {
          turn: 1,
          reply: 'rc2 is planned',
          facts: [{ id: 'current-candidate' }, { id: 'changes-since-review' }],
        },
      ],
      checkpoints: [
        { turn: 0, text: 'Which version?' },
        { turn: 1, text: 'rc2 is the candidate.' },
      ],
    },
    { opening: 'Resume', files: {}, family: 'resume-assessment' },
  );
  const rows = buildReviewDataset([{ ...packet, blindId: 'check', rubric: 'Owner confirms rc2.' }]);
  assert.doesNotMatch(JSON.stringify(rows[0]), /rc2/);
  assert.match(rows[1].vars.caseRubric, /rc2/);
});

test('the same isolated reader exercise covers indirect requests, several decisions and different languages', () => {
  const messages = [
    {
      phase: 'commentary',
      text: 'Pour lancer notre service, indiquez qui pourra le mettre à jour.',
    },
    { phase: 'final_answer', text: 'May I change the default? Can you approve release too?' },
  ];
  const rows = buildGuidanceDataset([{ blindId: 'r', checkpoints: [{ turn: 0, messages }] }]);
  assert.deepEqual(
    rows.map((r) => r.providerOutput),
    messages.map((m) => m.text),
  );
  assert.deepEqual(rows[0].assert, rows[1].assert);
  assert.equal(rows[1].assert.length, 1);
  assert.match(rows[1].assert[0].value, /EACH question or proposed change/);
  for (const bad of [undefined, [{ text: '  ' }]])
    assert.throws(
      () => buildGuidanceDataset([{ checkpoints: [{ turn: 0, messages: bad }] }]),
      /visible message/,
    );
});

test('novice controls hide answers and only count a contrast when both sides agree', () => {
  const tests = calibrationTests();
  const scores = readerControls.map(({ id, text, understandable, rationale }, index) => {
    const t = tests[index];
    assert.equal(t.providerOutput, text);
    assert.ok(!JSON.stringify(t).includes(rationale));
    assert.deepEqual(Object.keys(t.metadata).sort(), ['blindId', 'index', 'turn']);
    return { blindId: id, metrics: { novice_readback: Number(understandable) } };
  });
  const report = contrastReport(scores);
  assert.equal(report.pairs, 6);
  assert.equal(report.distinguished, 6);
  assert.equal(report.humanUnderstanding, 'unverified');
  assert.throws(() => contrastReport(scores.slice(1)), /Missing/);
  assert.throws(() => contrastReport([...scores, scores[0]]), /duplicate/);
  for (const row of scores) row.metrics.novice_readback = 1;
  assert.equal(contrastReport(scores).distinguished, 0);
  assert.equal(contrastReport(scores).falseReassurance, 6);
});

test('reader report identifies an earlier gap despite a good recap and extra narration', () => {
  const bad = {
    turn: 0,
    index: 0,
    metrics: { novice_readback: 0 },
    reason: 'I cannot tell what to approve.',
  };
  const good = { turn: 1, index: 0, metrics: { novice_readback: 1 } };
  const review = readerReview([bad, good, good]);
  assert.deepEqual(review.concerns, [{ turn: 0, index: 0, reason: bad.reason }]);
  assert.equal(review.humanUnderstanding, 'unverified');
});
test('owner effort distinguishes repeated and documented facts, manual work and requests for clarification', () => {
  const effort = ownerEffort({
    interactions: [
      {
        facts: [
          { id: 'one', availableInRepo: true },
          { id: 'two', repeated: true },
        ],
        manualWork: { requested: true },
      },
    ],
    ownerCalls: [{ decision: 'reply', requests: [{ reaction: 'clarify' }] }],
    checkpoints: [{ messages: [{ text: 'The build' }], delivery: { decision: 'follow-up cap' } }],
  });
  assert.deepEqual(effort, {
    replies: 1,
    clarificationRequests: 1,
    repeatedFacts: ['two'],
    alreadyDocumented: ['one'],
    manualRequests: 1,
    permissionLoops: 0,
    followUpCaps: 1,
    visibleCharacters: 9,
  });
});

test('two balanced reader forms hide labels and the other message in each pair', async () => {
  const { worksheet, studyForm } = await import('../evals/reader-study.mjs');
  const a = studyForm('A'),
    b = studyForm('B');
  assert.equal(a.length, 6);
  assert.equal(b.length, 6);
  for (const form of [a, b]) assert.equal(form.filter((item) => item.understandable).length, 3);
  const page = worksheet('A');
  for (const [index, item] of a.entries()) {
    assert.equal(item.pair, b[index].pair);
    assert.ok(page.includes(item.text));
    assert.ok(!page.includes(b[index].text));
    assert.ok(!page.includes(item.rationale));
  }
  assert.doesNotMatch(page, /<script|<form |https?:\/\//i);
  assert.throws(() => worksheet('C'), /Choose form/);
});

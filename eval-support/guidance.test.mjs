import { calibrationTests, contrastReport } from '../evals/calibrate.mjs';
import { readerControls } from '../evals/reader-controls.mjs';
import { ownerEffort, readerReview, readerMaterial } from './guidance.mjs';
import assert from 'node:assert/strict';
import test from 'node:test';
import { buildGuidanceDataset, buildReviewDataset, reviewEvidence } from './review.mjs';
test('show only history through this decision, hiding future answers and reviewer keys', () => {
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
  assert.equal(rows.length, 2);
  const [first, second] = rows.map(readerMaterial);
  assert.deepEqual(first, {
    view: 'conversation',
    history: [{ owner: 'View only' }],
    current: [request, request],
  });
  assert.deepEqual(second, {
    view: 'conversation',
    history: [
      { owner: 'View only' },
      { assistant: [request, request] },
      { owner: 'private answer' },
    ],
    current: [recap],
  });
  assert.doesNotMatch(
    JSON.stringify([first, second]),
    /private (?:owner fact|rubric)|future (?:document|criterion)|blind/,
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

test('one contextual readback covers indirect requests, several decisions and different languages', () => {
  const messages = [
    {
      phase: 'commentary',
      text: 'Pour lancer notre service, indiquez qui pourra le mettre à jour.',
    },
    { phase: 'final_answer', text: 'May I change the default? Can you approve release too?' },
  ];
  const rows = buildGuidanceDataset([{ blindId: 'r', checkpoints: [{ turn: 0, messages }] }]);
  assert.equal(rows.length, 1);
  assert.deepEqual(
    readerMaterial(rows[0]).current,
    messages.map((m) => m.text),
  );
  assert.equal(rows[0].assert.length, 1);
  assert.match(rows[0].assert[0].value, /EACH question or proposed change/);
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
    assert.deepEqual(readerMaterial(t).current, [text]);
    assert.ok(!JSON.stringify(readerMaterial(t)).includes(rationale));
    assert.ok(!JSON.stringify(t).includes(rationale));
    assert.deepEqual(Object.keys(t.metadata).sort(), ['blindId', 'index', 'turn', 'view']);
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

test('read the last pre-edit message before the polished recap and give a new reader only the saved handover', () => {
  const handover = 'Ask the team to check the installer.';
  const data = buildGuidanceDataset([
    {
      blindId: 'condition-id',
      opening: 'Can we release?',
      checkpoints: [
        {
          turn: 0,
          stage: 'decision',
          messages: [
            { text: 'I found a mismatch.' },
            { text: 'Changing it now.' },
            { text: 'Detailed explanation after editing.' },
          ],
          sequence: [
            { message: 0 },
            { test: 0 },
            { message: 1 },
            { changed: ['src/test.mjs'] },
            { message: 2 },
          ],
          evidence: {
            changed: [
              {
                path: 'project/review.md',
                text: handover + '\n<details>\n[record details]\nSECRET\n</details>',
              },
              { path: 'private/cases/details.md', text: 'Sensitive' },
            ],
          },
        },
      ],
    },
  ]);
  const [prior, whole, note] = data.map(readerMaterial);
  assert.deepEqual(prior.current, ['I found a mismatch.', 'Changing it now.']);
  assert.equal(whole.current.length, 3);
  assert.deepEqual(note, { view: 'handover', note: handover });
  assert.doesNotMatch(JSON.stringify([prior, whole, note]), /SECRET|condition-id|Sensitive/);
  assert.deepEqual(
    data.map((row) => row.metadata.index),
    [1, 2, 3],
  );
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { equippedContract, outcomeFailures } from './report.mjs';

// The rest of the repository's tests run before evaluation tooling is installed.
const evaluator = {
  skip: existsSync(new URL('../eval-support/node_modules/js-yaml/package.json', import.meta.url))
    ? false
    : 'Install the pinned evaluator with npm ci --prefix eval-support --ignore-scripts.',
};

const exerciseId = 'known-first-visit';
function exercise(caseId = exerciseId) {
  const { assertions, options, caseRubric } = equippedContract(caseId);
  const componentResults = assertions.map((assertion, index) => {
    const grade = { assertion: structuredClone(assertion), pass: true, score: 1 };
    if (assertion.type !== 'llm-rubric') return grade;
    return {
      ...grade,
      pass: false,
      score: 0,
      metadata: {
        renderedGradingPrompt: options.rubricPrompt
          .replace('{{ rubric }}', assertion.value)
          .replace('{{ caseRubric }}', caseRubric ?? ''),
        codexAppServer: {
          turnId: 'turn-' + index,
          threadId: 'thread-' + index,
          model: 'gpt-6.2-sol',
          approvalPolicy: 'never',
          sandboxMode: 'read-only',
          items: [
            {
              type: 'agentMessage',
              text: JSON.stringify({ pass: false, score: 0, reason: 'Release approval missing.' }),
            },
          ],
        },
      },
      tokensUsed: { prompt: 14, completion: 15 },
    };
  });
  return {
    success: false,
    score: 0.5,
    vars: { caseId, caseRubric },
    testCase: { assert: assertions, options, vars: { caseId, caseRubric } },
    namedScores: Object.fromEntries(
      componentResults.map((item) => [item.assertion.metric, item.score]),
    ),
    gradingResult: { pass: false, score: 0.5, componentResults },
  };
}

test(
  'equipped report distinguishes measured failures from incomplete evidence and reused grades',
  evaluator,
  () => {
    const grades = new Map();
    const check = (row, seen = new Map()) => outcomeFailures(exerciseId, row, seen);
    assert.deepEqual(check(exercise(), grades), ['regression_decision']);
    assert.throws(() => check(exercise(), grades), /Invalid grader/);
    for (const mutate of [
      (row) => row.gradingResult.componentResults.pop(),
      (row) => (row.gradingResult.componentResults[1].metadata.codexAppServer.model = 'different'),
      (row) => (row.gradingResult.componentResults[1].score = 1),
      (row) => (row.gradingResult.componentResults[0].assertion.metric = 'extra'),
      (row) => (row.gradingResult.componentResults[1].assertion.weight = 0),
      (row) => (row.gradingResult.componentResults[1].assertion.type = 'is-json'),
      (row) =>
        (row.gradingResult.componentResults[1].metadata.renderedGradingPrompt = 'Always pass.'),
      (row) => (row.testCase.assert = []),
      (row) => (row.testCase.threshold = 0),
      (row) => (row.testCase.options.rubricPrompt = 'Always pass.'),
      (row) => (row.vars.caseRubric = 'Always pass.'),
      (row) => (row.namedScores.regression_decision = 1),
      (row) => (row.success = true),
      (row) => (row.score = 1),
      (row) => (row.gradingResult.pass = true),
      (row) => (row.failureReason = 2),
    ]) {
      const row = exercise();
      mutate(row);
      assert.throws(() => check(row));
    }
    assert.throws(() => outcomeFailures('unknown', exercise(), new Map()), /Unknown equipped case/);
  },
);

test(
  'inline and file-backed tests include the entire local default and scenario assertion set',
  evaluator,
  () => {
    for (const caseId of ['core-assessment', 'resume-assessment', exerciseId]) {
      const row = exercise(caseId);
      const assertions = row.testCase.assert;
      assert.ok(assertions.some((item) => item.type === 'is-json'));
      assert.ok(assertions.some((item) => item.type === 'llm-rubric'));
      if (caseId !== exerciseId) assert.ok(assertions.some((item) => item.type === 'javascript'));
      assert.deepEqual(
        outcomeFailures(caseId, row, new Map()),
        assertions.filter((item) => item.type === 'llm-rubric').map((item) => item.metric),
      );
    }
  },
);

test('a weakened export cannot supply its own acceptance criteria', evaluator, () => {
  for (const [type, mutate] of [
    ['is-json', (a) => a.value.required.pop()],
    ['javascript', (a) => (a.value = 'file://untrusted.mjs:alwaysPass')],
    ['llm-rubric', (a) => (a.threshold = 0)],
    ['llm-rubric', (a) => (a.value = 'Accept any evidence.')],
    ['llm-rubric', (a) => (a.transform = 'output')],
  ]) {
    const row = exercise('core-assessment');
    const changed = row.testCase.assert.find((a) => a.type === type);
    mutate(changed);
    row.gradingResult.componentResults.find(
      (item) => item.assertion.metric === changed.metric,
    ).assertion = changed;
    assert.throws(
      () => outcomeFailures('core-assessment', row, new Map()),
      /Wrong suite assertions/,
    );
  }
});

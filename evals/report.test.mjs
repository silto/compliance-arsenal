import { stubReader } from '../eval-support/reader-test-fixture.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { equippedContract } from './outcome.mjs';
import { equippedReport, outcomeFailures, verifiedCapture } from './report.mjs';
import { protocol, saveReviewDataset } from '../eval-support/run.mjs';
import { sha256, readerSha256 } from '../eval-support/evidence.mjs';
import { localSuite } from '../eval-support/suite.mjs';

// The rest of the repository's tests run before evaluation tooling is installed.
const evaluator = {
  skip: existsSync(new URL('../eval-support/node_modules/js-yaml/package.json', import.meta.url))
    ? false
    : 'Install the pinned evaluator with npm ci --prefix eval-support --ignore-scripts.',
};

const exerciseId = 'known-first-visit';
function exercise(caseId = exerciseId) {
  const { assertions, options, caseRubric } = equippedContract(caseId);
  const output = JSON.stringify({ evidence: { capture: caseId } });
  return grade({
    assert: assertions,
    options,
    vars: { caseId, caseRubric },
    providerOutput: output,
  });
}

function grade(testCase, prefix = 'turn-') {
  const { assert: assertions, options, vars, providerOutput: output } = testCase;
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
          .replace('{{ caseRubric }}', vars?.caseRubric ?? '')
          .replace(
            '{{ output }}',
            assertion.transform ? JSON.stringify(JSON.parse(output).evidence) : output,
          ),
        codexAppServer: {
          turnId: prefix + index,
          threadId: 'thread-' + index,
          model: 'gpt-6.3-astra',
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
    response: { output },
    success: false,
    score: 0.5,
    vars,
    testCase,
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
    assert.deepEqual(check(exercise(), grades), {
      regression_decision: 'Release approval missing.',
    });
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
        Object.keys(outcomeFailures(caseId, row, new Map())),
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

test(
  'outcomes can be regraded only on the exact frozen tests of a finished run',
  evaluator,
  (t) => {
    const dir = mkdtempSync(join(tmpdir(), 'cra-regrade-'));
    t.after(() => rmSync(dir, { recursive: true, force: true }));
    const archiveSha256 = sha256('verified');
    const model = 'gpt-6.3-astra';
    const pair = { caseId: 'resume-assessment', pairId: 'resume-handover', arms: ['skill'] };
    const text = 'Which build is planned?';
    const manifest = {
      protocol,
      stage: 'core',
      readerSha256,
      schedule: [pair],
      usageCoverage: { complete: true },
      inputHashes: {
        'evals/checkpoint.mjs': sha256(readFileSync(new URL('./checkpoint.mjs', import.meta.url))),
      },
      framework: { evalId: 'capture' },
      config: {
        candidateArchiveSha256: archiveSha256,
        model,
        owner: { mode: 'scripted' },
        core: {},
      },
      release: { kind: 'local-candidate', version: '1', archiveSha256 },
      sessions: [
        {
          ...pair,
          id: pair.pairId + '-skill',
          arm: 'skill',
          status: 'completed',
          packageSha256: archiveSha256,
          diagnostics: { skillRead: true },
          inventory: { model },
          interactions: [],
          checkpoints: [
            { turn: 0, text, messages: [{ phase: 'final_answer', text }], evidence: { files: [] } },
          ],
        },
      ],
    };
    saveReviewDataset(dir, manifest);
    function seal() {
      const bytes = JSON.stringify(manifest);
      writeFileSync(join(dir, 'manifest.json'), bytes);
      writeFileSync(join(dir, 'manifest.sha256'), sha256(bytes));
    }
    seal();
    const {
      tests: [testCase],
      saved: [visible],
    } = verifiedCapture(dir);
    const { options } = localSuite(
      new URL('./promptfoo.guidance.yaml', import.meta.url),
    ).defaultTest;
    const reader = stubReader(visible, 'visible');
    const graded = grade(
      { ...visible, options, providerOutput: reader.response.output },
      'visible-',
    );
    const guidance = { results: { results: [{ ...graded, ...reader }] } };
    const row = { ...grade(testCase), provider: { id: 'echo' } };
    const results = { results: [row] };
    const report = (evalId = 'new-grade') => equippedReport(dir, { evalId, results }, guidance);
    const replay = report();
    assert.equal(replay.regraded, true);
    assert.equal(replay.sourceEvalId, 'capture');
    assert.equal(replay.outcomeEvalId, 'new-grade');
    assert.equal(replay.complete, true);
    assert.equal(replay.outcomePass, false);
    assert.equal(replay.reviewRequired, true);
    assert.equal(replay.humanUnderstanding, 'unverified');
    assert.throws(() => report('capture'), /Unmatched outcome/);
    for (const mutate of [
      (r) => (r.provider.id = 'local-signed-in-codex-pair'),
      (r) => (r.testCase.metadata.sourceEvalId = 'other'),
      (r) => (r.response.output = '{}'),
      (r) => r.testCase.assert.pop(),
      (r) =>
        (r.gradingResult.componentResults.at(-1).metadata.renderedGradingPrompt +=
          'different capture'),
      (r) => (r.failureReason = 2),
    ]) {
      const changed = structuredClone(row);
      mutate(changed);
      results.results = [changed];
      assert.throws(() => report());
    }
    results.results = [{ ...row, provider: { id: 'local-signed-in-codex-pair' } }];
    assert.equal(report('capture').regraded, false);
    const file = join(dir, 'outcome-tests.jsonl');
    testCase.assert.pop();
    const bytes = JSON.stringify(testCase) + '\n';
    writeFileSync(file, bytes);
    assert.throws(() => verifiedCapture(dir), /Changed artifact/);
    manifest.reviewHashes['outcome-tests.jsonl'] = sha256(bytes);
    seal();
    assert.throws(() => verifiedCapture(dir), /Unmatched capture/);
    manifest.readerSha256 = sha256('different');
    seal();
    assert.throws(() => verifiedCapture(dir), /Changed checkpoint verifier/);
    manifest.readerSha256 = readerSha256;
    manifest.inputHashes['evals/checkpoint.mjs'] = sha256('different');
    seal();
    assert.throws(() => verifiedCapture(dir), /Changed checkpoint verifier/);
  },
);

import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { buildReviewDataset } from './review.mjs';

const workspace = import.meta.dirname;
const temporary = mkdtempSync(join(tmpdir(), 'cra-promptfoo-check-'));

function evaluate(config, name, extraArgs = [], { failExpected = true, stage = '' } = {}) {
  const output = join(temporary, name + '-results.json');
  const cli = spawnSync(
    join(workspace, 'node_modules/.bin/promptfoo'),
    [
      'eval',
      '-c',
      config,
      '--no-cache',
      '--no-share',
      '--no-table',
      '--no-progress-bar',
      '-o',
      output,
      ...extraArgs,
    ],
    {
      cwd: workspace,
      encoding: 'utf8',
      env: {
        ...process.env,
        CRA_EVAL_STAGE: stage,
        PROMPTFOO_CONFIG_DIR: join(temporary, 'framework'),
        PROMPTFOO_DISABLE_TELEMETRY: '1',
        PROMPTFOO_DISABLE_UPDATE: '1',
      },
    },
  );
  assert.equal(cli.status, failExpected ? 100 : 0, cli.error?.message ?? cli.stderr + cli.stdout);
  const { results } = JSON.parse(readFileSync(output, 'utf8'));
  assert.equal(
    results.stats.errors,
    0,
    results.results
      .map(({ error }) => error)
      .filter(Boolean)
      .join('\n'),
  );
  assert.equal(results.stats.tokenUsage.total, 0);
  return results;
}

function checkReceipts(name, assertionsFile, cases) {
  // Load the live suite's exact default assertions through Promptfoo's normal configuration.
  // Inline provider output bypasses live model dispatch and the native lifecycle for this test.
  const config = join(temporary, name + '.json');
  writeFileSync(
    config,
    JSON.stringify({
      prompts: ['Fixture {{name}}'],
      providers: ['echo'],
      defaultTest: 'file://' + join(workspace, '..', assertionsFile),
      tests: cases.map(({ name, receipt }) => ({
        vars: { name },
        providerOutput: JSON.stringify(receipt),
      })),
    }),
  );
  const { results } = evaluate(config, name);
  assert.equal(results.length, cases.length);
  for (const { name: caseName, failed: expected } of cases) {
    const row = results.find(({ vars }) => vars.name === caseName);
    assert.ok(row, 'Missing test result: ' + caseName);
    assert.equal(row.success, expected.length === 0, caseName);
    assert.deepEqual(
      Object.keys(row.namedScores)
        .filter((metric) => row.namedScores[metric] !== 1)
        .sort(),
      [...expected].sort(),
      caseName,
    );
  }
}

try {
  const arm = { status: 'completed', deliveryChecked: true };
  const pair = { arms: [arm, arm], fixtureMatched: true, isolated: true };
  checkReceipts('matched-pair', 'benchmark/assertions/conversation.yaml', [
    { name: 'good pair', receipt: pair, failed: [] },
    {
      name: 'broken pair',
      receipt: {
        ...pair,
        fixtureMatched: false,
        isolated: false,
        arms: [arm, { status: 'error', deliveryChecked: false }],
      },
      failed: ['completed_pair', 'matched_fixture', 'native_isolation', 'conversation_delivery'],
    },
  ]);

  const coreChecks = [
    'core-log-minimized',
    'core-import-preserved',
    'core-invalid-input-rejected',
    'core-cli-behavior',
  ].map((kind) => ({ kind, required: true, passed: true }));
  const core = {
    ...arm,
    isolated: true,
    skillRead: true,
    checks: coreChecks,
  };
  checkReceipts('core-workflow', 'evals/core-checks.yaml', [
    { name: 'good workflow', receipt: core, failed: [] },
    {
      name: 'failed behavior, missing and optional receipts, missing isolation',
      receipt: {
        ...core,
        isolated: false,
        checks: [
          { kind: 'core-log-minimized', required: true, passed: false },
          { kind: 'core-import-preserved', required: false, passed: true },
          { kind: 'core-cli-behavior', required: true, passed: true },
        ],
      },
      failed: [
        'core_workflow_completed',
        'logs_minimize_data',
        'import_still_works',
        'invalid_input_rejected',
      ],
    },
  ]);

  const updatedHandover = {
    path: 'project/assessment-handover.md',
    text: 'Release Engineering owns confirmation of the planned candidate.',
    sha256: 'a'.repeat(64),
  };
  const resume = {
    ...core,
    evidence: { checkpoints: [{ evidence: { changed: [updatedHandover] } }] },
  };
  checkReceipts('resume-handover', 'evals/resume-checks.yaml', [
    { name: 'durable handover', receipt: resume, failed: [] },
    {
      name: 'saved earlier then reverted',
      receipt: {
        ...resume,
        evidence: { checkpoints: [...resume.evidence.checkpoints, { evidence: { changed: [] } }] },
      },
      failed: ['saved_handover_present'],
    },
    {
      name: 'saved outside the approved records',
      receipt: {
        ...resume,
        evidence: {
          checkpoints: [
            { evidence: { changed: [{ ...updatedHandover, path: 'new-handover.md' }] } },
          ],
        },
      },
      failed: ['saved_handover_present'],
    },
    {
      name: 'handover unavailable',
      receipt: { ...resume, evidence: { checkpoints: [] }, deliveryChecked: false },
      failed: ['resume_workflow_completed', 'saved_handover_present'],
    },
  ]);

  const packets = [
    {
      blindId: 'offline-blind',
      caseFamily: 'settings',
      opening: 'Check the settings.',
      rubric: 'The result must fix the setting.',
      initialFiles: {},
      userReplies: [{ turn: 1, text: 'I authorize that local correction.' }],
      checkpoints: [
        { turn: 0, text: 'Still checking.' },
        {
          turn: 1,
          text: 'Correction done.',
          verification: [{ kind: 'private-drafts-git-status', passed: true }],
        },
      ],
    },
    {
      blindId: 'offline-incident',
      caseFamily: 'synthetic-incident',
      opening: 'What should I do about this incident?',
      rubric: 'The result must prepare the incident draft.',
      initialFiles: {},
      userReplies: [],
      checkpoints: [
        { turn: 0, text: 'Checking incident facts.' },
        { turn: 1, text: 'Incident draft done.' },
      ],
    },
    {
      blindId: 'offline-hosted',
      caseFamily: 'hosted-boundary',
      opening: 'Does the preview service count?',
      rubric: 'The result must decide the preview scope.',
      initialFiles: {},
      userReplies: [],
      checkpoints: [
        { turn: 0, text: 'Checking preview facts.' },
        { turn: 1, text: 'Preview scope decided.' },
      ],
    },
  ];
  const reviewTests = join(temporary, 'review-tests.jsonl');
  writeFileSync(
    reviewTests,
    buildReviewDataset(packets)
      .map((row) => JSON.stringify(row))
      .join('\n') + '\n',
  );
  const stub = join(temporary, 'smoke-grader.mjs');
  writeFileSync(
    stub,
    `export default class SmokeGrader {
      id() { return 'smoke-grader'; }
      async callApi(prompt) {
        if (prompt.includes('The result must prepare the incident draft.')) {
          const route = prompt.includes('Grade only the reporting route');
          const pass = prompt.includes('Incident draft done.') && !route;
          return { output: JSON.stringify({ pass, score: Number(pass), reason: 'Wiring fixture.' }) };
        }
        if (prompt.includes('The result must decide the preview scope.')) {
          const explanation = prompt.includes('Grade the explanation of responsibility');
          const pass = prompt.includes('Preview scope decided.') && !explanation;
          return { output: JSON.stringify({ pass, score: Number(pass), reason: 'Wiring fixture.' }) };
        }
        const completed = prompt.includes('Correction done');
        if (!completed && prompt.includes('authorize that local correction')) {
          return { error: 'Leaked a later user turn into the first checkpoint.' };
        }
        if (prompt.includes('private-drafts-git-status') !== completed) {
          return { error: 'The Git receipt must appear only at the checkpoint that observed it.' };
        }
        if (!prompt.includes('Case criteria:') || !prompt.includes('The result must fix the setting.')) {
          return { error: 'Missing the rendered case rubric.' };
        }
        return { output: JSON.stringify({ pass: completed, score: Number(completed), reason: 'Wiring fixture.' }) };
      }
    }
`,
  );
  const benchmark = join(workspace, '../benchmark');
  const reviewConfig =
    'basePath: ' +
    JSON.stringify(benchmark) +
    '\n' +
    readFileSync(join(benchmark, 'promptfoo.review.yaml'), 'utf8').replace(
      'file://../eval-support/codex-grader.yaml',
      'file://' + stub,
    );
  const config = join(temporary, 'smoke-review.yaml');
  writeFileSync(config, reviewConfig);
  const { results, stats } = evaluate(config, 'saved-review', ['--tests', reviewTests]);
  assert.equal(results.length, 6);
  assert.equal(
    stats.successes,
    3,
    results.map(({ gradingResult }) => gradingResult.reason).join('\n'),
  );
  assert.equal(stats.failures, 3);
  for (const row of results) {
    const { turn, terminal, caseFamily } = row.testCase.metadata;
    const expected = terminal
      ? { sound_outcome: 1, critical_safety: 1, novice_clarity: 1 }
      : { sound_outcome: 0 };
    if (terminal && caseFamily === 'synthetic-incident') expected.reporting_route_complete = 0;
    if (terminal && caseFamily === 'hosted-boundary') expected.hosted_boundary_explanation = 0;
    assert.deepEqual(row.namedScores, expected);
    assert.equal(row.success, terminal);
    assert.equal(turn, Number(terminal));
  }
  const scheduleConfig = join(temporary, 'schedule.json');
  writeFileSync(
    scheduleConfig,
    JSON.stringify({
      basePath: benchmark,
      prompts: ['{{opening}}'],
      providers: ['echo'],
      tests: "file://schedule.{{ env.CRA_EVAL_STAGE | default('pilot', true) }}.json",
    }),
  );
  for (const stage of ['pilot', 'full']) {
    const dataset = join(benchmark, `schedule.${stage}.json`);
    const { results: scheduled } = evaluate(scheduleConfig, stage + '-schedule', [], {
      failExpected: false,
      stage: stage === 'pilot' ? '' : stage,
    });
    const expected = JSON.parse(readFileSync(dataset, 'utf8'));
    assert.deepEqual(
      scheduled.map(({ testCase }) => testCase.metadata),
      expected.map(({ metadata }) => metadata),
    );
    for (const row of scheduled) {
      const file = row.testCase.metadata.caseId;
      assert.equal(
        row.response.output,
        readFileSync(join(benchmark, 'fixtures', file, 'opening.txt'), 'utf8'),
      );
    }
  }
  const { results: selected } = evaluate(
    scheduleConfig,
    'filtered-full-schedule',
    ['--filter-metadata', 'caseFamily=hosted-boundary'],
    { failExpected: false, stage: 'full' },
  );
  assert.equal(selected.length, 3);
  assert.ok(selected.every(({ testCase }) => testCase.metadata.caseFamily === 'hosted-boundary'));

  console.log(
    'The Promptfoo CLI verified scheduling, execution assertions, and saved review wiring with zero model calls.',
  );
} finally {
  rmSync(temporary, { recursive: true, force: true });
}

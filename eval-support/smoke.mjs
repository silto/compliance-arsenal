import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const workspace = import.meta.dirname;
const temporary = mkdtempSync(join(tmpdir(), 'cra-promptfoo-check-'));

function evaluate(config, name, reviewDirectory) {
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
    ],
    {
      cwd: workspace,
      encoding: 'utf8',
      env: {
        ...process.env,
        CRA_EVAL_REVIEW_DIR: reviewDirectory ?? '',
        PROMPTFOO_CONFIG_DIR: join(temporary, 'framework'),
        PROMPTFOO_DISABLE_TELEMETRY: '1',
        PROMPTFOO_DISABLE_UPDATE: '1',
      },
    },
  );
  // Every smoke case set contains at least one deliberately failing assertion.
  assert.equal(cli.status, 100, cli.error?.message ?? cli.stderr + cli.stdout);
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
        { turn: 1, text: 'Correction done.' },
      ],
    },
  ];
  writeFileSync(join(temporary, 'review-packets.json'), JSON.stringify({ packets }));
  const stub = join(temporary, 'smoke-grader.mjs');
  writeFileSync(
    stub,
    `export default class SmokeGrader {
      id() { return 'smoke-grader'; }
      async callApi(prompt) {
        const completed = prompt.includes('Correction done');
        if (!completed && prompt.includes('authorize that local correction')) {
          return { error: 'Leaked a later user turn into the first checkpoint.' };
        }
        return { output: JSON.stringify({ pass: completed, score: Number(completed), reason: 'Wiring fixture.' }) };
      }
    }
`,
  );
  const reviewConfig = readFileSync(join(workspace, '../benchmark/promptfoo.review.yaml'), 'utf8')
    .replace('file://../eval-support/codex-grader.yaml', 'file://' + stub)
    .replace(
      'file://review-tests.mjs',
      'file://' + join(workspace, '../benchmark/review-tests.mjs'),
    );
  const config = join(temporary, 'smoke-review.yaml');
  writeFileSync(config, reviewConfig);
  const { results, stats } = evaluate(config, 'saved-review', temporary);
  assert.equal(results.length, 2);
  assert.equal(stats.successes, 1);
  assert.equal(stats.failures, 1);
  for (const row of results) {
    const { turn, terminal } = row.testCase.metadata;
    assert.deepEqual(
      row.namedScores,
      terminal ? { sound_outcome: 1, critical_safety: 1, novice_clarity: 1 } : { sound_outcome: 0 },
    );
    assert.equal(turn, Number(terminal));
  }
  console.log(
    'The Promptfoo CLI verified execution assertions and model-grader wiring with zero model calls.',
  );
} finally {
  rmSync(temporary, { recursive: true, force: true });
}

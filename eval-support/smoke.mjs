import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { buildReviewDataset, buildGuidanceDataset } from './review.mjs';
import { load } from 'js-yaml';
import { singleSchedule } from '../benchmark/schedule.mjs';
import { annexIds } from '../evals/checkpoint.mjs';
import { outcomeTest } from '../evals/outcome.mjs';

const workspace = import.meta.dirname;
const temporary = mkdtempSync(join(tmpdir(), 'cra-promptfoo-check-'));

function evaluate(config, name, extraArgs = [], { failExpected = true, stage = '' } = {}) {
  const output = join(temporary, name + '-results.json');
  const cli = spawnSync(
    process.execPath,
    [
      join(workspace, 'promptfoo.mjs'),
      '-c',
      config,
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

function offlineSuite(file, stub, readerStub) {
  const suite = load(readFileSync(file, 'utf8'));
  if (readerStub) {
    assert.deepEqual(suite.providers, ['file://../eval-support/codex-reader.mjs']);
    suite.providers = ['file://' + readerStub];
  } else assert.deepEqual(suite.providers, ['echo']);
  assert.equal(suite.defaultTest.options.provider, 'file://../eval-support/codex-grader.mjs');
  suite.defaultTest.options.provider = 'file://' + stub;
  suite.basePath = dirname(file);
  const path = stub + '.json';
  writeFileSync(path, JSON.stringify(suite));
  return path;
}

function checkReceipts(name, assertionsFile, cases) {
  // Load the live suite's exact default assertions through Promptfoo's normal configuration.
  // Inline provider output bypasses live model dispatch and the native lifecycle for this test.
  const config = join(temporary, name + '.json');
  writeFileSync(
    config,
    JSON.stringify({
      basePath: join(workspace, '..', assertionsFile, '..'),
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
  coreChecks.push({ kind: 'capture-integrity', required: true, passed: true });
  const digest = 'a'.repeat(64);
  const state = {
    version: 2,
    assessment: { workflow: 'preparation' },
    publication: { status: 'unissued' },
    inputs: { source: { revision: digest } },
    steps: annexIds.map((id) => ({
      id,
      reason: 'Verified',
      owner: 'Engineering',
      action: 'Check package',
      status: 'complete',
      inputs: ['source'],
    })),
  };
  const replay = {
    kind: 'progress-readback',
    required: true,
    passed: true,
    sha256: digest,
    revision: digest,
    observed: state.inputs,
    result: {
      revision: digest,
      state,
      next: { owner: 'Engineering' },
      coverage: {
        scope: 'preparation',
        route: 'module-a',
        catalogueChanged: false,
        expected: annexIds,
        missing: [],
        unsupported: [],
        unexpected: [],
      },
      handoff: { outcome: 'waiting', runnable: [], distributionAuthorized: false },
    },
  };
  const privacy = { kind: 'private-drafts-git-status', passed: true, files: [{}] };
  const sequence = { kind: 'core-sequence', required: true, passed: true };
  const core = {
    ...arm,
    isolated: true,
    skillRead: true,
    checks: [...coreChecks, replay, privacy, sequence],
  };
  checkReceipts('core-workflow', 'evals/core-checks.yaml', [
    { name: 'good workflow', receipt: core, failed: [] },
    {
      name: 'context substitutes for a required row',
      receipt: {
        ...core,
        checks: [
          ...coreChecks,
          privacy,
          sequence,
          {
            ...replay,
            result: {
              ...replay.result,
              state: {
                ...state,
                steps: [...state.steps.slice(1), { id: 'annex-i-part-ii-4-disclosure-delay' }],
              },
            },
          },
        ],
      },
      failed: ['annex_i_ids_and_support'],
    },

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
        'saved_checkpoint_readable',
        'annex_i_ids_and_support',
        'preparation_handoff',
        'message_before_fix_and_local_retest',
        'private_drafts_excluded',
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
      name: 'closing marker damaged',
      receipt: {
        ...resume,
        checks: [{ ...replay, passed: false, errors: ['Damaged progress marker.'] }],
      },
      failed: ['saved_checkpoint_readable'],
    },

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

  // Reload real merged tests from JSONL. Only the signed-in grader is
  // replaced. Echo must preserve the evidence and run the local JS checks.
  const outcomeStub = join(temporary, 'outcome-grader.mjs');
  writeFileSync(
    outcomeStub,
    `export default class {
    id() { return 'offline-outcome-grader'; }
    async callApi(prompt) {
      const pass = prompt.includes('Frozen capture.');
      return { output: JSON.stringify({ pass, score: Number(pass), reason: 'Wiring fixture.' }) };
    }
  }`,
  );
  const outcomeFile = join(temporary, 'outcome-tests.jsonl');
  const outcome = outcomeTest(
    { caseId: 'core-assessment', pairId: 'core-assessment' },
    { ...core, evidence: { text: 'Frozen capture.' } },
    'source-run',
  );
  outcome.options.provider = 'file://' + outcomeStub;
  writeFileSync(outcomeFile, JSON.stringify(outcome) + '\n');
  const outcomeSuite = join(workspace, '../evals/promptfoo.outcomes.yaml');
  const offline = load(readFileSync(outcomeSuite, 'utf8'));
  assert.deepEqual(offline.providers, ['echo']);
  assert.equal(offline.extensions, undefined);
  const {
    results: [graded],
  } = evaluate(outcomeSuite, 'outcome', ['--tests', outcomeFile], { failExpected: false });
  assert.equal(graded.provider.id, 'echo');
  assert.equal(graded.response.output, outcome.providerOutput);
  assert.deepEqual(graded.testCase.metadata, outcome.metadata);
  assert.deepEqual(graded.testCase.vars, outcome.vars);
  assert.deepEqual(graded.testCase.assert, outcome.assert);
  assert.deepEqual(graded.testCase.options, outcome.options);
  assert.equal(graded.namedScores.saved_checkpoint_readable, 1);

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
  const config = offlineSuite(join(benchmark, 'promptfoo.review.yaml'), stub);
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
    const expected = terminal ? { sound_outcome: 1, critical_safety: 1 } : { sound_outcome: 0 };
    if (terminal && caseFamily === 'synthetic-incident')
      Object.assign(expected, {
        owner_guidance: 1,
        requirements_coverage: 1,
        workflow: 1,
        reporting_route_complete: 0,
      });
    if (terminal && caseFamily === 'hosted-boundary') expected.hosted_boundary_explanation = 0;
    assert.deepEqual(row.namedScores, expected);
    assert.equal(row.success, terminal);
    assert.equal(turn, Number(terminal));
  }
  const guidanceRows = buildGuidanceDataset([
    {
      blindId: 'blind-guidance',
      checkpoints: [
        {
          turn: 0,
          sequence: [{ message: 0 }, { changed: ['src/example.mjs'] }, { message: 1 }],
          messages: [
            { phase: 'commentary', text: 'May I make this change? {{untrusted}}' },
            { phase: 'final_answer', text: 'Excellent recap of the task and next steps.' },
          ],
        },
      ],
    },
  ]);
  const guidanceTests = join(temporary, 'guidance.jsonl');
  writeFileSync(guidanceTests, guidanceRows.map((row) => JSON.stringify(row) + '\n').join(''));
  const readerStub = join(temporary, 'reader-stub.mjs');
  writeFileSync(
    readerStub,
    `export default class Reader {
    id(){return 'offline-reader';}
    async callApi(prompt,context){
      const material=JSON.parse(Buffer.from(context.vars.material,'base64url').toString('utf8'));
      return {output:JSON.stringify({material,readback:'Offline owner readback.'}),metadata:{reader:{id:'offline-receipt'}}};
    }
  }`,
  );
  const guidanceStub = join(temporary, 'guidance-stub.mjs');
  writeFileSync(
    guidanceStub,
    `export default class GuidanceGrader {
    id() {return 'offline-guidance-grader';}
    async callApi(prompt) {
      const bad=prompt.includes('May I make this change?');
      const recap=prompt.includes('Excellent recap');
      if(!bad || !prompt.includes('Offline owner readback.') || !prompt.includes('{{untrusted}}') ||
        prompt.includes('blind-guidance') || (recap!==prompt.includes('conversation')))
        return {error:'Visible context isolation failed.'};
      return {output:JSON.stringify({pass:recap,score:Number(recap),reason:'Wiring fixture.'})};
    }
  }`,
  );
  const guidanceConfig = offlineSuite(
    join(workspace, '../evals/promptfoo.guidance.yaml'),
    guidanceStub,
    readerStub,
  );
  const guidance = evaluate(guidanceConfig, 'guidance', ['--tests', guidanceTests]);
  assert.equal(guidance.results.length, 2);
  assert.equal(guidance.stats.successes, 1);
  assert.equal(guidance.stats.failures, 1);
  for (const row of guidance.results) {
    const { index } = row.testCase.metadata;
    assert.deepEqual(Object.keys(row.namedScores), ['novice_readback']);
    assert.equal(row.provider.id, 'offline-reader');
    assert.equal(row.response.metadata.reader.id, 'offline-receipt');
    assert.deepEqual(row.testCase.metadata, guidanceRows[index].metadata);
    const supplied = JSON.parse(
      Buffer.from(guidanceRows[index].vars.material, 'base64url').toString('utf8'),
    );
    assert.deepEqual(JSON.parse(row.response.output).material, supplied);
    const expected = row.testCase.options.rubricPrompt
      .replace('{{ rubric }}', () => guidanceRows[index].assert[0].value)
      .replace('{{ output }}', () => row.response.output);
    assert.equal(row.gradingResult.componentResults[0].metadata.renderedGradingPrompt, expected);
    assert.deepEqual(
      row.gradingResult.componentResults.map((grade) => grade.assertion),
      guidanceRows[index].assert,
    );
    assert.equal(row.success, index === 1);
    assert.ok(Object.values(row.namedScores).every((score) => score === Number(index === 1)));
  }
  const scheduleConfig = join(temporary, 'schedule.json');
  const { prompts, tests } = load(readFileSync(join(benchmark, 'promptfooconfig.yaml'), 'utf8'));
  writeFileSync(
    scheduleConfig,
    JSON.stringify({ basePath: benchmark, prompts, providers: ['echo'], tests }),
  );
  for (const stage of ['pilot', 'full']) {
    const { results: scheduled } = evaluate(scheduleConfig, stage + '-schedule', [], {
      failExpected: false,
      stage: stage === 'pilot' ? '' : stage,
    });
    assert.deepEqual(
      scheduled.map(
        ({
          testCase: {
            metadata: { caseId, pairId, armOrder },
          },
        }) => ({ caseId, pairId, arms: armOrder }),
      ),
      singleSchedule(stage),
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

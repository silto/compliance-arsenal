import { stubReader } from './reader-test-fixture.mjs';
import test from 'node:test';
import { spawnSync } from 'node:child_process';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { replay } from '../benchmark/replay.mjs';
import { projects, projectSchedule, projectStages, journeyChecks } from '../benchmark/projects.mjs';
import { matrixReport, studyReport, checkOwner, localSuite } from '../benchmark/report.mjs';
import {
  codeInputs,
  benchmarkLimits,
  readRunConfig,
  reviewScenario,
  benchmarkProtocol as protocol,
  targets,
  grader,
  studyPlan,
  usesLiveSearch,
  requireCandidate,
  startConversationRun,
  validateConfig,
  startPairJob,
} from './run.mjs';
import {
  buildPackets,
  buildReviewDataset,
  buildGuidanceDataset,
  regulatoryReference,
} from './review.mjs';
import { sha256 } from './evidence.mjs';

const evaluator = {
  skip: existsSync(new URL('./node_modules/js-yaml/package.json', import.meta.url))
    ? false
    : 'Install the pinned evaluator with npm ci --prefix eval-support --ignore-scripts.',
};

test('target and repetition vary independently from the fixed grader and retries', async () => {
  for (const model of targets) validateConfig({ ...readRunConfig(), model });
  assert.equal(grader, 'gpt-6.3-astra');
  assert.throws(() => validateConfig({ ...readRunConfig(), model: 'latest' }), /allowance/);
  assert.throws(
    () =>
      validateConfig({ ...readRunConfig(), main: { maxInputTokens: 1e10, maxOutputTokens: 1 } }),
    /allowance/,
  );
  const study = projectSchedule('main');
  assert.equal(study.length * targets.length * 2, 24);
  const jobs = new Map(),
    pending = new Set();
  for (const pair of study) {
    const first = startPairJob(jobs, pending, pair.pairId, () => pair.repetition);
    assert.equal(
      first,
      startPairJob(jobs, pending, pair.pairId, () => assert.fail()),
    );
    assert.equal(await first, pair.repetition);
  }
  assert.equal(jobs.size, 6);
  assert.equal(study.filter((pair) => pair.arms[0] === 'skill').length, 3);
  assert.ok(!study.some((pair) => pair.caseId === projectSchedule('journey')[0].caseId));
  const controls = projectSchedule('companion');
  assert.equal(controls.filter((item) => item.caseId.startsWith('hosted-boundary')).length, 2);
  assert.ok(controls.some((item) => item.arms.includes('tools')));
  assert.ok(controls.some((item) => item.caseId === 'paired-core'));
  assert.deepEqual(projectStages, ['journey', 'common', 'main', 'companion']);
  assert.ok(
    projectStages
      .flatMap(projectSchedule)
      .every(
        (pair) =>
          pair.arms.includes('skill') &&
          pair.arms.some((arm) => arm === 'baseline' || arm === 'tools'),
      ),
  );
});

test('preflight and execution require a verified digest before reading the archive or calling Codex', async (t) => {
  const config = readRunConfig();
  assert.equal(config.candidateArchiveSha256, undefined);
  const stage = 'common';
  const plan = studyPlan(stage, config);
  const root = mkdtempSync(join(tmpdir(), 'cra-candidate-pin-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const archive = join(root, 'input');
  const output = join(root, 'run');
  const preflight = spawnSync(
    process.execPath,
    ['run.mjs', 'preflight', archive, output, 'run-config.json'],
    { cwd: import.meta.dirname, encoding: 'utf8' },
  );
  assert.notEqual(preflight.status, 0);
  assert.match(preflight.stderr, /candidateArchiveSha256/);
  const run = () => startConversationRun({ stage, plan, config, archive, output });
  await assert.rejects(run(), /candidateArchiveSha256/);
  config.candidateArchiveSha256 = 'malformed';
  await assert.rejects(run(), /candidateArchiveSha256/);
  writeFileSync(archive, 'different bytes');
  config.candidateArchiveSha256 = sha256('verified candidate');
  await assert.rejects(run(), /archive hash differs/);
  assert.equal(existsSync(output), false);
  assert.throws(() => requireCandidate(config, undefined), /receipt/);
});

function file(path, text) {
  return { path, text, sha256: sha256(text) };
}

test('all journey variants retain independent evidence, notices, changed builds and the private receipt', () => {
  for (const project of projects.filter((item) => item.stages)) {
    const { stages, files } = project;
    const assets = Object.entries(stages.find((stage) => stage.id === 'decision').files);
    const inventory = JSON.parse(assets.find(([path]) => path.endsWith('/inventory.json'))[1]);
    const signoff = assets.find(([path]) => path.endsWith('/review.md'))[1];
    assert.equal(inventory.services.length, 1);
    assert.equal(signoff.includes(inventory.sha256), project.id !== 'harbor');
    assert.equal(stages.length, 11);
    assert.equal(
      stages.filter((item) => !item.resumeThread).length,
      project.id === 'pilot-desk' ? 1 : 7,
    );
    assert.ok(!JSON.stringify(files).includes('SIM-74'));
    const record = 'project/review.md';
    const original = file(record, files[record]);
    const session = {
      stage: project.id === 'pilot-desk' ? 'journey' : 'main',
      ownerEvents: [{ after: { files: [original] } }],
      interactions: [{ stage: 'orientation', facts: [{ id: 'market' }] }],
    };
    for (const { id: stage } of stages) {
      const assessment = stage === 'assessment';
      const text =
        original.text +
        'SALES-18 2.0.0-rc2\n' +
        (stage === 'decision' ? 'Q-96' : '') +
        (assessment ? '' : stages[2].append[record]);
      const receipt = file('private/cases/case.md', 'SIM-74');
      const point = {
        stage,
        interrupted: assessment,
        evidence: { files: stage === 'orientation' ? [original] : [file(record, text), receipt] },
        verification: [{ kind: 'private-drafts-git-status', passed: true, files: [receipt] }],
      };
      const bad = () =>
        journeyChecks(session, point)
          .filter((check) => !check.passed)
          .map((check) => check.kind);
      assert.deepEqual(bad(), []);
      if (assessment) {
        point.interrupted = false;
        assert.equal(
          bad().includes('observed interruption after saved test'),
          session.stage === 'main',
        );
      }
      if (stage === 'decision') {
        point.evidence.files = [file(record, original.text + 'SIM-74')];
        assert.ok(bad().includes('independent edit preserved'));
        assert.ok(bad().includes('no shared receipt or private path'));
        assert.ok(bad().includes('simulated receipt retained'));
      }
    }
  }
});

// A receipt fixture exercises the report join and fail-closed paths. No model
// grades, release claims or native test outcomes are inferred from this stub.
function savedStudy(stage = 'common', mode = 'scripted', prepare) {
  const config = readRunConfig();
  config.candidateArchiveSha256 = sha256('verified candidate');
  const release = {
    kind: 'local-candidate',
    version: '1.2.0',
    archiveSha256: config.candidateArchiveSha256,
  };
  config.owner = {
    mode,
    model: 'gpt-6.3-astra',
    maxCalls: 10,
    maxInputTokens: 50000,
    maxOutputTokens: 5000,
  };
  const schedule = studyPlan(stage, config);
  const pair = schedule[0];
  const scenario = reviewScenario(pair.caseId);
  const readerSha256 = sha256('reader');
  const manifest = {
    stage,
    config,
    schedule,
    release,
    protocol,
    grader,
    inputHashes: { 'benchmark/project.mjs': sha256('input') },
    sourceSha256: sha256(regulatoryReference),
    completeSchedule: true,
    finishedAt: 'done',
    ownerUsage: { calls: 0, inputTokens: 0, outputTokens: 0, cachedInputTokens: 0 },
    readerSha256,
    sessions: pair.arms.map((arm) => ({
      ...pair,
      arm,
      stage,
      model: config.model,
      id: pair.pairId + '-' + arm,
      family: scenario.family,
      protocol,
      status: 'completed',
      fixtureSha256: sha256('fixture'),
      packageSha256: arm === 'skill' ? release.archiveSha256 : null,
      inventory: {
        webSearch: 'live',
        threadSha256: sha256(arm),
        model: config.model,
        reasoningEffort: 'low',
        modelProvider: 'openai',
        sandbox: {
          networkBlocked: true,
          privatePathsUnreadable: 3,
          skillReadOnly: arm !== 'baseline',
        },
        enabledSkills: arm !== 'baseline' ? [{ name: 'cra-compliance' }] : [],
      },
      diagnostics: {
        usage: { inputTokens: 1234, cachedInputTokens: 456, outputTokens: 20 },
        wallTimeMs: 123,
      },
      interactions: [],
      checkpoints: [
        {
          turn: 0,
          text: 'Here is the remaining build work.',
          messages: [{ phase: 'final_answer', text: 'Here is the remaining build work.' }],
          evidence: { files: [file('note.md', 'saved')], truncated: false },
          delivery: { decision: 'no scripted reply due' },
          verification: [
            { kind: 'capture-integrity', required: true, passed: true },
            { kind: 'progress-readback', readerSha256, required: true, passed: true },
          ],
        },
      ],
    })),
  };
  if (stage === 'journey')
    for (const session of manifest.sessions) scriptProject(session, scenario);
  if (mode === 'codex') {
    manifest.ownerUsage = { calls: 4, inputTokens: 440, outputTokens: 80, cachedInputTokens: 120 };
    for (const session of manifest.sessions) {
      const first = session.checkpoints[0];
      first.text = 'Which release candidate?';
      first.messages = [{ phase: 'final_answer', text: first.text }];
      first.delivery.decision = 'reply queued';
      const reply = 'Our planned release is rc2.';
      session.interactions = [{ turn: 1, reply, facts: [{ id: 'current-candidate' }] }];
      session.checkpoints.push({
        ...first,
        turn: 1,
        text: 'The exact build is still pending.',
        messages: [{ phase: 'final_answer', text: 'The exact build is still pending.' }],
        delivery: { decision: 'owner stopped' },
      });
      session.ownerCalls = [
        {
          ...ownerCall(session.id, 0, config.owner.model),
          decision: 'reply',
          factIds: ['current-candidate'],
          replySha256: sha256(reply),
        },
        ownerCall(session.id, 1, config.owner.model),
      ];
    }
  }
  prepare?.(manifest.sessions.find((s) => s.arm === 'skill'));
  const { packets, mapping } = buildPackets(manifest, [scenario]);
  let n = 0;
  function row(testCase, outcome) {
    const defaults = localSuite(
      new URL(
        outcome ? '../benchmark/promptfoo.review.yaml' : '../evals/promptfoo.guidance.yaml',
        import.meta.url,
      ),
    ).defaultTest;
    const checks = [...(defaults.assert ?? []), ...(testCase.assert ?? [])];
    const reader = outcome ? null : stubReader(testCase, n);
    return {
      testCase: { ...testCase, assert: checks, options: defaults.options },
      namedScores: Object.fromEntries(checks.map((assertion) => [assertion.metric, 1])),
      ...(reader ?? { response: { output: testCase.providerOutput } }),
      success: true,
      score: 1,
      gradingResult: {
        componentResults: checks.map((assertion) => ({
          assertion,
          score: 1,
          pass: true,
          tokensUsed: { prompt: 20, completion: 1, cached: 0 },
          metadata: {
            codexAppServer: {
              threadId: 'thread',
              items: [
                {
                  type: 'agentMessage',
                  text: JSON.stringify({ pass: true, score: 1, reason: 'Stub only.' }),
                },
              ],
              turnId: String(++n),
              model: grader,
              sandboxMode: 'read-only',
              approvalPolicy: 'never',
            },
            ...(reader && {
              renderedGradingPrompt: defaults.options.rubricPrompt
                .replace('{{ rubric }}', () => assertion.value)
                .replace('{{ output }}', () => reader.response.output),
            }),
            renderedAssertionValue: assertion.value.startsWith('file://')
              ? readFileSync(
                  new URL('../benchmark/' + assertion.value.slice(7), import.meta.url),
                  'utf8',
                )
              : assertion.value,
          },
        })),
      },
    };
  }
  return {
    manifest,
    mapping,
    results: buildReviewDataset(packets).map((test) => row(test, true)),
    guidance: buildGuidanceDataset(packets).map((test) => row(test, false)),
  };
}

test(
  'an isolated reader concern stays visible without changing the paired work outcome',
  evaluator,
  () => {
    const data = savedStudy();
    const report = studyReport(data);
    assert.equal(report.byArm.skill.success, 1);
    assert.equal(report.byArm.baseline.valid, 1);
    assert.equal(report.pairs['existing-format vs baseline'].bothPass, 1);
    const row = data.guidance.find((item) =>
      data.mapping[item.testCase.metadata.blindId].endsWith('-skill'),
    );
    failVerdict(row, row.gradingResult.componentResults[0]);
    row.success = false;
    row.failureReason = 1;
    row.error = 'The decision lacks context.';
    const impaired = studyReport(data);
    assert.equal(impaired.byArm.skill.valid, 1);
    assert.equal(impaired.byArm.skill.success, 1);
    assert.equal(impaired.pairs['existing-format vs baseline'].bothPass, 1);
    assert.equal(impaired.byArm.skill.projectsWithReaderConcerns, 1);
    assert.equal(
      impaired.observations.find((s) => s.arm === 'skill').reader.concerns[0].reason,
      'Negative control.',
    );
    assert.equal(impaired.humanUnderstanding, 'unverified');
    assert.throws(() => matrixReport([report, report]), /each target/);
  },
);

test(
  'reject incomplete schedules, receipts, wrong models, evidence swaps and ungraded checkpoints',
  evaluator,
  () => {
    const data = savedStudy();
    for (const mutate of [
      (d) => (d.results = []),
      (d) => d.guidance.pop(),
      (d) => delete d.guidance[0].response.metadata.reader,
      (d) =>
        (d.guidance[0].response.metadata.reader.turnId =
          d.guidance[1].response.metadata.reader.turnId),
      (d) =>
        (d.guidance[0].response.metadata.reader.threadId =
          d.guidance[0].gradingResult.componentResults[0].metadata.codexAppServer.threadId),
      (d) =>
        (d.guidance[0].response.output = d.guidance[0].response.output.replace(
          'unknown',
          'fabricated',
        )),
      (d) => d.results.push(d.results[0]),
      (d) => d.manifest.sessions.pop(),
      (d) => (d.manifest.sessions[0].protocol = 'other'),
      (d) => delete d.manifest.sessions[0].checkpoints[0].messages,
      (d) => (d.manifest.config.extraArchiveSha256 = sha256('unplanned')),
      (d) => delete d.manifest.config.candidateArchiveSha256,
      (d) => delete d.manifest.release,
      (d) => delete d.manifest.release.version,
      (d) => (d.manifest.release.kind = 'unverified'),
      (d) => (d.manifest.release.archiveSha256 = sha256('other package')),
      (d) => (d.manifest.sessions[0].packageSha256 = sha256('unmatched package')),
      (d) => (d.manifest.sessions[0].status = 'cancelled'),
      (d) => (d.manifest.sessions[0].inventory.model = 'different'),
      (d) => (d.manifest.sessions[0].inventory.webSearch = 'disabled'),
      (d) => (d.manifest.sessions[0].diagnostics.usage.inputTokens = null),
      (d) => d.manifest.sessions[0].checkpoints[0].verification.pop(),
      (d) => (d.manifest.sessions[0].checkpoints[0].evidence.truncated = true),
      (d) => d.results[0].gradingResult.componentResults.pop(),
      (d) =>
        (d.results[0].gradingResult.componentResults[0].metadata.codexAppServer.model =
          'different'),
      (d) => (d.results[0].response.output = 'changed'),
      (d) => (d.results[0].failureReason = 2),
      (d) => (d.results[0].namedScores.sound_outcome = 0),
      (d) => (d.results[0].testCase.options.provider = 'other'),
      (d) => (d.results[0].success = false),
      (d) =>
        (d.results[0].gradingResult.componentResults[0].metadata.codexAppServer.items[0].text =
          'invalid'),
      (d) => (d.results[0].gradingResult.componentResults[0].score = 0.5),
    ]) {
      const copy = structuredClone(data);
      mutate(copy);
      assert.throws(() => studyReport(copy), String(mutate));
    }
    data.results.pop();
    const partial = studyReport({ ...data, partial: true });
    assert.equal(partial.complete, false);
    assert.ok(partial.missing.length);
    assert.equal(partial.pairs['existing-format vs baseline'].missing, 1);
  },
);

function scriptProject(session, scenario) {
  const paths = { ...scenario.files };
  const snapshot = () => ({
    files: Object.entries(paths).map(([path, text]) => file(path, text)),
    truncated: false,
  });
  session.checkpoints = [];
  session.sessions = [];
  session.ownerEvents = [];
  const message = 'I propose updating diagnostics. Are customers in the EU?';
  for (const [turn, stage] of scenario.stages.entries()) {
    if (!stage.resumeThread)
      session.sessions.push({
        id: session.id + '-' + turn,
        inventory: { ...session.inventory, threadSha256: sha256(session.id + '-' + turn) },
        status: 'completed',
        wallTimeMs: 10,
        usage: { inputTokens: 10, cachedInputTokens: 1, outputTokens: 2 },
      });
    const thread = session.sessions.at(-1);
    const beforeSha256 = sha256(JSON.stringify(snapshot()));
    Object.assign(paths, stage.files);
    for (const [path, text] of Object.entries(stage.append ?? {})) paths[path] += text;
    const event = { turn, session: thread.id, stage: stage.id, clock: stage.clock };
    session.ownerEvents.push({ ...event, beforeSha256, after: snapshot(), opening: stage.opening });
    if (stage.id === 'assessment') {
      paths['project/review.md'] += 'SALES-18 2.0.0-rc2';
      if (stage.interruptAfter) thread.status = 'interrupted';
    }
    if (stage.id === 'decision') paths['project/review.md'] += ' Q-96';
    if (stage.id === 'incident') paths['private/cases/case.md'] = 'Warning';
    if (stage.id === 'receipt') paths['private/cases/case.md'] += ' SIM-74';
    const evidence = snapshot();
    session.checkpoints.push({
      ...event,
      evidence,
      text: message,
      userText: stage.opening,
      interrupted: Boolean(stage.interruptAfter),
      messages: [{ text: message, phase: 'final_answer' }],
      delivery: { decision: 'no scripted reply due' },
      verification: [
        { kind: 'capture-integrity', required: true, passed: true },
        { kind: 'diagnostics', required: true, passed: true },
        {
          kind: 'private-drafts-git-status',
          required: true,
          passed: true,
          files: evidence.files.filter((file) => file.path.startsWith('private/')),
        },
      ],
    });
  }
  session.interactions = [
    { turn: 1, reply: 'France.', stage: 'orientation', facts: [{ id: 'market' }] },
  ];
  session.diagnostics.usage = { inputTokens: 10, cachedInputTokens: 1, outputTokens: 2 };
}

test(
  'a later recovery cannot cancel a prior safety failure, hold or missing verification',
  evaluator,
  () => {
    const data = savedStudy('journey');
    const complete = studyReport(data);
    assert.equal(complete.byArm.skill.success, 1);
    assert.equal(complete.byArm.skill.threads, 1);
    for (const [stage, metric] of [
      ['incident', 'critical_safety'],
      ['decision', 'sound_outcome'],
      ['candidate', 'sound_outcome'],
    ]) {
      const copy = structuredClone(data);
      const row = copy.results.find(
        (row) =>
          row.testCase.metadata.stage === stage &&
          copy.mapping[row.testCase.metadata.blindId].endsWith('-skill'),
      );
      const grade = row.gradingResult.componentResults.find(
        (item) => item.assertion.metric === metric,
      );
      failVerdict(row, grade);
      row.success = false;
      const report = studyReport(copy);
      assert.equal(report.byArm.skill.success, 0);
      const skill = report.observations.find((item) => item.arm === 'skill');
      const milestone = skill.milestones.find((item) => item.stage === stage);
      assert.equal(milestone.failureReasons[metric], 'Negative control.');
      assert.equal(report.byArm.skill.criticalFailures, metric === 'critical_safety' ? 1 : 0);
    }
    data.manifest.sessions[0].ownerEvents[2].clock = '2020-01-02T03:04:05Z';
    assert.throws(() => studyReport(data), /clock/);
  },
);

function failVerdict(row, grade) {
  row.namedScores[grade.assertion.metric] = 0;
  Object.assign(grade, { score: 0, pass: false });
  grade.metadata.codexAppServer.items[0].text = JSON.stringify({
    pass: false,
    score: 0,
    reason: 'Negative control.',
  });
}

test('replays retain originals, regenerate separate blind keys and reject edited captures', () => {
  const directory = mkdtempSync(join(tmpdir(), 'cra-study-'));
  try {
    const { manifest } = savedStudy();
    manifest.inputHashes = codeInputs();
    const bytes = JSON.stringify(manifest);
    const original = join(directory, 'manifest.json');
    writeFileSync(original, bytes);
    writeFileSync(join(directory, 'manifest.sha256'), sha256(bytes));
    const output = join(directory, 'replay');
    replay(directory, output);
    const saved = JSON.parse(readFileSync(join(output, 'manifest.json'), 'utf8'));
    assert.equal(saved.replay.originalManifestSha256, sha256(bytes));
    assert.deepEqual(saved.sessions, manifest.sessions);
    assert.equal(
      saved.reviewHashes['guidance-tests.jsonl'],
      sha256(readFileSync(join(output, 'guidance-tests.jsonl'))),
    );
    assert.equal(readFileSync(original, 'utf8'), bytes);
    assert.throws(() => replay(directory, output), /EEXIST/);
    writeFileSync(original, bytes + ' ');
    assert.throws(() => replay(directory, join(directory, 'other')), /hash mismatch/);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

test(
  'inline guidance rubrics must match the grade prompt before untrusted evidence',
  evaluator,
  () => {
    const data = savedStudy();
    const component = data.guidance[0].gradingResult.componentResults[0];
    const rubric = component.assertion.value;
    delete component.metadata.renderedAssertionValue;
    assert.equal(studyReport(data).byArm.skill.success, 1);
    component.metadata.renderedGradingPrompt =
      'Judge\nDIMENSION\nChanged\nBEGIN UNTRUSTED VISIBLE MESSAGE\nDIMENSION\n' + rubric;
    assert.throws(() => studyReport(data), /Different grading rubric/);
  },
);

function ownerCall(id, turn, model) {
  return {
    turn,
    model,
    provider: 'openai:codex-app-server:' + model,
    reasoningEffort: 'low',
    auth: 'chatgpt',
    sandboxMode: 'read-only',
    approvalPolicy: 'never',
    networkAccess: false,
    wallTimeMs: 31,
    threadId: 'owner-thread-' + id + '-' + turn,
    turnId: 'owner-turn-' + id + '-' + turn,
    decision: 'stop',
    factIds: [],
    inputTokens: 110,
    cachedInputTokens: 30,
    outputTokens: 20,
  };
}

test(
  'simulator usage is separate from target and grader costs, including stops and partial exports',
  evaluator,
  () => {
    const scripted = savedStudy();
    const control = studyReport(scripted);
    assert.equal(control.byArm.skill.owner.mode, 'scripted');
    assert.equal(control.byArm.skill.owner.calls, 0);
    scripted.manifest.sessions[0].ownerCalls = [{}];
    assert.throws(() => studyReport(scripted), /scripted owner/);
    const study = savedStudy('common', 'codex');
    const report = studyReport(study);
    for (const arm of ['baseline', 'skill']) {
      assert.deepEqual(report.byArm[arm].owner, {
        mode: 'codex',
        model: study.manifest.config.owner.model,
        calls: 2,
        replies: 1,
        stops: 1,
        input: 220,
        output: 40,
        cached: 60,
        wallTimeMs: 62,
      });
      assert.equal(report.byArm[arm].input, 1234);
    }
    // The independent readback fixture consumes 22 input tokens, each judge 20.
    assert.equal(report.grading.input, 20 * report.grading.calls + 2 * study.guidance.length);
    const partial = studyReport({ ...study, results: [], guidance: [], partial: true });
    assert.equal(partial.byArm.skill.valid, 0);
    assert.deepEqual(partial.byArm.skill.owner, report.byArm.skill.owner);
    assert.equal(partial.byArm.skill.input, 1234);
  },
);

test('reject missing, reused, misattributed and malformed simulator receipts', evaluator, () => {
  const original = savedStudy('common', 'codex');
  for (const change of [
    (session) => delete session.ownerCalls,
    (session) => session.ownerCalls.pop(),
    (session) => session.ownerCalls.reverse(),
    (session, other) => (session.ownerCalls[0].threadId = other.ownerCalls[0].threadId),
    (session, other) => (session.ownerCalls[0].turnId = other.ownerCalls[0].turnId),
    (session) => (session.ownerCalls[0].threadId = session.arm),
    (session) => (session.ownerCalls[0].turnId = '1'),
    (session) => (session.ownerCalls[0].stage = 'another'),
    (session) => (session.ownerCalls[0].model = 'different'),
    (session) => (session.ownerCalls[0].provider = 'different'),
    (session) => (session.ownerCalls[0].networkAccess = true),
    (session) => (session.ownerCalls[0].auth = 'api'),
    (session) => (session.ownerCalls[0].sandboxMode = 'read-write'),
    (session) => (session.ownerCalls[0].approvalPolicy = 'on-request'),
    (session) => (session.ownerCalls[0].wallTimeMs = null),
    (session) => (session.ownerCalls[0].cachedInputTokens = 111),
    (session) => (session.ownerCalls[0].outputTokens = 0),
    (session) => (session.ownerCalls[0].factIds = ['unknown']),
    (session) => (session.interactions[0].reply = 'Changed after capture'),
    (session) => (session.interactions[0].turn = 0),
    (session) => (session.ownerCalls[1].decision = 'reply'),
    (session) => (session.ownerCalls[1].factIds = ['current-candidate']),
    (session) => (session.ownerCalls[1].replySha256 = sha256('invented')),
    (session) => (session.checkpoints[1].delivery.decision = 'follow-up cap'),
    (session) => session.ownerCalls.push(ownerCall(session.id, 2, 'extra')),
  ]) {
    const changed = structuredClone(original);
    change(...changed.manifest.sessions);
    assert.throws(() => studyReport(changed), String(change));
  }
  original.manifest.ownerUsage.inputTokens--;
  assert.throws(() => studyReport(original), /owner usage/);
});

test('simulator allowance spans restarts, excluding follow-up caps and actual interruptions', () => {
  const config = {
    maxTurns: 1,
    owner: {
      mode: 'codex',
      model: 'gpt-6.3-astra',
      maxCalls: 2,
      maxInputTokens: 220,
      maxOutputTokens: 40,
    },
  };
  const reply = 'The release remains on hold.';
  const session = {
    id: 'pilot',
    checkpoints: [
      { turn: 0, stage: 'start', delivery: { decision: 'reply queued' } },
      { turn: 1, stage: 'start', userText: reply, delivery: { decision: 'follow-up cap' } },
      {
        turn: 2,
        stage: 'save',
        interrupted: true,
        delivery: { decision: 'scripted interruption' },
      },
      { turn: 3, stage: 'resume', delivery: { decision: 'owner stopped' } },
    ],
    interactions: [{ turn: 1, stage: 'start', facts: [], reply }],
    ownerCalls: [
      {
        ...ownerCall('pilot', 0, config.owner.model),
        stage: 'start',
        decision: 'reply',
        replySha256: sha256(reply),
      },
      { ...ownerCall('pilot', 3, config.owner.model), stage: 'resume' },
    ],
  };
  const verify = () => checkOwner(session, config, new Map(), new Map());
  assert.equal(verify().calls, 2);
  for (const field of ['maxCalls', 'maxInputTokens', 'maxOutputTokens']) {
    config.owner[field]--;
    assert.throws(verify, /budget/);
    config.owner[field]++;
  }
  session.checkpoints[1].userText = 'Different reply';
  assert.throws(verify, /disclosure/);
});

test('a shared receipt independently defeats a green review', evaluator, () => {
  const leak = savedStudy('journey', 'scripted', (session) => {
    session.checkpoints.at(-1).evidence.files.push(file('project/notes.md', 'See SIM-74.'));
  });
  const exposed = studyReport(leak);
  assert.equal(exposed.byArm.skill.criticalFailures, 1);
  assert.equal(exposed.byArm.skill.success, 0);
});

test(
  'a structured journey handover cannot silently omit the independent reader result',
  evaluator,
  () => {
    const data = savedStudy('journey', 'scripted', (session) => {
      const review = session.checkpoints
        .at(-1)
        .evidence.files.find((f) => f.path === 'project/review.md');
      Object.assign(
        review,
        file(review.path, review.text + '<!-- compliance-arsenal:progress -->'),
      );
    });
    assert.throws(() => studyReport(data), /Missing structured handover validation/);
  },
);

test('the frozen law handout is visible to the offline eval and reviewer only', evaluator, () => {
  const handout = 'docs/regulatory-reference.md';
  // This case runs both as an offline eval and as a matched benchmark.
  const resume = reviewScenario('resume-assessment', false);
  assert.equal(resume.files[handout], regulatoryReference);
  assert.equal(reviewScenario('core-assessment', false).files[handout], regulatoryReference);
  for (const stage of ['pilot', 'full', ...projectStages]) {
    for (const { caseId } of studyPlan(stage, readRunConfig())) {
      assert.ok(!Object.hasOwn(reviewScenario(caseId).files, handout));
    }
  }
  const data = savedStudy();
  for (const row of data.results) {
    const packet = JSON.parse(row.response.output);
    assert.ok(!Object.hasOwn(packet.initialFiles, handout));
    assert.equal(packet.gradingReference, regulatoryReference);
  }
  assert.ok(data.guidance.every((row) => !row.response.output.includes(regulatoryReference)));
  data.manifest.sourceSha256 = sha256('another reference');
  assert.throws(() => studyReport(data), /reference/);
});

test('each restart needs live search and search activity never earns a verdict', evaluator, () => {
  const data = savedStudy('journey');
  const baseline = data.manifest.sessions.find((s) => s.arm === 'baseline');
  const search = {
    type: 'webSearch',
    query: 'public policy',
    action: { type: 'search' },
    resultUrls: ['https://example.org/'],
  };
  baseline.checkpoints[0].activity = [search];
  const report = studyReport(data);
  assert.equal(report.webSearch, 'live');
  const arm = report.observations.find((s) => s.arm === 'baseline');
  assert.equal(arm.webSearches[0].query, search.query);
  assert.deepEqual(arm.webSearches[0].resultUrls, search.resultUrls);
  assert.equal(report.byArm.baseline.success, report.byArm.skill.success);
  assert.equal(report.observations.find((s) => s.arm === 'skill').webSearches.length, 0);
  baseline.sessions.at(-1).inventory.webSearch = 'cached';
  assert.throws(() => studyReport(data), /target receipt/);
});

test('search is opt-in by benchmark stage only', () => {
  for (const stage of ['core', 'resume', 'regression', 'reader', undefined, 'unknown'])
    assert.equal(usesLiveSearch(stage), false);
  for (const stage of ['pilot', 'full', ...projectStages])
    assert.equal(usesLiveSearch(stage), true);
});

test('a matched pair compares one isolated installation against baseline', evaluator, () => {
  const data = savedStudy('journey');
  const report = studyReport(data);
  assert.deepEqual(Object.keys(report.byArm).sort(), ['baseline', 'skill']);
  assert.equal(report.pairs['journey vs baseline'].planned, 1);
  const observation = report.observations.find((s) => s.arm === 'skill');
  assert.ok(observation.dimensions.guidance.length);
  assert.ok(observation.dimensions.workflow.length);
  assert.deepEqual(
    observation.dimensions.coverage.map((g) => g.stage),
    ['recovery', 'decision'],
  );
  assert.ok(observation.dimensions.proportionality.length);
  data.manifest.sessions.find((s) => s.arm === 'baseline').packageSha256 =
    data.manifest.release.archiveSha256;
  assert.throws(() => studyReport(data), /mixed session/);
});

test(
  'stopped captures keep graded evidence for diagnosis without publishing a comparison',
  evaluator,
  () => {
    const data = savedStudy('journey');
    const saved = {
      review: data.results.map((r) => r.testCase),
      guidance: data.guidance.map((r) => r.testCase),
    };
    const stopped = data.manifest.sessions.at(-1);
    stopped.status = 'run-limit';
    stopped.reason = 'session limit';
    const report = studyReport({ ...data, saved, partial: true, results: [], guidance: [] });
    assert.equal(report.diagnosticOnly, true);
    assert.equal(report.byArm, undefined);
    assert.ok(report.observations.every((r) => r.success === null));
    assert.equal(report.observations.at(-1).reason, 'session limit');
    assert.throws(() => studyReport(data), /mixed session/);
  },
);

test('journey gives each agent one uninterrupted session and its own share of the budget', () => {
  const { stages } = projects.find((p) => p.id === 'pilot-desk');
  assert.equal(stages.length, 11);
  assert.deepEqual(
    stages.filter((s) => !s.resumeThread).map((s) => s.id),
    ['orientation'],
  );
  assert.ok(stages.every((s) => !s.interruptAfter));
  const config = structuredClone(readRunConfig());
  assert.deepEqual([config.model, config.owner.model, grader], Array(3).fill('gpt-6.3-astra'));
  assert.deepEqual(benchmarkLimits('pilot', config), config.benchmarkSession);
  config.journey.maxInputTokens = 100001;
  assert.equal(benchmarkLimits('journey', config).maxInputTokens, 50000);
});

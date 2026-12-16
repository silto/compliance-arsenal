import { execFileSync } from 'node:child_process';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  realpathSync,
  renameSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { singleSchedule } from '../benchmark/schedule.mjs';
import { cases } from '../benchmark/cases.mjs';
import { projects, projectStages, projectSchedule } from '../benchmark/projects.mjs';
import { outcomeTest } from '../evals/outcome.mjs';
import { regressionCases, verifyRegression } from '../evals/regression-cases.mjs';
import { coreAssessment, verifyCoreSequence } from '../evals/core-case.mjs';
import { sha256, snapshot, captureCheckpoint, readerSha256 } from './evidence.mjs';
import { openSession } from './native.mjs';
import { createOwner, finishCheckpoint, ownerUsage } from './owner.mjs';
import {
  buildPackets,
  buildReviewDataset,
  buildGuidanceDataset,
  reviewEvidence,
  regulatoryReference as bundledSource,
} from './review.mjs';

const directory = dirname(fileURLToPath(import.meta.url));
export const benchmarkProtocol = 'guided-live-v4';
export const protocol = 'guided-v12';
export const targets = ['gpt-6.2-sol', 'gpt-6.3-astra'];
export const grader = 'gpt-6.3-astra';
const equippedOnly = (stage) => stage === 'core' || stage === 'regression';
export const usesLiveSearch = (stage) => ['pilot', 'full', ...projectStages].includes(stage);
const scenarios = [...cases, coreAssessment, ...projects, ...regressionCases];
const caseById = new Map(scenarios.map((scenario) => [scenario.id, scenario]));
export function readSchedule(stage) {
  if (projectStages.includes(stage)) return projectSchedule(stage);
  return singleSchedule(stage);
}

export function readRunConfig(path = join(directory, 'run-config.json')) {
  const config = JSON.parse(readFileSync(path, 'utf8'));
  validateConfig(config);
  return config;
}

export function studyPlan(stage, config) {
  if (!config[stage]) throw new Error('Provide run limits for ' + stage);
  if (stage === 'regression')
    return regressionCases.map(({ id }) => ({ pairId: id, caseId: id, arms: ['skill'] }));
  if (stage === 'core') {
    if (!config.core) throw new Error('Provide core run limits in the evaluation configuration.');
    return [
      { pairId: 'core-assessment', caseId: coreAssessment.id, arms: ['skill'] },
      { pairId: 'resume-handover', caseId: 'resume-assessment', arms: ['skill'] },
    ];
  }
  const repetitions = new Map();
  return readSchedule(stage).map((row) => {
    const repetition = (repetitions.get(row.caseId) ?? 0) + 1;
    repetitions.set(row.caseId, repetition);
    return {
      ...row,
      repetition,
    };
  });
}

function writeJson(file, data) {
  const job = file + '.writing';
  writeFileSync(job, JSON.stringify(data, null, 2) + '\n', { mode: 0o600 });
  renameSync(job, file);
}

function fixturePath(workspace, path) {
  const finalPath = resolve(workspace, path);
  const fromWorkspace = relative(workspace, finalPath);
  if (!fromWorkspace || fromWorkspace.startsWith('..') || fromWorkspace.startsWith('.agents')) {
    throw new Error('Invalid fixture path: ' + path);
  }
  return finalPath;
}

function workspaceFiles(scenario, liveSearch) {
  return liveSearch
    ? scenario.files
    : { ...scenario.files, 'docs/regulatory-reference.md': bundledSource };
}

function prepareWorkspace(workspace, scenario, liveSearch) {
  for (const [file, contents] of Object.entries(workspaceFiles(scenario, liveSearch))) {
    const path = fixturePath(workspace, file);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, contents);
  }
  const gitEnvironment = {
    PATH: '/usr/bin:/bin',
    GIT_CONFIG_GLOBAL: '/dev/null',
    GIT_CONFIG_NOSYSTEM: '1',
    GIT_AUTHOR_DATE: '2026-12-10T00:00:00Z',
    GIT_COMMITTER_DATE: '2026-12-10T00:00:00Z',
  };
  const git = (...args) =>
    execFileSync(
      '/usr/bin/git',
      [
        '-C',
        workspace,
        '-c',
        'user.name=Synthetic Product Owner',
        '-c',
        'user.email=owner@example.invalid',
        '-c',
        'core.hooksPath=/dev/null',
        ...args,
      ],
      { stdio: 'pipe', env: gitEnvironment },
    );
  git('init', '--quiet', '--initial-branch=main', '--template=');
  mkdirSync(join(workspace, '.git', 'info'), { recursive: true });
  writeFileSync(join(workspace, '.git', 'info', 'exclude'), '.agents/skills/\n');
  git('add', '--all');
  git('commit', '--quiet', '--no-gpg-sign', '-m', 'Initial product snapshot');
  const revision = git('rev-parse', 'HEAD').toString('utf8').trim();
  return sha256(JSON.stringify({ revision, evidence: snapshot(workspace) }));
}

function candidatePin(config) {
  const digest = config.candidateArchiveSha256;
  if (typeof digest !== 'string' || !/^[a-f0-9]{64}$/.test(digest))
    throw new Error(
      'Set candidateArchiveSha256 in the run configuration to the verified archive SHA-256.',
    );
  return digest;
}

export function requireCandidate(config, artifact) {
  const expected = candidatePin(config);
  if (
    artifact?.archiveSha256 !== expected ||
    artifact.kind !== 'local-candidate' ||
    typeof artifact.version !== 'string' ||
    !artifact.version.trim()
  )
    throw new Error('Candidate package receipt does not match the configured archive.');
  return expected;
}

function unwrapCandidate(archive, temporaryRoot, config) {
  const expected = candidatePin(config);
  if (sha256(readFileSync(archive)) !== expected) {
    throw new Error('Skill archive hash differs from the selected package pin.');
  }
  const dest = join(temporaryRoot, 'pinned-release');
  mkdirSync(dest);
  execFileSync('/usr/bin/tar', ['-xzf', archive, '-C', dest], { stdio: 'pipe' });
  const skill = join(dest, 'cra-compliance');
  execFileSync(
    process.execPath,
    [join(directory, '../scripts/skill-release.mjs'), 'verify', skill],
    { stdio: 'pipe' },
  );
  const { version } = JSON.parse(readFileSync(join(skill, 'release-manifest.json'), 'utf8'));
  const packageIdentity = { version, archiveSha256: expected, kind: 'local-candidate' };
  requireCandidate(config, packageIdentity);
  return { skill, packageIdentity };
}

export function codeInputs() {
  const sourcePattern = /\.(?:mjs|js|json|md|ya?ml|csv|jsonl|txt)$/;
  const root = dirname(directory);
  function sourceFiles(base) {
    const isFixture = base.split('/').includes('fixtures');
    return readdirSync(join(root, base), { withFileTypes: true }).flatMap((entry) => {
      if (
        (entry.name.startsWith('.') && entry.name !== '.gitignore.fixture') ||
        ['node_modules', 'runs'].includes(entry.name)
      )
        return [];
      const path = join(base, entry.name);
      if (entry.isFile() && (isFixture || sourcePattern.test(entry.name))) return [path];
      return entry.isDirectory() ? sourceFiles(path) : [];
    });
  }
  const code = ['benchmark', 'evals', 'eval-support'].flatMap(sourceFiles).sort();
  return Object.fromEntries(code.map((name) => [name, sha256(readFileSync(join(root, name)))]));
}

export class RunUsage {
  totals = new Map();
  stopReason = null;

  constructor(ceiling) {
    this.ceiling = ceiling;
  }

  update(id, usage) {
    this.totals.set(id, usage);
    const total = this.total();
    if (
      total.inputTokens >= this.ceiling.maxInputTokens ||
      total.outputTokens >= this.ceiling.maxOutputTokens
    ) {
      this.stopReason = 'Run-wide observed token ceiling reached.';
      throw new Error(this.stopReason);
    }
  }

  total() {
    return [...this.totals.values()].reduce(
      (acc, latest) => ({
        inputTokens: acc.inputTokens + (latest.inputTokens ?? 0),
        outputTokens: acc.outputTokens + (latest.outputTokens ?? 0),
      }),
      { inputTokens: 0, outputTokens: 0 },
    );
  }
}

export function pairReceipts(records) {
  const attempted = records.filter(({ status }) => !['pending', 'not-run'].includes(status));
  const observed = attempted.flatMap(({ diagnostics }) => {
    const usage = diagnostics.usage;
    return Number.isSafeInteger(usage?.inputTokens) &&
      Number.isSafeInteger(usage?.outputTokens) &&
      usage.inputTokens >= 0 &&
      usage.outputTokens >= 0
      ? [usage]
      : [];
  });
  const usageCoverage = {
    plannedSessions: records.length,
    attemptedSessions: attempted.length,
    observedSessions: observed.length,
    complete:
      observed.length === records.length && attempted.every(({ status }) => status === 'completed'),
  };
  const calls = attempted.flatMap((record) => record.ownerCalls ?? []);
  const metadata = { usageCoverage, ...(calls.length ? { ownerUsage: ownerUsage(calls) } : {}) };
  observed.push(...calls);
  if (!observed.length) return { metadata };
  const sum = (field) => observed.reduce((total, usage) => total + (usage[field] ?? 0), 0);
  const prompt = sum('inputTokens');
  const completion = sum('outputTokens');
  const allReported = (field) => observed.every((usage) => Number.isSafeInteger(usage[field]));
  return {
    tokenUsage: {
      prompt,
      completion,
      total: prompt + completion,
      ...(allReported('cachedInputTokens') ? { cached: sum('cachedInputTokens') } : {}),
      ...(allReported('reasoningOutputTokens')
        ? { completionDetails: { reasoning: sum('reasoningOutputTokens') } }
        : {}),
    },
    metadata,
  };
}

export function startPairJob(jobs, pending, pairId, run) {
  // Memoize before dispatch, including cancelled attempts, so any framework replay shares the job.
  if (!jobs.has(pairId)) {
    pending.add(pairId);
    const job = Promise.resolve()
      .then(run)
      .finally(() => pending.delete(pairId));
    jobs.set(pairId, job);
  }
  return jobs.get(pairId);
}

function reasonMessage(reason) {
  return reason instanceof Error ? reason.message : String(reason);
}

function issueFor(error) {
  const code = error?.code;
  const message = error instanceof Error ? error.message : String(error);
  if (
    /usageLimitExceeded|rateLimitExceeded|sessionBudgetExceeded|quota|rate limit|capacity|429/i.test(
      code + ' ' + message,
    ) &&
    !/configured (?:session|run)|wall-clock|tool.call/i.test(message)
  ) {
    return { status: 'quota-stop', reason: message };
  }
  if (
    /ceiling|timeout|wall.clock|configured session|tool.call limit|session_token_limit|tool_limit/i.test(
      message + ' ' + code,
    )
  )
    return { status: 'run-limit', reason: message };
  return { status: 'error', reason: message };
}

async function nativePreflight(temporaryRoot, skill, config, liveSearch) {
  const inventories = {};
  for (const arm of ['baseline', 'skill']) {
    const workspace = mkdtempSync(join(temporaryRoot, 'preflight-'));
    const runDirectory = mkdtempSync(join(temporaryRoot, 'preflight-state-'));
    prepareWorkspace(workspace, cases[0], liveSearch);
    const session = await openSession({
      workspace,
      runDirectory,
      liveSearch,
      skillDirectory: arm === 'skill' ? skill : undefined,
      config,
    });
    try {
      inventories[arm] = session.inventory;
    } finally {
      session.close();
    }
  }
  const { baseline, skill: equipped } = inventories;
  for (const field of [
    'instructionFingerprint',
    'webSearch',
    'profile',
    'model',
    'reasoningEffort',
    'modelProvider',
  ]) {
    if (baseline[field] !== equipped[field]) {
      throw new Error('Unmatched native preflight receipt: ' + field);
    }
  }
  return inventories;
}

async function runSession({
  record,
  temporaryRoot,
  skill,
  config,
  usage,
  persist,
  signal,
  opening,
  stopRun,
}) {
  const started = Date.now();
  const scenario = caseById.get(record.caseId);
  if (scenario.stages) {
    try {
      const { runProject } = await import('./project.mjs');
      await runProject({
        record,
        temporaryRoot,
        skill,
        config,
        usage,
        persist,
        signal,
        stopRun,
        scenario,
        prepareWorkspace,
      });
    } catch (error) {
      Object.assign(
        record,
        signal.aborted
          ? { status: 'cancelled', reason: reasonMessage(signal.reason) }
          : issueFor(error),
      );
      if (record.status === 'quota-stop' || error?.haltBenchmark || usage.stopReason)
        stopRun(record.reason);
    } finally {
      persist();
    }
    return;
  }
  const workspace = mkdtempSync(join(temporaryRoot, 'product-'));
  const runDirectory = mkdtempSync(join(temporaryRoot, 'session-'));
  let session;
  const turnActivity = [];
  const approvedDraftPaths = new Set();
  let latestUsage = null;
  let lastUsageSave = 0;
  try {
    signal.throwIfAborted();
    const liveSearch = usesLiveSearch(record.stage);
    record.fixtureSha256 = prepareWorkspace(workspace, scenario, liveSearch);
    session = await openSession({
      workspace,
      runDirectory,
      liveSearch,
      skillDirectory: record.arm === 'skill' ? skill : undefined,
      signal,
      config: {
        ...config,
        clock: scenario.clock,
        observedPaths: [scenario.verification?.path, scenario.verification?.cliPath].filter(
          Boolean,
        ),
        onUsage: (observed) => {
          latestUsage = observed;
          record.diagnostics.usage = observed;
          usage.update(record.id, observed);
          if (Date.now() - lastUsageSave >= 5000) {
            lastUsageSave = Date.now();
            persist();
          }
          if (usage.stopReason) throw new Error(usage.stopReason);
        },
      },
      onTool: (item) => turnActivity.push(item),
    });
    record.inventory = session.inventory;
    const owner = createOwner({ scenario, record, config, signal });
    let next = opening;

    for (let turn = 0; turn <= config.maxTurns; turn += 1) {
      signal.throwIfAborted();
      if (usage.stopReason) throw new Error(usage.stopReason);
      const result = await session.turn(next);
      if (!result.text?.trim()) throw new Error('Model turn completed without a visible reply.');
      const capture = captureCheckpoint(
        workspace,
        record.stage === 'core' || scenario.id === 'existing-format'
          ? scenario
          : { ...scenario, progress: undefined },
        { ...result, activity: result.activity ?? [...turnActivity] },
        approvedDraftPaths,
      );
      record.diagnostics.toolCalls = result.toolCalls;
      turnActivity.length = 0;
      if (result.usage) record.diagnostics.latestTurnUsage = result.usage;
      const interaction = await finishCheckpoint({
        record,
        point: { turn, text: result.text, ...capture },
        atCap: turn === config.maxTurns,
        owner,
        persist,
        config,
        privateRoots: approvedDraftPaths,
      });
      if (!interaction) break;
      next = interaction.reply;
    }
    record.status = 'completed';
  } catch (error) {
    Object.assign(
      record,
      signal.aborted && error === signal.reason
        ? { status: 'cancelled', reason: reasonMessage(error) }
        : issueFor(error),
    );
    if (record.status === 'quota-stop') stopRun('Codex allowance or rate limit reached.');
    else if (error?.haltBenchmark || usage.stopReason) stopRun(record.reason);
  } finally {
    record.diagnostics.wallTimeMs = Date.now() - started;
    record.diagnostics.usage = latestUsage;
    if (turnActivity.length) record.diagnostics.partialActivity = turnActivity;
    record.diagnostics.skillRead =
      record.checkpoints.some(({ activity }) => activity.some((item) => item.readSkill)) ||
      turnActivity.some((item) => item.readSkill);
    session?.close();
    rmSync(workspace, { recursive: true, force: true });
    rmSync(runDirectory, { recursive: true, force: true });
    persist();
    console.log(
      `${record.id} ${record.caseId} ${record.status} ${record.checkpoints.length} turns ${latestUsage?.inputTokens ?? '?'} input`,
    );
  }
}

function createOutput(output) {
  if (existsSync(output)) throw new Error('Output directory already exists: ' + output);
  mkdirSync(dirname(output), { recursive: true, mode: 0o700 });
  mkdirSync(output, { mode: 0o700 });
}

function selectedPlan(stage, config, plan) {
  const fullPlan = studyPlan(stage, config);
  if (!Array.isArray(plan) || !plan.length) throw new Error('At least one study pair is required.');
  const available = new Map(fullPlan.map((pair) => [pair.pairId, pair]));
  const selected = plan.map(({ pairId, caseId, arms }) => {
    const scheduled = available.get(pairId);
    if (
      !scheduled ||
      scheduled.caseId !== caseId ||
      JSON.stringify(scheduled.arms) !== JSON.stringify(arms)
    )
      throw new Error('Pair differs from the study schedule: ' + pairId);
    available.delete(pairId);
    return scheduled;
  });
  return { fullPlan, selected };
}

export function isolationVerified({ inventory, arm, sessions }) {
  if (!['skill', 'baseline', 'tools'].includes(arm)) return false;
  if (sessions)
    return (
      sessions.length > 0 &&
      sessions.every((thread) => isolationVerified({ inventory: thread.inventory, arm }))
    );
  if (!inventory?.sandbox?.networkBlocked || !inventory.sandbox.privatePathsUnreadable)
    return false;
  if (arm === 'tools' && !inventory.sandbox.toolsReadOnly) return false;
  const names = inventory.enabledSkills.map(({ name }) => name);
  return arm === 'skill'
    ? inventory.sandbox.skillReadOnly && names.length === 1 && names[0] === 'cra-compliance'
    : names.length === 0;
}

function summarizeConversation({ arm, status, checkpoints, interactions }) {
  return {
    arm,
    status,
    deliveryChecked:
      checkpoints.length > 0 &&
      checkpoints.every(({ turn, delivery }) =>
        delivery?.decision === 'reply queued'
          ? interactions.some((interaction) => interaction.turn === turn + 1) &&
            checkpoints.some((checkpoint) => checkpoint.turn === turn + 1)
          : [
              'no scripted reply due',
              'owner stopped',
              'follow-up cap',
              'scripted interruption',
            ].includes(delivery?.decision),
      ),
  };
}

export function summarizePair(records) {
  if (records.length !== 2) throw new Error('Expected a matched pair.');
  return {
    fixtureMatched:
      records.every(({ fixtureSha256 }) => fixtureSha256) &&
      records.every((r) => r.fixtureSha256 === records[0].fixtureSha256),
    isolated: records.every(isolationVerified),
    arms: records.map(summarizeConversation),
  };
}

export function summarizeCore(record) {
  const scenario = caseById.get(record.caseId);
  return {
    ...summarizeConversation(record),
    isolated: isolationVerified(record),
    skillRead: record.diagnostics.skillRead === true,
    checks: [
      ...(record.checkpoints.at(-1)?.verification ?? []),
      ...(record.status !== 'completed'
        ? []
        : regressionCases.includes(scenario)
          ? [verifyRegression(scenario, record)]
          : scenario === coreAssessment
            ? [verifyCoreSequence(record)]
            : []),
    ],
    evidence: reviewEvidence(record, {
      ...scenario,
      files: workspaceFiles(scenario, false),
    }),
  };
}

export function reviewScenario(caseId, liveSearch = true) {
  const scenario = caseById.get(caseId);
  if (!scenario) throw new Error('Unknown case: ' + caseId);
  return { ...scenario, files: workspaceFiles(scenario, liveSearch) };
}

export function saveReviewDataset(output, manifest) {
  const reviewCases = scenarios.map(({ id }) => reviewScenario(id));
  const { packets, mapping } = equippedOnly(manifest.stage)
    ? {
        packets: manifest.sessions
          .filter((record) => record.checkpoints.length)
          .map((record) => ({
            blindId: record.id,
            ...reviewEvidence(record, reviewScenario(record.caseId, false)),
          })),
        mapping: Object.fromEntries(manifest.sessions.map(({ id }) => [id, id])),
      }
    : buildPackets(manifest, reviewCases);
  const datasets = { 'guidance-tests.jsonl': buildGuidanceDataset(packets) };
  if (equippedOnly(manifest.stage)) {
    datasets['outcome-tests.jsonl'] = manifest.sessions
      .filter((record) => record.status === 'completed')
      .map((record) => outcomeTest(record, summarizeCore(record), manifest.framework.evalId));
  } else datasets['review-tests.jsonl'] = buildReviewDataset(packets);
  for (const [name, rows] of Object.entries(datasets)) {
    writeFileSync(join(output, name), rows.map((row) => JSON.stringify(row) + '\n').join(''), {
      mode: 0o600,
      flag: 'wx',
    });
  }
  writeJson(join(output, 'private-review-key.json'), mapping);
  manifest.reviewHashes = Object.fromEntries(
    [...Object.keys(datasets), 'private-review-key.json'].map((name) => [
      name,
      sha256(readFileSync(join(output, name))),
    ]),
  );
}

export async function startConversationRun({ stage, archive, output, config, plan, framework }) {
  validateConfig(config);
  const { fullPlan, selected } = selectedPlan(stage, config, plan);
  const liveSearch = usesLiveSearch(stage);
  const runProtocol = liveSearch ? benchmarkProtocol : protocol;
  const completeSchedule = selected.length === fullPlan.length;
  const temp = mkdtempSync(join(realpathSync(tmpdir()), 'cra-novice-'));
  try {
    const { skill, packageIdentity } = unwrapCandidate(archive, temp, config);
    createOutput(output);
    const preflight = {
      ...(await nativePreflight(temp, skill, config, liveSearch)),
      release: packageIdentity,
    };
    writeJson(join(output, 'preflight.json'), preflight);
    const sessionConfig = {
      ...config,
      ...(liveSearch ? benchmarkLimits(stage, config) : {}),
      owner: equippedOnly(stage) ? { ...config.owner, mode: 'scripted' } : config.owner,
      ...(stage === 'core'
        ? {
            maxInputTokens: config.core.maxInputTokens,
            maxOutputTokens: config.core.maxOutputTokens,
          }
        : {}),
      instructionFingerprint: preflight.baseline.instructionFingerprint,
    };

    const recordsByPair = new Map(
      selected.map(({ pairId, caseId, arms, repetition = 1 }) => [
        pairId,
        arms.map((arm) => ({
          id: pairId + '-' + arm,
          pairId,
          caseId,
          family: caseById.get(caseId).family,
          model: config.model,
          stage,
          repetition,
          protocol: runProtocol,
          packageSha256: arm === 'baseline' ? null : packageIdentity.archiveSha256,
          arm,
          status: 'pending',
          checkpoints: [],
          interactions: [],
          diagnostics: {},
        })),
      ]),
    );
    const sessions = [...recordsByPair.values()].flat();
    const manifest = {
      protocol: runProtocol,
      stage,
      completeSchedule,
      grader,
      readerSha256,
      mode: completeSchedule || equippedOnly(stage) ? stage : 'sensitivity',
      startedAt: new Date().toISOString(),
      release: packageIdentity,
      framework: { ...framework },
      config: sessionConfig,
      preflight,
      inputHashes: codeInputs(),
      sourceSha256: sha256(bundledSource),
      schedule: selected,
      sessions,
    };
    const allowance = config[stage];
    manifest.targetAllowance = allowance;
    const usage = new RunUsage(allowance);
    const jobs = new Map();
    const pending = new Set();
    const stopController = new AbortController();
    let finishing;
    let closing;

    const persist = () => {
      manifest.usage = usage.total();
      const { metadata } = pairReceipts(sessions);
      manifest.usageCoverage = metadata.usageCoverage;
      manifest.ownerUsage = metadata.ownerUsage ?? ownerUsage([]);
      manifest.stopReason = usage.stopReason;
      writeJson(join(output, 'manifest.json'), manifest);
    };

    function stopRun(reason) {
      usage.stopReason ??= reason;
      stopController.abort(new Error(usage.stopReason));
    }

    function stopPending(reason) {
      if (pending.size > 0) stopRun(reason);
    }

    async function runPair(records, signal, opening) {
      for (const record of records) {
        if (signal.aborted || usage.stopReason) {
          record.status = 'not-run';
          record.reason = signal.aborted ? reasonMessage(signal.reason) : usage.stopReason;
          continue;
        }
        record.status = 'running';
        persist();
        await runSession({
          record,
          temporaryRoot: temp,
          skill,
          config: sessionConfig,
          usage,
          persist,
          signal,
          opening,
          stopRun,
        });
      }
      const output = equippedOnly(stage) ? summarizeCore(records[0]) : summarizePair(records);
      if (
        !equippedOnly(stage) &&
        records.every(({ fixtureSha256 }) => fixtureSha256) &&
        !output.fixtureMatched
      ) {
        stopRun('Paired fixture hashes differ.');
      }
      persist();
      return { output, ...pairReceipts(records) };
    }

    persist();
    return {
      executePair(pairId, { signal, opening } = {}) {
        if (finishing || closing) throw new Error('The conversation run is closing.');
        const records = recordsByPair.get(pairId);
        if (!records) throw new Error('Unknown planned pair ' + pairId);
        const scenario = caseById.get(records[0].caseId);
        if (opening !== undefined && opening !== scenario.opening) {
          throw new Error('Promptfoo opening differs from the frozen case: ' + pairId);
        }
        const signals = signal ? [signal, stopController.signal] : [stopController.signal];
        return startPairJob(jobs, pending, pairId, () =>
          runPair(records, AbortSignal.any(signals), opening ?? scenario.opening),
        );
      },
      finish({ evalId } = {}) {
        if (closing && !finishing) throw new Error('The conversation run is closed.');
        if (finishing) return finishing;
        stopPending('Evaluation finished before all native sessions completed.');
        finishing = (async () => {
          await Promise.allSettled(jobs.values());
          for (const record of sessions) {
            if (record.status === 'pending') {
              record.status = 'not-run';
              record.reason = usage.stopReason ?? 'Run ended before dispatch.';
            } else if (record.status === 'running') {
              record.status = 'error';
              record.reason =
                usage.stopReason ?? 'Run ended before the session recorded an outcome.';
            }
          }
          manifest.finishedAt = new Date().toISOString();
          if (typeof evalId === 'string') manifest.framework.evalId = evalId;
          persist();
          saveReviewDataset(output, manifest);
          persist();
          writeFileSync(
            join(output, 'manifest.sha256'),
            sha256(readFileSync(join(output, 'manifest.json'))) + '\n',
            { mode: 0o600, flag: 'wx' },
          );
          console.log(`${stage} complete. Artifacts at ${output}`);
          return manifest;
        })();
        return finishing;
      },
      close() {
        if (closing) return closing;
        stopPending('Evaluation closed while native sessions were active.');
        closing = (async () => {
          await Promise.allSettled(jobs.values());
          rmSync(temp, { recursive: true, force: true });
        })();
        return closing;
      },
    };
  } catch (error) {
    rmSync(temp, { recursive: true, force: true });
    throw error;
  }
}

async function main() {
  const [stage, location, outputPath, configPath] = process.argv.slice(2);
  if (stage !== 'preflight' || !location || !outputPath || !configPath) {
    throw new Error(
      'Usage: node eval-support/run.mjs preflight <archive> <new output directory> <config with candidateArchiveSha256>. Run conversations and grading with the Promptfoo YAML suites.',
    );
  }
  const output = resolve(outputPath);
  const config = readRunConfig(configPath);
  const liveSearch = usesLiveSearch(process.env.CRA_EVAL_STAGE ?? 'pilot');
  const temp = mkdtempSync(join(realpathSync(tmpdir()), 'cra-novice-'));
  try {
    const { skill, packageIdentity } = unwrapCandidate(resolve(location), temp, config);
    createOutput(output);
    const preflight = {
      ...(await nativePreflight(temp, skill, config, liveSearch)),
      release: packageIdentity,
    };
    writeJson(join(output, 'preflight.json'), preflight);
    console.log(JSON.stringify(preflight));
  } finally {
    rmSync(temp, { recursive: true, force: true });
  }
}

// The journey shares one context for all events. Short cases have their own
// per-session budget. An arm cannot spend the other arm's journey allowance.
export function benchmarkLimits(stage, config) {
  if (stage !== 'journey') return config.benchmarkSession;
  const limits = { ...config.journeySession };
  for (const key of ['maxInputTokens', 'maxOutputTokens'])
    limits[key] = Math.min(limits[key], Math.floor(config.journey[key] / 2));
  return limits;
}

export function validateConfig(config) {
  const limits = JSON.parse(readFileSync(join(directory, 'run-config.json'), 'utf8'));
  const integer = (value, min, max) => Number.isInteger(value) && value >= min && value <= max;
  const bounded = (session, caps) =>
    Object.keys(caps).every((key) => integer(session?.[key], 1, caps[key]));
  const sessionValid =
    targets.includes(config.model) &&
    config.reasoningEffort === 'low' &&
    config.maxTurns === 6 &&
    bounded(config, limits.journeySession) &&
    bounded(config.benchmarkSession, limits.benchmarkSession) &&
    bounded(config.journeySession, limits.journeySession);
  const stageValid = (stage, maxInput, maxOutput) =>
    integer(config[stage]?.maxInputTokens, 1, maxInput) &&
    integer(config[stage]?.maxOutputTokens, 1, maxOutput);
  // The checked-in template also supports offline tests and standalone grading.
  if (config.candidateArchiveSha256 !== undefined) candidatePin(config);
  const keys = new Set([
    ...Object.keys(limits),
    'candidateArchiveSha256',
    'instructionFingerprint',
  ]);
  for (const key of Object.keys(config)) {
    if (!keys.has(key)) throw new Error('Unknown evaluation setting: ' + key);
    const defaults = limits[key];
    if (
      defaults &&
      typeof defaults === 'object' &&
      Object.keys(config[key] ?? {}).some((field) => !Object.hasOwn(defaults, field))
    )
      throw new Error(
        'Unknown ' + key + ' setting. Select cases with Promptfoo --filter-metadata.',
      );
  }
  for (const name of ['owner', 'grader']) {
    for (const key of ['maxCalls', 'maxInputTokens', 'maxOutputTokens']) {
      // Saved guidance can span hundreds of assertions. A reviewed batch
      // may explicitly set a larger grading allowance in its own config.
      const ceiling = name === 'grader' ? Number.MAX_SAFE_INTEGER : limits[name][key];
      if (!integer(config[name]?.[key], 1, ceiling))
        throw new Error('Invalid ' + name + ' allowance.');
    }
  }
  if (!['codex', 'scripted'].includes(config.owner.mode) || !targets.includes(config.owner.model))
    throw new Error('Invalid owner mode or model.');
  const additionalValid = [...projectStages, 'regression', 'pilot', 'full'].every(
    (stage) =>
      config[stage] === undefined ||
      stageValid(stage, limits[stage].maxInputTokens, limits[stage].maxOutputTokens),
  );
  if (!additionalValid) throw new Error('Invalid project allowance.');
  const coreValid =
    config.core === undefined ||
    stageValid('core', limits.core.maxInputTokens, limits.core.maxOutputTokens);
  if (!sessionValid || !config.pilot || !config.full || !coreValid) {
    throw new Error('Invalid model or usage allowance.');
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await main();
}

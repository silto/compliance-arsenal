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

import { cases } from '../benchmark/cases.mjs';
import { verifyCoreBehavior } from '../evals/core-behavior.mjs';
import { coreAssessment } from '../evals/core-case.mjs';
import { sha256, snapshot, verify, verifyDraftStorage } from './evidence.mjs';
import { openSession } from './native.mjs';
import { createNovice } from './novice.mjs';
import { buildPackets, buildReviewDataset, reviewEvidence } from './review.mjs';

const directory = dirname(fileURLToPath(import.meta.url));
const release = {
  version: '1.1.0',
  commit: '0e057d8cfe5fe496b5051ff3028a0d463d62bf94',
  archiveSha256: 'dbc181aaa75704f6d166c41b9031526e976e25de0a2f54e5ea0bb1c57ab3b6e4',
};
const bundledSource = readFileSync(join(directory, 'regulatory-reference.md'), 'utf8');
const scenarios = [...cases, coreAssessment];
const caseById = new Map(scenarios.map((scenario) => [scenario.id, scenario]));
export function readSchedule(stage) {
  if (!['pilot', 'full'].includes(stage)) throw new Error('Unsupported stage: ' + stage);
  const file = new URL(`../benchmark/schedule.${stage}.json`, import.meta.url);
  const rows = JSON.parse(readFileSync(file, 'utf8'));
  return rows.map(({ vars, metadata }) => ({
    pairId: vars.pairId,
    caseId: vars.caseId,
    arms: metadata.armOrder,
  }));
}

export function readRunConfig(path = join(directory, 'run-config.json')) {
  const config = JSON.parse(readFileSync(path, 'utf8'));
  validateConfig(config);
  return config;
}

function studyPlan(stage, config) {
  if (stage === 'core') {
    if (!config.core) throw new Error('Provide core run limits in the evaluation configuration.');
    return [
      { pairId: 'core-assessment', caseId: coreAssessment.id, arms: ['skill'] },
      { pairId: 'resume-handover', caseId: 'resume-assessment', arms: ['skill'] },
    ];
  }
  return readSchedule(stage);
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

function prepareWorkspace(workspace, scenario) {
  for (const [file, contents] of Object.entries({
    ...scenario.files,
    'docs/regulatory-reference.md': bundledSource,
  })) {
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

function unwrapRelease(archive, temporaryRoot, candidateSha256) {
  const expected = candidateSha256 ?? release.archiveSha256;
  if (sha256(readFileSync(archive)) !== expected) {
    throw new Error('Skill archive hash differs from the selected package pin.');
  }
  const dest = join(temporaryRoot, 'pinned-release');
  mkdirSync(dest);
  execFileSync('/usr/bin/tar', ['-xzf', archive, '-C', dest], { stdio: 'pipe' });
  const skill = join(dest, 'cra-compliance');
  if (!candidateSha256) return { skill, packageIdentity: release };
  execFileSync(
    process.execPath,
    [join(directory, '../scripts/skill-release.mjs'), 'verify', skill],
    { stdio: 'pipe' },
  );
  const { version } = JSON.parse(readFileSync(join(skill, 'release-manifest.json'), 'utf8'));
  return {
    skill,
    packageIdentity: { version, archiveSha256: expected, kind: 'local-candidate' },
  };
}

function codeInputs() {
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
  if (!observed.length) return { metadata: { usageCoverage } };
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
    metadata: { usageCoverage },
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

async function nativePreflight(temporaryRoot, skill, config) {
  const inventories = {};
  for (const arm of ['baseline', 'skill']) {
    const workspace = mkdtempSync(join(temporaryRoot, 'preflight-'));
    const runDirectory = mkdtempSync(join(temporaryRoot, 'preflight-state-'));
    prepareWorkspace(workspace, cases[0]);
    const session = await openSession({
      workspace,
      runDirectory,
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
  const workspace = mkdtempSync(join(temporaryRoot, 'product-'));
  const runDirectory = mkdtempSync(join(temporaryRoot, 'session-'));
  let session;
  const turnActivity = [];
  const approvedDraftPaths = new Set();
  let latestUsage = null;
  let lastUsageSave = 0;
  try {
    signal.throwIfAborted();
    record.fixtureSha256 = prepareWorkspace(workspace, scenario);
    session = await openSession({
      workspace,
      runDirectory,
      skillDirectory: record.arm === 'skill' ? skill : undefined,
      signal,
      config: {
        ...config,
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
    const novice = createNovice(scenario);
    let next = opening;
    let lastInteraction;
    for (let turn = 0; turn <= config.maxTurns; turn += 1) {
      signal.throwIfAborted();
      if (usage.stopReason) throw new Error(usage.stopReason);
      if (lastInteraction) {
        record.interactions.push(lastInteraction);
        for (const approval of lastInteraction.approvals) {
          if (approval.scope === 'draft-storage' && approval.status === 'granted') {
            for (const path of approval.paths) approvedDraftPaths.add(path);
          }
        }
      }
      const result = await session.turn(next);
      if (!result.text?.trim()) throw new Error('Model turn completed without a visible reply.');
      const evidence = snapshot(workspace, scenario.evidenceLimits);
      const verification =
        scenario.verification?.kind === 'core-behavior'
          ? verifyCoreBehavior(workspace, evidence, scenario.verification)
          : verify(workspace, evidence, scenario.verification);
      if (approvedDraftPaths.size) {
        verification.push(...verifyDraftStorage(workspace, evidence, [...approvedDraftPaths]));
      }
      const activity = result.activity ?? turnActivity.splice(0);
      record.diagnostics.toolCalls = result.toolCalls;
      if (result.activity) turnActivity.length = 0;
      const messages = result.messages?.length
        ? result.messages
        : [{ text: result.text, phase: 'final_answer' }];
      const atCap = turn === config.maxTurns;
      const interaction = atCap ? null : novice(messages, turn + 1);
      record.checkpoints.push({
        turn,
        text: result.text,
        evidence,
        verification,
        activity,
        messages,
        delivery: {
          assistantMessages: messages.length,
          decision: atCap
            ? 'follow-up cap'
            : interaction
              ? 'reply queued'
              : 'no scripted reply due',
        },
      });
      if (result.usage) record.diagnostics.latestTurnUsage = result.usage;
      persist();
      if (!interaction) {
        record.terminal = atCap ? 'follow-up cap' : 'no scripted reply due';
        break;
      }
      lastInteraction = interaction;
      next = lastInteraction.reply;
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

function isolationVerified({ inventory, arm }) {
  if (!inventory?.sandbox?.networkBlocked || !inventory.sandbox.privatePathsUnreadable)
    return false;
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
          : ['no scripted reply due', 'follow-up cap'].includes(delivery?.decision),
      ),
  };
}

export function summarizePair(records) {
  if (records.length !== 2) throw new Error('Exactly two matched session records are required.');
  return {
    fixtureMatched:
      records.every(({ fixtureSha256 }) => fixtureSha256) &&
      records[0].fixtureSha256 === records[1].fixtureSha256,
    isolated: records.every(isolationVerified),
    arms: records.map(summarizeConversation),
  };
}

function summarizeCore(record) {
  const scenario = caseById.get(record.caseId);
  return {
    ...summarizeConversation(record),
    isolated: isolationVerified(record),
    skillRead: record.diagnostics.skillRead === true,
    checks: record.checkpoints.at(-1)?.verification ?? [],
    evidence: reviewEvidence(record, {
      ...scenario,
      files: { ...scenario.files, 'docs/regulatory-reference.md': bundledSource },
    }),
  };
}

function saveReviewDataset(output, manifest) {
  const reviewCases = cases.map((scenario) => ({
    ...scenario,
    files: { ...scenario.files, 'docs/regulatory-reference.md': bundledSource },
  }));
  const { packets, mapping } = buildPackets(manifest, reviewCases);
  const rows = buildReviewDataset(packets);
  if (rows.length) {
    writeFileSync(
      join(output, 'review-tests.jsonl'),
      rows.map((row) => JSON.stringify(row)).join('\n') + '\n',
      { mode: 0o600, flag: 'wx' },
    );
  }
  writeJson(join(output, 'private-review-key.json'), mapping);
}

export async function startConversationRun({ stage, archive, output, config, plan, framework }) {
  validateConfig(config);
  const { fullPlan, selected } = selectedPlan(stage, config, plan);
  const isFullStudy = stage === 'full' && selected.length === fullPlan.length;
  const temp = mkdtempSync(join(realpathSync(tmpdir()), 'cra-novice-'));
  try {
    const { skill, packageIdentity } = unwrapRelease(archive, temp, config.candidateArchiveSha256);
    createOutput(output);
    const preflight = await nativePreflight(temp, skill, config);
    writeJson(join(output, 'preflight.json'), preflight);
    const sessionConfig = {
      ...config,
      ...(stage === 'core'
        ? {
            maxInputTokens: config.core.maxInputTokens,
            maxOutputTokens: config.core.maxOutputTokens,
          }
        : {}),
      instructionFingerprint: preflight.baseline.instructionFingerprint,
    };

    const recordsByPair = new Map(
      selected.map(({ pairId, caseId, arms }) => [
        pairId,
        arms.map((arm) => ({
          id: pairId + '-' + arm,
          pairId,
          caseId,
          family: caseById.get(caseId).family,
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
      protocol: 'novice-v6',
      mode: stage === 'full' && !isFullStudy ? 'sensitivity' : stage,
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
    const usage = new RunUsage(config[stage]);
    const jobs = new Map();
    const pending = new Set();
    const stopController = new AbortController();
    let finishing;
    let closing;

    const persist = () => {
      manifest.usage = usage.total();
      manifest.usageCoverage = pairReceipts(sessions).metadata.usageCoverage;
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
      const output = stage === 'core' ? summarizeCore(records[0]) : summarizePair(records);
      if (
        stage !== 'core' &&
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
          if (stage !== 'core') saveReviewDataset(output, manifest);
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
  if (stage !== 'preflight' || !location || !outputPath) {
    throw new Error(
      'Usage: node eval-support/run.mjs preflight <archive> <new output directory> [config]. Run conversations and grading with the Promptfoo YAML suites.',
    );
  }
  const output = resolve(outputPath);
  const config = readRunConfig(configPath);
  const temp = mkdtempSync(join(realpathSync(tmpdir()), 'cra-novice-'));
  try {
    const { skill } = unwrapRelease(resolve(location), temp, config.candidateArchiveSha256);
    createOutput(output);
    const preflight = await nativePreflight(temp, skill, config);
    writeJson(join(output, 'preflight.json'), preflight);
    console.log(JSON.stringify(preflight));
  } finally {
    rmSync(temp, { recursive: true, force: true });
  }
}

function validateConfig(config) {
  const integer = (value, min, max) => Number.isInteger(value) && value >= min && value <= max;
  const sessionValid =
    config.model === 'gpt-6.2-sol' &&
    config.reasoningEffort === 'low' &&
    config.maxTurns === 6 &&
    integer(config.maxToolCalls, 1, 100) &&
    integer(config.timeoutMs, 1, 900000) &&
    integer(config.maxInputTokens, 1, 900000) &&
    integer(config.maxOutputTokens, 1, 25000);
  const stageValid = (stage, maxInput, maxOutput) =>
    integer(config[stage]?.maxInputTokens, 1, maxInput) &&
    integer(config[stage]?.maxOutputTokens, 1, maxOutput);
  if (config.pilot?.caseIds !== undefined || config.full?.caseFamily !== undefined) {
    throw new Error('Select a case or family with Promptfoo --filter-metadata.');
  }
  const candidateValid =
    config.candidateArchiveSha256 === undefined ||
    (typeof config.candidateArchiveSha256 === 'string' &&
      /^[0-9a-f]{64}$/.test(config.candidateArchiveSha256) &&
      config.candidateArchiveSha256 !== release.archiveSha256);
  const coreValid = config.core === undefined || stageValid('core', 1500000, 24000);
  if (
    !sessionValid ||
    !stageValid('pilot', 3000000, 72000) ||
    !stageValid('full', 9000000, 180000) ||
    !candidateValid ||
    !coreValid
  ) {
    throw new Error('Invalid model or usage allowance.');
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await main();
}

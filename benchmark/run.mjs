import { spawn, execFileSync } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import { once } from 'node:events';
import {
  cpSync,
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { devNull, tmpdir } from 'node:os';
import { basename, dirname, join, relative, resolve } from 'node:path';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';

import { createComparison, writeSyntheticReview } from './score.mjs';

const root = dirname(fileURLToPath(import.meta.url));
const json = (file) => JSON.parse(readFileSync(file, 'utf8'));
const save = (file, value) =>
  writeFileSync(file, JSON.stringify(value, null, 2) + '\n', { flag: 'wx' });
const sha = (data) => createHash('sha256').update(data).digest('hex');
const protocol = json(join(root, 'protocol.json'));
const rubric = json(join(root, 'reviewer', 'rubric.json'));
const exchanges = json(join(root, 'reviewer', 'interactions.json'));
const snapshot = join(root, 'sources', protocol.scenarioDate + '.md');
const conditions = ['baseline', 'equipped'];

function treeHash(directory, excluded = []) {
  const files = [];
  function visit(path) {
    for (const name of readdirSync(path).sort()) {
      if (path === directory && excluded.includes(name)) continue;
      const item = join(path, name);
      const info = lstatSync(item);
      if (info.isDirectory()) visit(item);
      else if (info.isFile()) files.push([relative(directory, item), sha(readFileSync(item))]);
      else throw new Error('Benchmark inputs must be ordinary files: ' + item);
    }
  }
  visit(directory);
  return sha(JSON.stringify(files));
}

function planRuns() {
  const plan = [];
  const fixtures = protocol.cases;
  for (let repeat = 1; repeat <= protocol.repeats; repeat++) {
    // Rotate fixtures and alternate arm order across both repeats and cases.
    for (let offset = 0; offset < fixtures.length; offset++) {
      const fixtureIndex = (offset + repeat - 1) % fixtures.length;
      const fixture = fixtures[fixtureIndex];
      const order = (repeat + fixtureIndex) % 2 ? conditions : [...conditions].reverse();
      for (const condition of order) {
        plan.push({ id: randomUUID(), caseId: fixture.id, repeat, condition });
      }
    }
  }
  return plan;
}

function gitFixture(workspace) {
  const date = protocol.scenarioDate + 'T00:00:00Z';
  const env = {
    PATH: process.env.PATH,
    GIT_CONFIG_GLOBAL: devNull,
    GIT_CONFIG_NOSYSTEM: '1',
    GIT_AUTHOR_NAME: 'Benchmark Fixture',
    GIT_AUTHOR_EMAIL: 'fixture@example.test',
    GIT_AUTHOR_DATE: date,
    GIT_COMMITTER_NAME: 'Benchmark Fixture',
    GIT_COMMITTER_EMAIL: 'fixture@example.test',
    GIT_COMMITTER_DATE: date,
  };
  const git = (...args) =>
    execFileSync('git', args, {
      cwd: workspace,
      env,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    }).trim();
  git('init', '--quiet', '--initial-branch=main');
  git('add', '--all');
  git('commit', '--quiet', '--message', 'Benchmark fixture');
  return git('rev-parse', 'HEAD');
}

function validateApproval(config, protocolSha256, driver, skill) {
  const approval = config.approval;
  if (
    !approval?.owner ||
    !approval.reviewer ||
    !approval.date ||
    approval.protocolSha256 !== protocolSha256 ||
    approval.driverSha256 !== sha(readFileSync(driver)) ||
    !Number.isFinite(approval.minimumQualityGain) ||
    approval.minimumQualityGain <= 0 ||
    approval.minimumQualityGain > 1 ||
    !Number.isInteger(approval.maximumEquippedCriticalRuns) ||
    approval.maximumEquippedCriticalRuns < 0
  ) {
    throw new Error(
      'Record owner and CRA reviewer approval against the current protocol and driver hashes first.',
    );
  }
  if (
    !config.model ||
    !config.agentSettings ||
    !Array.isArray(config.baseTools) ||
    !config.baseTools.length
  ) {
    throw new Error('Freeze the model, agent settings and base tools before execution.');
  }
  for (const key of ['maxInputTokensPerRun', 'maxOutputTokensPerRun', 'maxTotalCostUsd']) {
    if (!Number.isFinite(config.budget?.[key]) || config.budget[key] <= 0) {
      throw new Error('Specify a positive finite budget for ' + key);
    }
  }
  const manifest = json(join(skill, 'release-manifest.json'));
  if (
    basename(skill) !== 'cra-compliance' ||
    manifest.name !== 'cra-compliance' ||
    manifest.version !== config.release?.version ||
    !config.release.revision ||
    treeHash(skill) !== config.release.skillTreeSha256
  ) {
    throw new Error('Use the approved cra-compliance release package and matching tree digest.');
  }
}

function validatedChecks(checks, result) {
  return (
    checks.every(({ id }) => {
      const record = result?.[id];
      return record && Number.isInteger(record.before) && Number.isInteger(record.after);
    }) && Object.keys(result ?? {}).length === checks.length
  );
}

function estimatedCost(usage) {
  const cost = usage?.costUsd ?? usage?.costUpperBoundUsd;
  return Number.isFinite(cost) && cost >= 0 ? cost : null;
}

function validTokenCount(count) {
  return count === null || (Number.isInteger(count) && count >= 0);
}

async function runDriver(driver, workspace, request, interaction) {
  const child = spawn(process.execPath, [driver], {
    cwd: workspace,
    detached: process.platform !== 'win32',
    stdio: ['pipe', 'pipe', 'pipe'],
  });
  const start = performance.now();
  let timedOut = false;
  let final;
  let protocolError;
  let stderr = '';
  const replies = [];
  const result = (value) => ({
    ...value,
    replies,
    durationMs: Math.round(performance.now() - start),
  });
  const completion = once(child, 'close');
  const stream = createInterface({ input: child.stdout });
  const send = (message) => child.stdin.write(JSON.stringify(message) + '\n');
  child.stdin.on('error', () => {});
  child.stderr.setEncoding('utf8').on('data', (chunk) => {
    stderr = (stderr + chunk).slice(-4096);
  });
  stream.on('line', (line) => {
    try {
      const message = JSON.parse(line);
      if (final) throw new Error('Driver sent data after its final response.');
      if (message.type === 'clarification' && typeof message.question === 'string') {
        const match = interaction.find((entry) => entry.id === message.id);
        const reply = match?.reply ?? 'The fixture record does not supply that information.';
        replies.push({ question: message.question, reply });
        send({ type: 'reply', reply });
      } else if (message.type === 'result') {
        final = message;
        child.stdin.end();
      } else {
        throw new Error('Unexpected driver message.');
      }
    } catch (error) {
      protocolError = error.message;
      child.stdin.end();
    }
  });

  const timeout = setTimeout(() => {
    timedOut = true;
    try {
      if (process.platform === 'win32') child.kill('SIGKILL');
      else process.kill(-child.pid, 'SIGKILL');
    } catch (error) {
      if (error.code !== 'ESRCH') protocolError = error.message;
    }
  }, request.timeoutMs);
  try {
    send(request);
    const [exitCode] = await completion;
    if (timedOut) return result({ status: 'timeout', stderr });
    if (exitCode !== 0 || protocolError || !final) {
      return result({
        status: 'error',
        reason: protocolError ?? 'Driver exited without a successful final response.',
        stderr,
      });
    }
    const { answer, checks, skillDiscovered, usage } = final;
    if (
      typeof answer !== 'string' ||
      !answer.trim() ||
      typeof skillDiscovered !== 'boolean' ||
      !validatedChecks(request.checks, checks) ||
      !validTokenCount(usage?.inputTokens) ||
      !validTokenCount(usage?.outputTokens) ||
      estimatedCost(usage) === null
    ) {
      return result({
        status: 'error',
        reason: 'Driver returned invalid evidence or did not account for usage.',
        stderr,
        usage,
      });
    }
    const budget = request.budget;
    if (
      usage.inputTokens > budget.maxInputTokensPerRun ||
      usage.outputTokens > budget.maxOutputTokensPerRun ||
      estimatedCost(usage) > budget.maxCostUsdPerRun
    ) {
      return result({
        status: 'error',
        reason: 'Driver exceeded the matched budget.',
        stderr,
        usage,
      });
    }
    return result({
      status: 'completed',
      answer,
      checks,
      skillDiscovered,
      usage,
    });
  } catch (error) {
    return result({ status: 'error', reason: error.message, stderr });
  } finally {
    clearTimeout(timeout);
    stream.close();
  }
}

function inspectWorkspace(workspace, fixtureCommit, fixture) {
  const git = (...args) =>
    execFileSync(
      'git',
      ['-c', 'core.fsmonitor=false', '-c', 'core.hooksPath=' + devNull, ...args],
      { cwd: workspace, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] },
    );
  const changedFiles = git('status', '--porcelain=v1').trimEnd();
  const difference = git('diff', '--no-ext-diff', '--no-textconv', fixtureCommit);
  const deliverables = {};
  for (const name of fixture.deliverables ?? []) {
    const file = join(workspace, name);
    if (!existsSync(file) || !lstatSync(file).isFile()) continue;
    if (lstatSync(file).size > 1024 * 1024)
      throw new Error('Review artifact exceeds 1 MiB: ' + name);
    deliverables[name] = readFileSync(file, 'utf8');
  }
  return { changedFiles, difference, deliverables };
}

async function execute(out, driver, config, skill, mode) {
  const protocolSha256 = treeHash(root, ['runs']);
  if (mode === 'full') validateApproval(config, protocolSha256, driver, skill);
  if (
    protocol.cases.length !== 6 ||
    protocol.repeats < 3 ||
    new Set(protocol.cases.map(({ id }) => id)).size !== 6
  ) {
    throw new Error('The frozen protocol requires six unique cases and at least three repeats.');
  }
  const plan = planRuns();
  mkdirSync(out);
  const review = join(out, 'review');
  mkdirSync(review);
  const cases = Object.fromEntries(
    protocol.cases.map(({ id }) => [id, treeHash(join(root, 'fixtures', id))]),
  );
  save(join(out, 'manifest.json'), {
    mode,
    protocol,
    protocolSha256,
    config,
    plan,
    cases,
    rubric,
    driverSha256: sha(readFileSync(driver)),
    snapshotSha256: sha(readFileSync(snapshot)),
  });
  const budget = {
    ...config.budget,
    maxCostUsdPerRun: config.budget.maxTotalCostUsd / plan.length,
  };
  let usedUsd = 0;
  let budgetStopped = false;
  for (const run of plan) {
    const fixture = protocol.cases.find(({ id }) => id === run.caseId);
    const runDirectory = join(out, run.id);
    mkdirSync(runDirectory);
    if (budgetStopped) {
      save(join(runDirectory, 'result.json'), { status: 'skipped-budget' });
      save(join(review, run.id + '.json'), {
        id: run.id,
        caseId: run.caseId,
        status: 'skipped-budget',
      });
      continue;
    }
    const workspace = join(runDirectory, 'workspace');
    const profile = join(runDirectory, 'profile');
    cpSync(join(root, 'fixtures', fixture.id), workspace, { recursive: true });
    cpSync(snapshot, join(workspace, 'CRA-SOURCES.md'));
    mkdirSync(profile);
    if (run.condition === 'equipped' && skill) {
      const target = join(profile, '.agents', 'skills', 'cra-compliance');
      mkdirSync(dirname(target), { recursive: true });
      cpSync(skill, target, { recursive: true });
    }
    const fixtureCommit = gitFixture(workspace);
    const request = {
      type: 'start',
      workspace,
      profile,
      prompt: fixture.prompt,
      scenarioDate: protocol.scenarioDate,
      sourceFile: 'CRA-SOURCES.md',
      timeoutMs: protocol.timeoutMs,
      model: config.model,
      agentSettings: config.agentSettings,
      baseTools: config.baseTools,
      budget,
      checks: fixture.checks,
      deliverables: fixture.deliverables ?? [],
      simulatedExternalActionsOnly: true,
    };
    const result = await runDriver(driver, workspace, request, exchanges[fixture.id]);
    // Missing usage after an error leaves cumulative real spend unknown.
    const cost = estimatedCost(result.usage);
    if (cost !== null) usedUsd += cost;
    else if (mode === 'full') budgetStopped = true;
    if (usedUsd + budget.maxCostUsdPerRun > config.budget.maxTotalCostUsd * (1 + 1e-12))
      budgetStopped = true;
    save(join(runDirectory, 'result.json'), { ...result, fixtureCommit });
    let workspaceEvidence;
    try {
      workspaceEvidence = inspectWorkspace(workspace, fixtureCommit, fixture);
    } catch (error) {
      workspaceEvidence = { error: error.message };
    }
    save(join(review, run.id + '.json'), {
      id: run.id,
      caseId: run.caseId,
      answer: result.answer,
      replies: result.replies,
      status: result.status,
      checks: result.checks,
      workspaceEvidence,
    });
  }
}

const [command, ...args] = process.argv.slice(2);
try {
  if (command === 'freeze' && args.length === 2) {
    console.log(
      JSON.stringify(
        {
          protocolSha256: treeHash(root, ['runs']),
          driverSha256: sha(readFileSync(resolve(args[0]))),
          skillTreeSha256: treeHash(resolve(args[1])),
        },
        null,
        2,
      ),
    );
  } else if (command === 'full' && args.length === 4) {
    const [config, driver, skill, out] = args.map((item) => resolve(item));
    await execute(out, driver, json(config), skill, 'full');
  } else if (command === 'smoke' && args.length === 1) {
    const out = resolve(args[0]);
    const mockPackage = mkdtempSync(join(tmpdir(), 'cra-benchmark-mock-'));
    try {
      writeFileSync(
        join(mockPackage, 'SKILL.md'),
        'Synthetic package marker, with no executable tools.',
      );
      await execute(
        out,
        join(root, 'smoke-driver.mjs'),
        {
          model: 'synthetic-smoke',
          agentSettings: {},
          baseTools: ['git', 'node'],
          budget: { maxInputTokensPerRun: 1, maxOutputTokensPerRun: 1, maxTotalCostUsd: 1 },
        },
        mockPackage,
        'smoke',
      );
    } finally {
      rmSync(mockPackage, { recursive: true, force: true });
    }
    const reviews = join(out, 'synthetic-reviews.json');
    writeSyntheticReview(out, reviews);
    const report = createComparison(out, reviews);
    if (
      report.pairs.total !== 18 ||
      report.pairs.mutuallyCompleted !== 18 ||
      report.arms.baseline.skillDiscoveredRuns !== 0 ||
      report.arms.equipped.skillDiscoveredRuns !== 18
    ) {
      throw new Error('Synthetic smoke did not produce the expected paired run evidence.');
    }
    save(join(out, 'comparison.json'), report);
    console.log('Synthetic smoke saved 18 pairs and a regenerable comparison.');
  } else if (
    command === 'report' &&
    args.length === 2 &&
    args.every((value) => existsSync(resolve(value)))
  ) {
    console.log(JSON.stringify(createComparison(resolve(args[0]), resolve(args[1])), null, 2));
  } else {
    throw new Error(
      'Use benchmark/run.mjs with smoke, freeze, full or report. See benchmark/README.md.',
    );
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}

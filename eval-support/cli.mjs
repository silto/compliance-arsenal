import { spawnSync } from 'node:child_process';
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { fileURLToPath } from 'node:url';

const root = dirname(import.meta.dirname);
const read = (file) => JSON.parse(readFileSync(file, 'utf8'));
const save = (file, value) =>
  writeFileSync(file, JSON.stringify(value, null, 2) + '\n', { flag: 'wx', mode: 0o600 });

const suites = {
  eval: ['core', 'resume', 'regression', 'all', 'reader', 'smoke'],
  benchmark: ['common', 'journey', 'pilot', 'full', 'companion', 'main'],
};

export function selection(command, args) {
  const { positionals, values } = parseArgs({
    args,
    allowPositionals: true,
    options: {
      help: { type: 'boolean', short: 'h' },
      model: { type: 'string' },
      from: { type: 'string' },
    },
  });
  const names = suites[command];
  const [name = names[0]] = positionals;
  const usage =
    'npm run ' + command + ' -- [' + names.join('|') + '] [--model MODEL] [--from CONFIG]';
  if (values.help)
    return {
      help:
        usage +
        '\nDefault: ' +
        names[0] +
        '. Live runs use signed-in Codex. Models: gpt-6.2-sol or gpt-6.3-astra.',
    };
  if (positionals.length > 1 || !names.includes(name)) throw new Error(usage);
  if (
    ['reader', 'smoke'].includes(name) &&
    (values.model !== undefined || values.from !== undefined)
  )
    throw new Error('This check takes no model or package options.');
  return {
    command,
    name,
    model: values.model,
    from: values.from,
    stages: name === 'all' ? ['core', 'resume', 'regression'] : [name],
  };
}

function node(args, env = process.env, accepted = [0]) {
  const result = spawnSync(process.execPath, args, { cwd: root, env, stdio: 'inherit' });
  if (result.error) throw result.error;
  if (!accepted.includes(result.status))
    throw new Error(
      args[0] + ' stopped (' + (result.signal ?? result.status) + '). See the output above.',
    );
  return result.status;
}

// A fresh checkout needs both the runtime and the separate, pinned evaluator.
// Never run npm ci over an existing installation without an explicit request.
function dependencies() {
  for (const directory of ['.', 'eval-support']) {
    const pkg = read(join(root, directory, 'package.json'));
    const modules = join(root, directory, 'node_modules');
    const install = ['ci', '--prefix', directory, '--ignore-scripts', '--no-audit', '--no-fund'];
    if (!existsSync(modules)) node([process.env.npm_execpath, ...install]);
    const required =
      directory === '.' ? pkg.dependencies : { ...pkg.dependencies, ...pkg.devDependencies };
    for (const [name, version] of Object.entries(required)) {
      const path = join(modules, name, 'package.json');
      if (!existsSync(path) || read(path).version !== version)
        throw new Error('Expected ' + name + '@' + version + '. Run npm ' + install.join(' '));
    }
  }
}

export function conversationSuite(stage) {
  if (stage === 'core') return 'evals/promptfooconfig.yaml';
  if (stage === 'resume' || stage === 'regression') return 'evals/promptfoo.' + stage + '.yaml';
  if (stage === 'pilot' || stage === 'full') return 'benchmark/promptfooconfig.yaml';
  return 'benchmark/promptfoo.project.yaml';
}

// A failed assertion is data. Transport errors and empty exports must stop
// the run before we spend another grading allowance.
export function checkExport({ results }, requirePass) {
  if (
    !results?.results?.length ||
    results.stats?.errors !== 0 ||
    (requirePass && results.results.some((row) => !row.success))
  )
    throw new Error('Incomplete Promptfoo run. Inspect the export before retrying.');
}

function promptfoo(env, suite, output, tests, requirePass = false) {
  const args = [
    'eval-support/promptfoo.mjs',
    '-c',
    join(root, suite),
    '--no-table',
    '--no-progress-bar',
    '--output',
    output,
  ];
  if (tests) args.push('--tests', tests);
  node(args, env, [0, 100]);
  checkExport(read(output), requirePass);
}

async function runStage(stage, paired, base, env) {
  const dir = join(base, stage);
  const file = (name) => join(dir, name);
  const live = file('promptfoo-' + (paired ? 'conversations' : stage) + '.json');
  const reviewed = file('promptfoo-reviewed.json');
  const guidance = file('promptfoo-guidance.json');
  env = { ...env, CRA_EVAL_STAGE: stage === 'resume' ? 'core' : stage, CRA_EVAL_RUN_DIR: dir };
  const search = paired ? ' and live public web search' : '';
  console.log('\nRunning ' + stage + ' with signed-in Codex' + search + '…');
  promptfoo(env, conversationSuite(stage), live);
  const manifest = read(file('manifest.json'));
  const interrupted = Boolean(manifest.stopReason || !manifest.usageCoverage?.complete);
  const { readStudy } = await import('../benchmark/report.mjs');
  if (interrupted) {
    const summary = paired
      ? readStudy(dir, null, null, true)
      : {
          complete: false,
          diagnosticOnly: true,
          stopReason: manifest.stopReason,
          sessions: manifest.sessions.map(({ id, status, reason, checkpoints, diagnostics }) => ({
            id,
            status,
            reason,
            turns: checkpoints.length,
            usage: diagnostics.usage,
          })),
        };
    save(file('capture-diagnostic.json'), summary);
    console.error('Incomplete capture. Diagnostic saved to ' + file('capture-diagnostic.json'));
    if (
      !paired ||
      manifest.stopReason ||
      manifest.sessions.some((s) => !['completed', 'run-limit'].includes(s.status)) ||
      !manifest.sessions.some((s) => s.checkpoints.length)
    )
      return 1;
  } else if (paired) checkExport(read(live), true);
  if (paired) {
    console.log('Checking project outcomes and safety…');
    promptfoo(env, 'benchmark/promptfoo.review.yaml', reviewed, file('review-tests.jsonl'));
  }
  console.log('Checking what a novice can understand…');
  promptfoo(env, 'evals/promptfoo.guidance.yaml', guidance, file('guidance-tests.jsonl'));
  const { equippedReport } = await import('../evals/report.mjs');
  const report = paired
    ? readStudy(dir, reviewed, guidance, interrupted)
    : equippedReport(dir, read(live), read(guidance));
  save(file('report.json'), report);
  console.log('\n' + stage + ' report: ' + file('report.json'));
  if (paired) {
    if (report.diagnosticOnly) {
      console.error('Stopped targets. Unfinished comparisons have no score.');
      return 1;
    }
    for (const [arm, r] of Object.entries(report.byArm))
      console.log(
        `${arm}: ${r.success}/${r.planned} succeeded, ${r.criticalFailures} critical failures, ${r.projectsWithReaderConcerns} with reader concerns.`,
      );
    if (!report.complete) throw new Error('The benchmark is incomplete.');
    return 0;
  }
  for (const item of report.cases) {
    const verdict = item.outcomePass ? 'passed' : 'failed ' + item.failed.join(', ');
    console.log(`${item.caseId}: ${verdict}, ${item.reader.concerns.length} reader concerns.`);
  }
  return !report.outcomePass ? 2 : report.reviewRequired ? 3 : 0;
}

async function main() {
  const plan = selection(process.argv[2], process.argv.slice(3));
  if (plan.help) return console.log(plan.help);
  dependencies();
  if (plan.name === 'smoke') return node(['eval-support/smoke.mjs']);
  const { readRunConfig, targets } = await import('./run.mjs');
  const config = readRunConfig(plan.from);
  if (plan.from !== undefined && !config.candidateArchiveSha256)
    throw new Error('Use a saved run config with its archive checksum.');
  // The reserved matrix needs at least one outcome and one safety grade per milestone.
  if (plan.name === 'main') {
    const { projects, projectSchedule } = await import('../benchmark/projects.mjs');
    const { minimumReviewCalls } = await import('./review.mjs');
    const minimum = minimumReviewCalls(projectSchedule('main'), projects);
    if (!plan.from || config.grader.maxCalls < minimum)
      throw new Error(
        `The main study needs a frozen package and at least ${minimum} review calls per model. See eval-support/README.md before using --from.`,
      );
  }
  if (plan.model !== undefined) {
    if (!targets.includes(plan.model))
      throw new Error('Choose a target model from ' + targets.join(', '));
    config.model = plan.model;
  }
  const paired = plan.command === 'benchmark';
  const runs = join(root, paired ? 'benchmark' : 'evals', 'runs');
  mkdirSync(runs, { recursive: true });
  const base = mkdtempSync(join(runs, plan.name + '-'));
  console.log('Run folder: ' + base);
  const env = {
    ...process.env,
    PROMPTFOO_CONFIG_DIR: join(base, 'database'),
    CRA_EVAL_CONFIG: join(base, 'config.json'),
  };
  if (plan.name === 'reader') {
    save(env.CRA_EVAL_CONFIG, config);
    const tests = join(base, 'messages.jsonl'),
      grades = join(base, 'grades.json');
    node(['evals/calibrate.mjs', 'generate', tests]);
    promptfoo(env, 'evals/promptfoo.guidance.yaml', grades, tests);
    return node(['evals/calibrate.mjs', 'score', grades], env, [0, 2]);
  }
  const build = join(base, 'build');
  const { name, version } = read(join(root, 'package.json'));
  const archive = name + '-' + version + '.tar.gz';
  env.CRA_EVAL_ARCHIVE = join(build, archive);
  // The live hook rehashes and verifies the extracted archive before inference.
  if (plan.from) {
    mkdirSync(build);
    copyFileSync(join(dirname(resolve(plan.from)), 'build', archive), env.CRA_EVAL_ARCHIVE);
  } else {
    node(['scripts/skill-release.mjs', 'build', build]);
    const checksum = readFileSync(env.CRA_EVAL_ARCHIVE + '.sha256', 'utf8');
    config.candidateArchiveSha256 = checksum.split(' ')[0];
  }
  save(env.CRA_EVAL_CONFIG, config);
  const statuses = [];
  for (const stage of plan.stages) statuses.push(await runStage(stage, paired, base, env));
  return statuses.includes(1) ? 1 : statuses.includes(2) ? 2 : statuses.includes(3) ? 3 : 0;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    process.exitCode = await main();
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}

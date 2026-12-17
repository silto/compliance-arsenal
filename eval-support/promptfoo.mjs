import { execFileSync, spawnSync } from 'node:child_process';
import { join } from 'node:path';

import { cpSync, mkdirSync, mkdtempSync } from 'node:fs';

const workspace = import.meta.dirname;
const [suite, ...args] = process.argv.slice(2);
if (!['evals', 'benchmark'].includes(suite)) throw new Error('Choose evals or benchmark');
if (args.some((arg) => /^--(?:share|cache|cloud|env-file)(?:=|$)/.test(arg)))
  throw new Error('Local evaluations disable sharing, environment overrides and cached results.');
process.umask(0o077);
const root = join(workspace, '..');
const base = join(root, suite, 'runs');
mkdirSync(base, { recursive: true });
const run = mkdtempSync(join(base, 'study-'));
console.log('Study directory', run);
const checkpoint = 'fba0c11919bc94ea030a507baa5124b50bcb5011';
cpSync(join(root, 'skills/cra-compliance'), join(run, 'minimal/cra-compliance'), {
  recursive: true,
});
// Build the comparison from its immutable Git tree. No checkout or global install.
if (suite === 'benchmark') {
  const cwd = join(run, 'complex');
  mkdirSync(cwd);
  const archive = execFileSync(
    'git',
    [
      'archive',
      checkpoint,
      'scripts',
      'src',
      'package.json',
      'package-lock.json',
      'examples',
      'templates',
      'schemas',
      'regulations',
      'skills',
      'LICENSE',
    ],
    { cwd: root, maxBuffer: 16000000 },
  );
  execFileSync('tar', ['-xf', '-'], { cwd, input: archive });
  execFileSync('npm', ['run', 'skill:build', '--', join(cwd, 'build')], { cwd, stdio: 'inherit' });
  execFileSync('tar', ['-xzf', 'build/cra-compliance-1.2.0.tar.gz'], { cwd });
}
for (const file of [
  'promptfooconfig.yaml',
  ...(suite === 'benchmark' ? ['engagements.yaml', 'criteria'] : ['focused.yaml']),
])
  cpSync(join(root, suite, file), join(run, file), { recursive: true });
const cli = spawnSync(
  join(workspace, 'node_modules/.bin/promptfoo'),
  [
    'eval',
    '--no-cache',
    '--no-share',
    '--no-table',
    '-c',
    join(root, suite, 'promptfooconfig.yaml'),
    '-j',
    '2',
    '-o',
    join(run, 'report.json'),
    ...args,
  ],
  {
    cwd: workspace,
    stdio: 'inherit',
    env: {
      ...process.env,
      OPENAI_API_KEY: '',
      CODEX_API_KEY: '',
      PROMPTFOO_API_KEY: '',
      CRA_RUN: run,
      PROMPTFOO_CONFIG_DIR: join(run, 'database'),
      // One signed-in allowance is shared across tests and their assertions.
      PROMPTFOO_ASSERTIONS_MAX_CONCURRENCY: '1',
      PROMPTFOO_DISABLE_TELEMETRY: '1',
      PROMPTFOO_DISABLE_UPDATE: '1',
      PROMPTFOO_DISABLE_SHARING: 'true',
      PROMPTFOO_DISABLE_REMOTE_GENERATION: 'true',
    },
  },
);
if (cli.error) throw cli.error;
process.exitCode = cli.status ?? 1;

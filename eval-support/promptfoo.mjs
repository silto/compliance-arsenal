import { spawnSync } from 'node:child_process';
import { join } from 'node:path';

const workspace = import.meta.dirname;
const args = process.argv.slice(2);
if (args.some((arg) => /^--(?:share|cache|cloud|env-file)(?:=|$)/.test(arg)))
  throw new Error('Local evaluations disable sharing, environment overrides and cached results.');
const cli = spawnSync(
  join(workspace, 'node_modules/.bin/promptfoo'),
  ['eval', '--no-cache', '--no-share', ...args],
  {
    cwd: workspace,
    stdio: 'inherit',
    env: {
      ...process.env,
      OPENAI_API_KEY: '',
      CODEX_API_KEY: '',
      PROMPTFOO_API_KEY: '',
      PROMPTFOO_CONFIG_DIR: process.env.PROMPTFOO_CONFIG_DIR || join(workspace, 'runs'),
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

import { spawnSync } from 'node:child_process';
import { mkdtempSync, realpathSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const workspace = import.meta.dirname;
const judgeDirectory = mkdtempSync(join(realpathSync(tmpdir()), 'cra-grader-'));
try {
  const cli = spawnSync(
    join(workspace, 'node_modules/.bin/promptfoo'),
    ['eval', '--no-cache', '--no-share', ...process.argv.slice(2)],
    {
      cwd: workspace,
      stdio: 'inherit',
      env: {
        ...process.env,
        OPENAI_API_KEY: '',
        CODEX_API_KEY: '',
        CRA_EVAL_JUDGE_DIR: judgeDirectory,
        PROMPTFOO_CONFIG_DIR: process.env.PROMPTFOO_CONFIG_DIR || join(workspace, 'runs'),
        PROMPTFOO_DISABLE_TELEMETRY: '1',
        PROMPTFOO_DISABLE_UPDATE: '1',
        PROMPTFOO_DISABLE_REMOTE_GENERATION: 'true',
      },
    },
  );
  if (cli.error) throw cli.error;
  process.exitCode = cli.status ?? 1;
} finally {
  rmSync(judgeDirectory, { force: true, recursive: true });
}

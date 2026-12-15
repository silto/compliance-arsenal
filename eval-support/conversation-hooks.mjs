import { readFileSync } from 'node:fs';
import { readRunConfig, startConversationRun } from './run.mjs';

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'));
const framework = { name: 'promptfoo', version: pkg.dependencies.promptfoo, entry: 'cli' };
let activeRun;

export async function beforeAll({ suite }) {
  const { CRA_EVAL_ARCHIVE: archive, CRA_EVAL_RUN_DIR: output } = process.env;
  if (!archive || !output) throw new Error('Set CRA_EVAL_ARCHIVE and CRA_EVAL_RUN_DIR.');
  if (activeRun) throw new Error('An evaluation run is already active.');
  const stage = suite.tests[0]?.metadata?.stage;
  if (!stage || suite.tests.some((test) => test.metadata?.stage !== stage)) {
    throw new Error('Select at least one row and a single evaluation stage.');
  }
  const config = readRunConfig(process.env.CRA_EVAL_CONFIG);
  const plan = suite.tests.map(({ vars, metadata }) => ({
    pairId: vars.pairId,
    caseId: vars.caseId,
    arms: metadata.armOrder,
  }));
  activeRun = await startConversationRun({
    stage,
    archive,
    output,
    config,
    plan,
    framework,
  });
}

export async function executePair(pairId, options) {
  if (!activeRun) throw new Error('The evaluation beforeAll hook has not initialized.');
  return activeRun.executePair(pairId, options);
}

export async function afterAll({ evalId }) {
  if (!activeRun) return;
  const run = activeRun;
  try {
    await run.finish({ evalId });
  } finally {
    activeRun = undefined;
    await run.close();
  }
}

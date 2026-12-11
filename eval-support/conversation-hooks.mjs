import { readFileSync } from 'node:fs';
import { startConversationRun } from './run.mjs';

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'));
const framework = { name: 'promptfoo', version: pkg.dependencies.promptfoo, entry: 'cli' };
let activeRun;

export async function initialize({ suite }, { stage, config, plan }) {
  const { CRA_EVAL_ARCHIVE: archive, CRA_EVAL_RUN_DIR: output } = process.env;
  if (!archive || !output) throw new Error('Set CRA_EVAL_ARCHIVE and CRA_EVAL_RUN_DIR.');
  if (activeRun) throw new Error('An evaluation run is already active.');
  const byId = new Map(plan.map((pair) => [pair.pairId, pair]));
  const selected = suite.tests.map(({ vars }) => {
    const pair = byId.get(vars.pairId);
    if (!pair || pair.caseId !== vars.caseId) throw new Error('Unplanned Promptfoo test row.');
    return pair;
  });
  activeRun = await startConversationRun({
    stage,
    archive,
    output,
    config,
    plan: selected,
    framework,
  });
}

export async function executePair(pairId) {
  if (!activeRun) throw new Error('The evaluation beforeAll hook has not initialized.');
  return activeRun.executePair(pairId);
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

import { afterAll, initialize } from '../eval-support/conversation-hooks.mjs';
import { readRunConfig, selectSchedule } from '../eval-support/run.mjs';

export async function coreLifecycle(hookName, context) {
  if (hookName === 'beforeAll') {
    const config = readRunConfig(process.env.CRA_EVAL_CONFIG);
    return initialize(context, { stage: 'core', config, plan: selectSchedule('core', config) });
  }
  if (hookName === 'afterAll') return afterAll(context);
}

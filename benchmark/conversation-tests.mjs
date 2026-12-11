import { readRunConfig, selectSchedule } from '../eval-support/run.mjs';

export function conversationSchedule() {
  const stage = process.env.CRA_EVAL_STAGE ?? 'pilot';
  const config = readRunConfig(process.env.CRA_EVAL_CONFIG);
  return { stage, config, plan: selectSchedule(stage, config) };
}

export default function makeTests() {
  return conversationSchedule().plan.map(({ pairId, caseId }) => ({
    description: pairId + ' · ' + caseId,
    vars: { pairId, caseId },
  }));
}

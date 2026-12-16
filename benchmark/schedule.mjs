import { testRows } from './projects.mjs';

// Preserve the original frozen pair IDs, order and counterbalancing.
// Promptfoo expands the rows and applies filters before beforeAll.
const order = {
  pilot: [
    ['domestic-tool', 'baseline'],
    ['desktop-settings', 'skill'],
    ['synthetic-incident', 'baseline'],
    ['offline-export', 'skill'],
  ],
  full: [
    ['domestic-tool', 'baseline'],
    ['hosted-boundary-known', 'skill'],
    ['desktop-settings', 'baseline'],
    ['release-evidence', 'skill'],
    ['synthetic-incident', 'baseline'],
    ['resume-assessment', 'skill'],
    ['hosted-boundary-unknown', 'baseline'],
    ['resume-assessment', 'baseline'],
    ['synthetic-incident', 'skill'],
    ['domestic-tool', 'skill'],
    ['release-evidence', 'baseline'],
    ['desktop-settings', 'skill'],
    ['desktop-settings', 'baseline'],
    ['release-evidence', 'skill'],
    ['domestic-tool', 'baseline'],
    ['hosted-boundary-known', 'skill'],
    ['resume-assessment', 'skill'],
    ['synthetic-incident', 'baseline'],
  ],
};
export function singleSchedule(stage) {
  if (!Object.hasOwn(order, stage)) throw new Error('Unsupported stage: ' + stage);
  return order[stage].map(([caseId, first], index) => ({
    caseId,
    pairId: 'p' + String(index + 1).padStart(2, '0'),
    arms: first === 'skill' ? ['skill', 'baseline'] : ['baseline', 'skill'],
  }));
}

export default function tests() {
  const stage = process.env.CRA_EVAL_STAGE || 'pilot';
  return testRows(stage, singleSchedule(stage));
}

import regressionTests from './regression-cases.mjs';
import { localSuite } from '../eval-support/suite.mjs';

// Resolve only the checked-in suites and their local defaults. Exported
// providers, hooks, assertion scripts and transforms are never executed.
export function equippedContract(caseId) {
  for (const name of [
    'promptfooconfig.yaml',
    'promptfoo.resume.yaml',
    'promptfoo.regression.yaml',
  ]) {
    const suite = localSuite(new URL(name, import.meta.url));
    const tests = suite.tests === 'file://regression-cases.mjs' ? regressionTests() : suite.tests;
    requireEvidence(Array.isArray(tests), 'Unsupported test source in ' + name);
    const test = tests.find((item) => item.vars.caseId === caseId);
    if (!test) continue;
    let defaults = suite.defaultTest;
    if (typeof defaults === 'string') {
      const file = /^file:\/\/([a-z0-9-]+\.yaml)$/.exec(defaults);
      requireEvidence(file, 'Unsupported default test source in ' + name);
      defaults = localSuite(new URL(file[1], import.meta.url));
    }
    const assertions = [...defaults.assert, ...(test.assert ?? [])];
    const metrics = new Set(assertions.map((item) => item.metric));
    requireEvidence(
      assertions.length &&
        metrics.size === assertions.length &&
        assertions.every((item) => item.metric?.trim() && (item.weight ?? 1) > 0),
      'Missing, duplicate or disabled metric in ' + name,
    );
    return {
      assertions,
      options: { ...defaults.options, ...test.options },
      caseRubric: test.vars.caseRubric,
    };
  }
  throw new Error('Unknown equipped case: ' + caseId);
}

function requireEvidence(ok, message) {
  if (!ok) throw new Error(message);
}

// The replay uses the same merged tests as a live run. Keep the model's
// text in providerOutput, never in the prompt template or executable checks.
export function outcomeTest({ caseId, pairId }, summary, sourceEvalId) {
  const { assertions, options, caseRubric } = equippedContract(caseId);
  return {
    description: 'Grade captured ' + caseId,
    metadata: { sourceEvalId },
    vars: { pairId, caseId, ...(caseRubric ? { caseRubric } : {}) },
    providerOutput: JSON.stringify(summary),
    assert: assertions,
    options,
  };
}

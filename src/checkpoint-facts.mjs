import { isDeepStrictEqual } from 'node:util';

// Facts are corrections to a statement about one product or version. Keep
// the original source and evidence revision even when the input is replaced.
export function checkOwnerFacts(state, knownSteps, prior) {
  const history = state.ownerFacts ?? [];
  const previous = prior?.ownerFacts ?? [];
  if (!isDeepStrictEqual(previous, history.slice(0, previous.length)))
    throw new Error('Keep the owner fact history. Append corrections using the same fact ID.');

  for (const [index, fact] of history.entries()) {
    if (fact.steps.some((id) => !knownSteps.has(id)))
      throw new Error('Each owner fact must name existing steps.');
    if (fact.inputs.some((id) => !Object.hasOwn(state.inputs, id)))
      throw new Error('Each owner fact input must name recorded evidence.');
    // Only the writer pins new evidence. A read must never repair missing
    // proof from today's inputs or silently endorse a changed document.
    if (prior !== undefined && index >= previous.length && fact.inputs.length) {
      fact.evidence = Object.fromEntries(fact.inputs.map((id) => [id, state.inputs[id]]));
    }
    const ids = Object.keys(fact.evidence ?? {});
    if (ids.length !== fact.inputs.length || ids.some((id) => !fact.inputs.includes(id)))
      throw new Error('The saved evidence does not match the owner fact input list.');
  }
}

function evidenceStatus(fact, recorded, observed) {
  if (!fact.inputs.length) return 'unlinked';
  let status = 'current';
  for (const id of fact.inputs) {
    const pinned = fact.evidence[id];
    if (!isDeepStrictEqual(pinned, recorded[id])) return 'changed';
    if (!Object.hasOwn(observed, id) || !observed[id]) status = 'unavailable';
    else if (!isDeepStrictEqual(pinned, observed[id])) return 'changed';
  }
  return status;
}

export function currentOwnerFacts(state, observed) {
  // Put corrected answers in the recent window even if the original
  // question was one of the first asked.
  const latest = new Map();
  for (const fact of state.ownerFacts ?? []) {
    latest.delete(fact.id);
    latest.set(fact.id, fact);
  }
  return [...latest.values()].map((fact) => {
    const { evidence, ...fields } = fact;
    return { ...fields, evidenceStatus: evidenceStatus(fact, state.inputs, observed) };
  });
}

// Bind only linked steps. Observational availability must not change the
// reviewed digest, since missing evidence can become available again.
export function factBinding({ id, scope, statement, source, confidence, unresolved, inputs }) {
  return [id, scope, statement, source, confidence, unresolved, inputs];
}

// A question may have been settled by a later review. Never invent the
// answer or mark evidence stale because the original note still asks it.
export function markQuestionsForReview(facts, settled) {
  for (const fact of facts) {
    if (fact.unresolved.length && fact.steps.length && fact.steps.every((id) => settled.has(id)))
      fact.needsReconciliation = true;
  }
}

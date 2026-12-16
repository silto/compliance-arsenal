import { createHash } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';
import { loadCatalogue } from './catalogue.mjs';

const modules = {
  unresolved: [],
  'module-a': ['a'],
  'module-b-c': ['b', 'c'],
  'module-h': ['h'],
  certificate: [],
};
const routeSuffix = { 'module-a': 'a', 'module-b-c': 'b', 'module-h': 'c', certificate: 'd' };
const catalogue = loadCatalogue();
const entries = catalogue.sections.flatMap((section) => section.entries);
const indexed = new Map(entries.map((entry) => [entry.id, entry]));
const digest = (data) => createHash('sha256').update(JSON.stringify(data)).digest('hex');
const snapshot = digest(catalogue);
const isRequirement = ({ kind }) => ['duty', 'document', 'route'].includes(kind);
const annexOne = (id) => id.startsWith('annex-i-');

// Bind a reviewed requirement to its own sources. An unrelated catalogue edit
// requires reconciliation, without invalidating every engineering observation.
export function requirementRevision(id) {
  const entry = indexed.get(id);
  if (!entry) return null;
  const rules = entries.filter(
    (item) =>
      item.kind === 'rule' && (id.startsWith(item.id + '-') || item.id.startsWith(id + '-')),
  );
  return digest([
    entry,
    rules,
    catalogue.timing[entry.timing],
    entry.references.map(({ sourceId }) => catalogue.sources[sourceId]),
  ]);
}

const projectChecks = [
  ['scope-route', 'Confirm manufacturer, timing, product boundary and conformity route'],
  ['reporting-readiness', 'Review the reporting procedure and maintenance owner'],
  ['release-evidence', 'Check the exact build, source, inventory and affected tests'],
  [
    'review-package',
    'Reconcile the technical file, customer information and declaration for review',
  ],
];

export function planRequirements(route = 'unresolved', source = entries) {
  if (!Object.hasOwn(modules, route)) throw new Error('Unknown conformity route.');
  const required = source.filter(({ id, kind }) => {
    if (!isRequirement({ kind })) return false;
    if (annexOne(id) || /^article-13-|^annex-(ii|v|vi|vii)-|^article-(28|30|31)-/.test(id))
      return true;
    if (id === 'article-32-1' || id === 'article-32-1-' + routeSuffix[route]) return true;
    return modules[route].some((letter) => id.startsWith('annex-viii-module-' + letter + '-'));
  });
  const steps = required.map((entry) => ({
    id: entry.id,
    title: entry.references.map((ref) => ref.provision).join(', ') + ' · ' + entry.title,
    reason: entry.when || entry.summary,
    action: 'Check the product facts and evidence. ' + entry.summary,
    owner: 'Agent',
    status: 'open',
    inputs: [],
    dependsOn: [],
  }));
  for (const [id, title] of projectChecks) {
    const step = {
      id,
      title,
      action: title,
      reason: 'Project review is outstanding.',
      owner: 'Agent',
      status: 'open',
      inputs: [],
      dependsOn: [],
    };
    if (id === 'scope-route') steps.unshift(step);
    else steps.push(step);
  }
  return { route, catalogue: snapshot, reviewedOn: catalogue.reviewedOn, steps };
}

// Compare a hold only with the task that was seeded for this step. A separate
// acceptance condition and product rationale can legitimately quote the task.
// Specificity beyond these detectable copies needs review of the evidence.
export function copiedEvidenceConditions(steps, route) {
  const planned = new Map(planRequirements(route).steps.map((row) => [row.id, row]));
  const normalize = (value) => value.trim().replace(/\s+/gu, ' ').toLowerCase();
  const copied = new Set();
  for (const step of steps) {
    const seed = planned.get(step.id);
    if (!seed || step.status !== 'waiting-for-evidence') continue;
    const task = normalize(seed.action);
    const condition = normalize(step.resolvedWhen);
    if (!condition.includes(task)) continue;
    if (
      condition === task ||
      condition === normalize(step.action) ||
      normalize(step.reason) === normalize(seed.reason)
    )
      copied.add(step.id);
  }
  return copied;
}

export function isPreparation(state) {
  return state.assessment.regulation === 'cra' && state.assessment.workflow === 'preparation';
}

export function seedProgress(state, route) {
  if (!isPreparation(state) || state.version !== 2)
    throw new Error('Seed only a version 2 CRA preparation checkpoint.');
  const plan = planRequirements(route ?? state.assessment.route);
  const known = new Set(state.steps.map(({ id }) => id));
  state.assessment.route = plan.route;
  state.assessment.catalogue = snapshot;
  state.steps.push(...plan.steps.filter(({ id }) => !known.has(id)));
  return state;
}

// A catalogue entry is a prompt for investigation. Its presence says
// nothing about the product until the assessment records a finding.
export function untouchedSteps(state) {
  if (!isPreparation(state)) return new Set();
  const defaults = new Map(
    planRequirements(state.assessment.route).steps.map((step) => [step.id, step]),
  );
  return new Set(
    state.steps
      .filter((step) => isDeepStrictEqual(step, defaults.get(step.id)))
      .map((step) => step.id),
  );
}

export function reconcileCoverage(state, rows) {
  const full = isPreparation(state);
  const defaults = new Map(
    (full ? planRequirements(state.assessment.route).steps : []).map((step) => [step.id, step]),
  );
  const expected = [...defaults.keys()];
  const recorded = new Map(state.steps.map((step) => [step.id, step]));
  const broadlyShared = Object.keys(state.inputs).filter(
    (id) => rows.length >= 5 && state.steps.every((step) => step.inputs.includes(id)),
  );
  const actual = new Map(rows.map((row) => [row.id, row]));
  const missing = expected.filter((id) => !actual.has(id));
  const unsupported = [];
  const context = [];
  const unexpected = [];
  const custom = [];
  const open = [];
  for (const row of rows) {
    const entry = indexed.get(row.id);
    if (entry && !isRequirement(entry)) context.push(row.id);
    else if (!entry && /^(annex-[ivx]+-|article-\d+-)/.test(row.id)) unexpected.push(row.id);
    else if (!expected.includes(row.id)) custom.push(row.id);
    if (
      ['complete', 'not-applicable'].includes(row.recordedStatus) &&
      (!row.inputs.length ||
        !['complete', 'not-applicable'].includes(row.status) ||
        (defaults.has(row.id) &&
          (recorded.get(row.id).reason === defaults.get(row.id).reason ||
            !recorded.get(row.id).inputs.length)))
    )
      unsupported.push(row.id);
    if (!['complete', 'not-applicable'].includes(row.status)) open.push(row.id);
  }
  const route = state.assessment.route ?? 'unresolved';
  const catalogueChanged = full && state.assessment.catalogue !== snapshot;
  const complete =
    full &&
    !catalogueChanged &&
    route !== 'unresolved' &&
    !missing.length &&
    !unsupported.length &&
    !unexpected.length &&
    !open.length;
  return {
    scope: full ? 'preparation' : 'targeted',
    route,
    catalogue: snapshot,
    reviewedOn: catalogue.reviewedOn,
    catalogueChanged,
    expected,
    missing,
    unsupported,
    context,
    unexpected,
    custom,
    open,
    unassessed: rows.filter((row) => row.unassessed).map((row) => row.id),
    broadlyShared,
    complete,
  };
}

export function preserveWork(prior, state) {
  if (!prior) return;
  if (isPreparation(prior) && !isPreparation(state))
    throw new Error('Keep the preparation scope. Start a separate targeted assessment.');
  const retained = new Map(state.steps.map((step) => [step.id, step]));
  for (const { id, requiresApproval } of prior.steps) {
    if (!retained.has(id)) throw new Error('Cannot silently remove recorded work: ' + id);
    if (requiresApproval && !retained.get(id).requiresApproval)
      throw new Error('Keep the approval requirement on the recorded action: ' + id);
  }
  if (!isDeepStrictEqual(prior.approvals, state.approvals.slice(0, prior.approvals.length)))
    throw new Error('Keep the approval history. Record changed scope or a new decision.');
  for (const item of prior.deliverables) {
    if (!state.deliverables.some((next) => next.name === item.name))
      throw new Error('Keep the recorded deliverables in the assessment.');
  }
}

// A preparation record owns project decisions. Store only differences from
// the catalogue for seeded rows. Keep custom checks intact and never infer
// coverage from the route alone: each recorded ID must survive a round trip.
export function compactCheckpoint(state) {
  if (!isPreparation(state) || state.assessment.catalogue !== snapshot) return state;
  const defaults = new Map(planRequirements(state.assessment.route).steps.map((s) => [s.id, s]));
  const steps = state.steps.map((step) => {
    const seed = defaults.get(step.id);
    if (!seed) return step;
    const overrides = Object.fromEntries(
      Object.entries(step).filter(([field, value]) => !isDeepStrictEqual(seed[field], value)),
    );
    return { seed: step.id, ...overrides };
  });
  return { ...state, steps };
}

export function expandCheckpoint(state) {
  if (
    !Array.isArray(state?.steps) ||
    !state.steps.some((step) => step && Object.hasOwn(step, 'seed'))
  )
    return state;
  if (!state.assessment || !isPreparation(state))
    throw new Error('Catalogue rows require a preparation checkpoint.');
  const defaults = new Map(planRequirements(state.assessment.route).steps.map((s) => [s.id, s]));
  state.steps = state.steps.map((step) => {
    if (!step || !Object.hasOwn(step, 'seed')) return step;
    const { seed, ...overrides } = step;
    const planned = defaults.get(seed);
    if (!planned || Object.hasOwn(overrides, 'id'))
      throw new Error(
        'Cannot reconstruct the recorded catalogue row. Check the original catalogue and route.',
      );
    return { ...planned, ...overrides };
  });
  return state;
}

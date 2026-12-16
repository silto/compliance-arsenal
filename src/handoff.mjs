import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { checkConformity } from './conformity.mjs';
import { checkRelease } from './release.mjs';

export const finished = new Set(['complete', 'not-applicable']);
export const runnable = new Set([
  'ready',
  'approved',
  'recheck',
  'verify-inputs',
  'fix-needed',
  'retest-needed',
]);

// Do the work already identified first. An untouched catalogue entry
// remains available to investigate even when another check is blocked.
export function availableWork(steps) {
  const ready = steps.filter((row) => runnable.has(row.status));
  return [...ready.filter((row) => !row.unassessed), ...ready.filter((row) => row.unassessed)];
}

function gateEvidence(state, steps, { release, conformity }) {
  const issues = [];
  const result = { issues };
  function inspect(file, id, step, check) {
    if (!file) {
      issues.push('Provide the reviewed ' + id + ' for an independent check.');
      return;
    }
    const input = state.inputs[id];
    const row = steps.find((row) => row.id === step);
    const digest = () => createHash('sha256').update(readFileSync(file)).digest('hex');
    if (!row?.inputs.includes(id) || input?.revision !== digest() || row.status !== 'complete') {
      issues.push('Bind the current ' + id + ' to ' + step + ' and verify that step.');
      return;
    }
    const report = check(file);
    if (input.revision !== digest()) throw new Error('Review input changed during inspection.');
    return report;
  }
  const build = inspect(release, 'release-record', 'release-evidence', checkRelease);
  const review = inspect(conformity, 'conformity-record', 'review-package', checkConformity);
  if (build) {
    result.release = build.status;
    const candidate = state.inputs['build-artifact'];
    if (
      candidate?.revision !== build.artifact.sha256 ||
      !['release-evidence', 'review-package'].every((id) =>
        steps.some((row) => row.id === id && row.inputs.includes('build-artifact')),
      )
    )
      issues.push('Verify the same exact build artifact for release and dossier review.');
    if (build.status !== 'passed' || build.source.status !== 'recorded')
      issues.push('Resolve the release checks and establish source provenance.');
  }
  if (review) {
    result.conformity = review.status;
    result.nextAction = review.nextAction;
    if (
      review.status === 'blocked' ||
      review.reviewIssues.length ||
      state.assessment.route !== review.applicability.route
    )
      issues.push('Reconcile the conformity route, evidence and approvals.');
    if (
      build &&
      (build.productId !== review.product.id ||
        !review.releases.some(
          (release) =>
            release.inventories?.length &&
            build.inventories
              .map((item) => item.file.sha256)
              .sort()
              .join(',') ===
              release.inventories
                .map((item) => item.sha256)
                .sort()
                .join(','),
        ))
    )
      issues.push('Match the product and release inventory to the dossier.');
    if ((state.publication.status === 'issued') !== (review.status === 'publication-recorded'))
      issues.push('Reconcile the recorded publication with the reviewed dossier.');
  }
  return result;
}

export function projectHandoff(state, steps, coverage, options, ownerFacts = []) {
  const byId = new Map(steps.map((row) => [row.id, row]));
  const runnableIds = availableWork(steps).map((row) => row.id);
  const blockers = steps
    .filter((row) => !finished.has(row.status) && !runnable.has(row.status))
    .map(({ id, status, owner, action, resolvedWhen, pendingFact }) => ({
      id,
      status,
      owner,
      action,
      resolvedWhen,
      pendingFact,
    }));
  const deliverables = state.deliverables.map((item) => {
    const dependsOn = item.dependsOn ?? [];
    const affected = dependsOn.filter((id) => !finished.has(byId.get(id).status));
    const status =
      item.status === 'complete' && (affected.length || !dependsOn.length)
        ? 'verify-scope'
        : item.status;
    return { ...item, status, affected };
  });
  const gates = coverage.scope === 'preparation' ? gateEvidence(state, steps, options) : null;
  const issues = [...(gates?.issues ?? [])];
  for (const fact of ownerFacts) {
    if (fact.needsReconciliation)
      issues.push(
        'Reconcile the remaining question for ' +
          fact.id +
          ' against completed checks before asking again.',
      );
  }
  if (coverage.missing.length) issues.push('Restore missing requirements before closeout.');
  if (coverage.unexpected.length) issues.push('Resolve unknown catalogue IDs.');
  if (coverage.unsupported.length) issues.push('Verify the unsupported conclusions.');
  if (coverage.catalogueChanged)
    issues.push('Reconcile the assessment against the current catalogue.');
  if (coverage.scope === 'preparation' && coverage.route === 'unresolved')
    issues.push('Resolve the conformity route.');
  if (coverage.scope === 'preparation' && !deliverables.length)
    issues.push('Record the required deliverables.');
  if (deliverables.some((item) => item.status !== 'complete'))
    issues.push('Verify outstanding deliverables and their dependencies.');
  const outcome = options.emergency
    ? 'interrupted'
    : runnableIds.length
      ? 'continue'
      : blockers.length
        ? 'waiting'
        : issues.length
          ? 'reconcile'
          : coverage.complete
            ? ['prepared-early', 'awaiting-manufacturer-review'].includes(gates?.conformity)
              ? 'manufacturer-review'
              : 'verify-human-receipts'
            : 'targeted-review-only';
  return {
    outcome,
    unassessedCount: coverage.unassessed.length,
    activeCount: runnableIds.length - coverage.unassessed.length,
    runnable: runnableIds,
    blockers,
    issues,
    deliverables,
    gates,
    distributionAuthorized: false,
  };
}

export function progressView(result, { view = 'full', step, offset = 0 } = {}) {
  if (view === 'full') return result;
  const { revision, state, next, steps, coverage, handoff } = result;
  if (!state) return { revision, state: null, next: null };
  const pending = steps.find((row) => ['needs-fact', 'needs-approval'].includes(row.status));
  const base = {
    revision,
    version: state.version,
    assessment: state.assessment,
    next,
    unassessedCount: handoff.unassessedCount,
    activeCount: handoff.activeCount,
    decision: pending
      ? {
          id: pending.id,
          status: pending.status,
          reason: pending.reason,
          question: pending.pendingFact?.question ?? pending.action,
        }
      : null,
    ownerFacts: result.ownerFacts.slice(-5),
    ownerFactCount: result.ownerFacts.length,
  };
  // Keep the first action and owner answers in reach. Use the handoff or
  // step view for full evidence requests instead of repeating every one.
  const blockerIndex = () =>
    handoff.blockers.slice(0, 5).map(({ id, status, owner }) => ({ id, status, owner }));
  switch (view) {
    case 'facts':
      return { revision, ownerFacts: result.ownerFacts };
    case 'queue': {
      const start = Number(offset);
      if (!Number.isSafeInteger(start) || start < 0)
        throw new Error('Use a nonnegative queue offset.');
      const open = steps.filter((row) => !finished.has(row.status));
      const ordered = [...availableWork(open), ...open.filter((row) => !runnable.has(row.status))];
      return {
        revision,
        offset: start,
        total: ordered.length,
        more: start + 8 < ordered.length,
        rows: ordered
          .slice(start, start + 8)
          .map(({ id, status, title, action, owner, unassessed }) => ({
            id,
            status,
            title,
            action,
            owner,
            unassessed,
          })),
      };
    }
    case 'inputs':
      return { revision, inputs: state.inputs };
    case 'summary':
      return {
        ...base,
        total: steps.length,
        open: coverage.open.length,
        missing: coverage.missing.length,
        unsupported: coverage.unsupported.length,
        outcome: handoff.outcome,
        issues: handoff.issues,
        blockerCount: handoff.blockers.length,
        blockers: blockerIndex(),
      };
    case 'step': {
      const row = steps.find((item) => item.id === step);
      if (!row) throw new Error('Choose an existing step ID.');
      return {
        ...base,
        row,
        ownerFacts: result.ownerFacts.filter((fact) => fact.steps.includes(row.id)),
        recorded: state.steps.find((item) => item.id === step),
        inputs: Object.fromEntries(row.inputs.map((id) => [id, state.inputs[id]])),
      };
    }
    case 'next':
      return {
        ...base,
        runnableCount: handoff.runnable.length,
        runnable: handoff.runnable.slice(0, 8),
        blockerCount: handoff.blockers.length,
        blockers: blockerIndex(),
        issues: handoff.issues,
      };
    case 'coverage':
      return { ...base, coverage };
    case 'impact':
      return {
        ...base,
        changed: steps
          .filter(
            (row) =>
              row.changedInputs?.length ||
              row.unavailableInputs?.length ||
              row.status === 'recheck' ||
              row.status === 'depends-on' ||
              row.staleApproval,
          )
          .map(
            ({
              id,
              status,
              changedInputs,
              unavailableInputs,
              staleApproval,
              staleFacts,
              blockedBy,
            }) => ({
              id,
              status,
              changedInputs,
              unavailableInputs,
              staleApproval,
              staleFacts,
              blockedBy,
            }),
          ),
        deliverables: handoff.deliverables,
        catalogueChanged: coverage.catalogueChanged,
      };
    case 'handoff':
      return {
        ...base,
        handoff: {
          ...handoff,
          runnableCount: handoff.runnable.length,
          runnable: handoff.runnable.slice(0, 8),
          blockerCount: handoff.blockers.length,
          blockers: handoff.blockers.slice(0, 5),
        },
        missing: coverage.missing,
        unsupported: coverage.unsupported,
        unexpected: coverage.unexpected,
      };
    default:
      throw new Error('Unknown progress view.');
  }
}

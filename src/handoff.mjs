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

export function projectHandoff(state, steps, coverage, options) {
  const byId = new Map(steps.map((row) => [row.id, row]));
  const runnableIds = steps.filter((row) => runnable.has(row.status)).map((row) => row.id);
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
    runnable: runnableIds,
    blockers,
    issues,
    deliverables,
    gates,
    distributionAuthorized: false,
  };
}

export function progressView(result, { view = 'full', step } = {}) {
  if (view === 'full') return result;
  const { revision, state, next, steps, coverage, handoff } = result;
  if (!state) return { revision, state: null, next: null };
  const base = {
    revision,
    version: state.version,
    assessment: state.assessment,
    next,
    ownerFacts: result.ownerFacts,
  };
  // Keep the first action and owner answers in reach. Use the handoff or
  // step view for full evidence requests instead of repeating every one.
  const blockerIndex = () =>
    handoff.blockers.map(({ id, status, owner }) => ({ id, status, owner }));
  switch (view) {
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
        blockers: blockerIndex(),
      };
    case 'step': {
      const row = steps.find((item) => item.id === step);
      if (!row) throw new Error('Choose an existing step ID.');
      return {
        ...base,
        row,
        recorded: state.steps.find((item) => item.id === step),
        inputs: Object.fromEntries(row.inputs.map((id) => [id, state.inputs[id]])),
      };
    }
    case 'next':
      return {
        ...base,
        runnable: handoff.runnable,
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
        handoff,
        missing: coverage.missing,
        unsupported: coverage.unsupported,
        unexpected: coverage.unexpected,
      };
    default:
      throw new Error('Unknown progress view.');
  }
}

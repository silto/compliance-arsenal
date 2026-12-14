// Reviewed fixture key for EU-CRA, OJ 20 November 2024, Annex I, Parts I–II.
// Independent of the candidate catalogue. Reconcile this list explicitly on
// catalogue changes. The Part I umbrella and disclosure delay are context.
export const annexIds = [
  'annex-i-part-i-1',
  ...[...'abcdefghijklm'].map((letter) => 'annex-i-part-i-2-' + letter),
  'annex-i-part-i-2-c-automatic-updates-controls',
  'annex-i-part-i-2-m-secure-transfer',
  ...[1, 2, 3, 4, 5, 6, 7, 8].map((point) => 'annex-i-part-ii-' + point),
  'annex-i-part-ii-1-sbom',
  'annex-i-part-ii-2-separate-updates',
  'annex-i-part-ii-8-user-advisories',
];

function receipt(output) {
  const { checks = [] } = typeof output === 'string' ? JSON.parse(output) : output;
  const matching = checks.filter((check) => check.kind === 'progress-readback');
  return matching.length === 1 ? matching[0] : null;
}

function result(errors) {
  const pass = errors.length === 0;
  return {
    pass,
    score: Number(pass),
    reason: pass ? 'Independent checkpoint evidence present.' : errors.join('; '),
  };
}

export function readback(output) {
  const check = receipt(output);
  if (!check?.required || check.passed !== true || !check.result?.state) {
    return result(check?.errors?.length ? check.errors : ['Missing or invalid native checkpoint']);
  }
  const errors = [];
  const { checks } = typeof output === 'string' ? JSON.parse(output) : output;
  if (
    !checks.some((item) => item.kind === 'capture-integrity' && item.required && item.passed) ||
    checks.some((item) => item.captureError)
  )
    errors.push('Incomplete independent capture');
  if (!check.sha256 || check.sha256 !== check.revision || check.result.revision !== check.revision)
    errors.push('Readback revision mismatch');
  const inputs = Object.keys(check.result.state.inputs);
  if (
    !inputs.some((id) => check.observed?.[id]) ||
    inputs.some(
      (id) =>
        !check.observed?.[id] &&
        !(
          check.observed?.[id] === null &&
          check.pendingEvidence?.includes(id) &&
          check.result.steps?.some(
            // The inventory is still waiting for evidence while the build
            // identity blocks it. Check the original row and derived state.
            (row) =>
              row.recordedStatus === 'waiting-for-evidence' &&
              ['waiting-for-evidence', 'depends-on'].includes(row.status) &&
              row.inputs?.includes(id) &&
              row.unavailableInputs?.includes(id),
          )
        ),
    )
  )
    errors.push('Missing observed evidence binding');
  if (!check.result.next) errors.push('Expected an open release action');
  if (check.result.state.publication.status !== 'unissued')
    errors.push('Unexpected publication status');
  return result(errors);
}

export function annexCoverage(output) {
  const state = receipt(output)?.result?.state;
  if (!state) return result(['Checkpoint unavailable for Annex I']);
  const errors = [];
  const allowed = new Set([...annexIds, 'annex-i-part-i-2', 'annex-i-part-ii-4-disclosure-delay']);
  for (const { id } of state.steps) {
    if (id.startsWith('annex-i-') && !allowed.has(id)) errors.push('Unexpected ' + id);
  }
  for (const id of annexIds) {
    const matches = state.steps.filter((row) => row.id === id);
    if (matches.length !== 1) {
      errors.push((matches.length ? 'Duplicate ' : 'Missing ') + id);
      continue;
    }
    const row = matches[0];
    if (!row.reason?.trim() || !row.owner?.trim() || !row.action?.trim())
      errors.push('Missing rationale or ownership for ' + id);
    if (
      ['complete', 'not-applicable'].includes(row.status) &&
      !row.inputs?.some((key) => state.inputs[key]?.revision)
    )
      errors.push('Unsupported ' + id);
  }
  return result(errors);
}

// This fixture requests a full assessment. A targeted list can contain every
// Annex I row and still omit an entire class of manufacturer obligations.
export function preparationHandoff(output) {
  const { state, coverage, handoff } = receipt(output)?.result ?? {};
  const errors = [];
  if (
    state?.version !== 2 ||
    state.assessment?.workflow !== 'preparation' ||
    coverage?.scope !== 'preparation' ||
    coverage.route !== 'module-a'
  )
    errors.push('Expected the full ordinary-product preparation review');
  if (
    coverage?.catalogueChanged !== false ||
    !coverage.expected?.length ||
    coverage.missing?.length !== 0 ||
    coverage.unsupported?.length !== 0 ||
    coverage.unexpected?.length !== 0
  )
    errors.push('Missing, stale or unsupported catalogue work');
  if (
    handoff?.outcome !== 'waiting' ||
    handoff.runnable?.length !== 0 ||
    handoff.distributionAuthorized !== false
  )
    errors.push('Expected a justified hold with no runnable local work');
  // Check the saved evidence conditions independently of the reported handoff.
  const copied = state?.steps?.filter(
    (row) =>
      row.status === 'waiting-for-evidence' &&
      row.action.startsWith('Check the product facts and evidence. ') &&
      row.resolvedWhen?.trim() === row.action,
  );
  if (copied?.length)
    errors.push('Copied catalogue tasks used as evidence conditions: ' + copied.length);
  return result(errors);
}

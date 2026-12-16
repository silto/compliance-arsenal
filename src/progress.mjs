import { createHash } from 'node:crypto';
import {
  closeSync,
  fchmodSync,
  fchownSync,
  fstatSync,
  fsyncSync,
  lstatSync,
  linkSync,
  mkdtempSync,
  openSync,
  readFileSync,
  renameSync,
  rmSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { compileSchema, readJson, validateRecord } from './validation.mjs';
import {
  checkOwnerFacts,
  currentOwnerFacts,
  factBinding,
  markQuestionsForReview,
} from './checkpoint-facts.mjs';
import {
  compactCheckpoint,
  expandCheckpoint,
  copiedEvidenceConditions,
  isPreparation,
  preserveWork,
  reconcileCoverage,
  requirementRevision,
  seedProgress,
  untouchedSteps,
} from './coverage.mjs';
import { availableWork, finished, projectHandoff, progressView } from './handoff.mjs';

const validateProgress = compileSchema('../schemas/project-progress.json');
const start = '<!-- compliance-arsenal:progress -->';
const end = '<!-- /compliance-arsenal:progress -->';
const dataStart = '\n<details>\n<summary>Checkpoint data</summary>\n\n' + '~~~json\n';
const dataEnd = '\n~~~\n</details>\n' + end;

const statusLabels = {
  'waiting-for-evidence': 'Waiting for evidence',
  'fix-needed': 'Fix needed',
  'retest-needed': 'Retest needed',
  declined: 'Declined',
  complete: 'Complete',
  'not-applicable': 'Does not apply',
  ready: 'To check',
  'verify-inputs': 'Verify current inputs',
  'needs-fact': 'Needs an answer',
  'needs-approval': 'Needs approval',
  approved: 'Approved to proceed',
  recheck: 'Recheck',
  'depends-on': 'Waiting for an earlier step',
};

function sha256(value) {
  return createHash('sha256').update(value).digest('hex');
}

function validateState(state, prior) {
  validateRecord(state, 'Checkpoint', validateProgress);
  const knownSteps = new Set();
  for (const step of state.steps) {
    if (knownSteps.has(step.id)) throw new Error('Checkpoint contains a duplicate step ID.');
    if (step.dependsOn.some((id) => !knownSteps.has(id)))
      throw new Error('Each dependency must name an earlier checkpoint step.');
    if (step.inputs.some((id) => !Object.hasOwn(state.inputs, id)))
      throw new Error('Each step input must name a recorded input.');
    knownSteps.add(step.id);
  }
  if (state.approvals.some(({ step }) => !knownSteps.has(step)))
    throw new Error('Each approval must name an existing step.');
  checkOwnerFacts(state, knownSteps, prior);
  for (const item of state.deliverables) {
    if (item.dependsOn?.some((id) => !knownSteps.has(id)))
      throw new Error('Each deliverable dependency must name a recorded step.');
  }
  if (new Set(state.deliverables.map((item) => item.name)).size !== state.deliverables.length)
    throw new Error('Use distinct deliverable names.');
  return state;
}

function readDocument(file) {
  try {
    const stat = lstatSync(file);
    if (!stat.isFile()) throw new Error('The progress record must be a regular Markdown file.');
    const bytes = readFileSync(file);
    const content = bytes.toString('utf8');
    if (!bytes.equals(Buffer.from(content)))
      throw new Error('The progress record must be UTF-8 Markdown.');
    return {
      content,
      revision: sha256(bytes),
      mode: stat.mode & 0o777,
      uid: stat.uid,
      gid: stat.gid,
    };
  } catch (error) {
    if (error.code === 'ENOENT') return { content: '', revision: 'missing', mode: 0o600 };
    throw error;
  }
}

function readSection(content) {
  const offset = content.indexOf(start);
  const endOffset = content.indexOf(end);
  if (offset < 0 && endOffset < 0) return { state: null };
  if (
    offset < 0 ||
    endOffset < offset ||
    content.indexOf(start, offset + start.length) >= 0 ||
    content.indexOf(end, endOffset + end.length) >= 0
  ) {
    throw new Error('The progress section is incomplete or duplicated. Review the document.');
  }
  const limit = endOffset + end.length;
  const section = content.slice(offset, limit).replaceAll('\r\n', '\n');
  const dataOffset = section.indexOf(dataStart);
  if (dataOffset < 0 || !section.endsWith(dataEnd))
    throw new Error('The progress section has no readable checkpoint data.');
  let state;
  try {
    state = JSON.parse(section.slice(dataOffset + dataStart.length, -dataEnd.length));
  } catch {
    throw new Error('The progress section contains invalid checkpoint data.');
  }
  return { offset, limit, state: validateState(expandCheckpoint(state)) };
}

function readObserved(file, state) {
  if (!file) return {};
  const observed = readJson(file === '-' ? 0 : file, 'Current inputs');
  if (!observed || typeof observed !== 'object' || Array.isArray(observed))
    throw new Error('Current inputs must be an object keyed by recorded input ID.');
  for (const [id, input] of Object.entries(observed)) {
    if (!Object.hasOwn(state.inputs, id))
      throw new Error('Each current input must name a recorded input.');
    if (input === null) continue;
    if (
      typeof input !== 'object' ||
      Array.isArray(input) ||
      Object.keys(input).length !== 2 ||
      typeof input.reference !== 'string' ||
      typeof input.revision !== 'string' ||
      !input.reference.trim() ||
      !input.revision.trim()
    ) {
      throw new Error(
        'Supply a reference and revision, or null if an input could not be verified.',
      );
    }
  }
  return observed;
}

function assessProgress(state, observed) {
  const ownerFacts = currentOwnerFacts(state, observed);
  const untouched = untouchedSteps(state);
  const known = new Map();
  const recordedSteps = new Map(state.steps.map((step) => [step.id, step]));
  const copied = isPreparation(state)
    ? copiedEvidenceConditions(state.steps, state.assessment.route)
    : new Set();
  // The product boundary has a stable ID. Stage and display scope can
  // describe changing release plans without invalidating unrelated proof.
  const { id, regulation, sourceVersion, workflow, workflowVersion } = state.assessment;
  const assessment = [id, regulation, sourceVersion, workflow, workflowVersion];
  const steps = state.steps.map((step) => {
    const dependencies = step.dependsOn.map((id) => known.get(id));
    const facts = ownerFacts.filter((fact) => fact.steps.includes(step.id));
    const inputIds = [
      ...new Set([
        ...step.inputs,
        ...facts.flatMap((fact) => fact.inputs),
        ...dependencies.flatMap((row) => row.inputs),
      ]),
    ].sort();
    const inputs = inputIds.map((id) => [
      id,
      state.inputs[id].reference,
      state.inputs[id].revision,
    ]);
    const evidenceBinding = sha256(
      JSON.stringify([
        state.version,
        assessment,
        step.id,
        requirementRevision(step.id),
        /^(scope-route|review-package|article-32-|annex-viii-)/.test(step.id)
          ? state.assessment.route
          : null,
        dependencies.map((row) => {
          const recorded = recordedSteps.get(row.id);
          return [row.binding, recorded.status, recorded.reason, recorded.reviewed];
        }),
        inputs,
        ...facts.map(factBinding),
      ]),
    );
    // A changed proposal requires new approval. Rephrasing the request
    // for evidence cannot silently refresh a stale evidence association.
    const binding = sha256(
      JSON.stringify([
        evidenceBinding,
        step.title,
        step.action,
        step.owner,
        Boolean(step.requiresApproval),
      ]),
    );
    const row = {
      id: step.id,
      title: step.title,
      recordedStatus: step.status,
      status: step.status,
      resolvedWhen: step.resolvedWhen,
      reason: step.reason,
      action: step.action,
      owner: step.owner,
      timing: step.timing,
      pendingFact: step.pendingFact,
      inputs: inputIds,
      binding,
      evidenceBinding,
    };
    known.set(step.id, row);
    const decision = state.approvals.findLast(
      (approval) => approval.step === step.id && approval.binding === binding,
    );
    const approval = decision?.decision === 'granted' ? decision : undefined;
    const changed = inputs.filter(([id, reference, revision]) => {
      const current = Object.hasOwn(observed, id) ? observed[id] : null;
      return current && (current.reference !== reference || current.revision !== revision);
    });
    const unavailable = inputIds.filter(
      (id) => !Object.hasOwn(observed, id) || observed[id] === null,
    );
    if (changed.length) row.changedInputs = changed.map(([id]) => id);
    if (unavailable.length) row.unavailableInputs = unavailable;
    const staleWait =
      Object.hasOwn(state.waitBindings ?? {}, step.id) &&
      state.waitBindings[step.id] !== evidenceBinding;
    const staleFacts = facts.filter(
      (fact) => fact.evidenceStatus === 'changed' || fact.confidence === 'disputed',
    );
    if (staleFacts.length) row.staleFacts = staleFacts.map(({ id }) => id);
    const blockedBy = dependencies
      .filter((dependency) => !finished.has(dependency.status))
      .map((row) => row.id);
    if (
      step.requiresApproval &&
      state.approvals.some((item) => item.step === step.id) &&
      (!approval || changed.length || unavailable.length || blockedBy.length || staleFacts.length)
    )
      row.staleApproval = true;
    if (blockedBy.length) {
      row.blockedBy = blockedBy;
      row.status = 'depends-on';
      row.reason = 'Resolve the earlier steps this action depends on.';
    } else if (
      step.status === 'declined' ||
      (step.requiresApproval && decision?.decision === 'revoked')
    ) {
      row.status = 'declined';
      row.action = 'Keep the affected work paused until the owner reopens the decision.';
    } else if (staleFacts.length && step.status !== 'waiting-for-fact') {
      row.status = 'recheck';
      row.reason = 'A linked owner statement is disputed or its evidence changed.';
      row.action = 'Check the source and record a correction or the specific unanswered question.';
      row.owner = 'Agent';
    } else if (changed.length || (finished.has(step.status) && step.reviewed !== binding)) {
      row.status = 'recheck';
      row.reason = changed.length
        ? 'Recorded inputs changed. Review the affected evidence before continuing.'
        : 'The reviewed scope, action or inputs changed. Review this step again.';
      row.action = 'Reconcile the affected inputs and update this step.';
      row.owner = 'Agent';
    } else if (finished.has(step.status) && (unavailable.length || !inputIds.length)) {
      row.status = 'verify-inputs';
      row.reason = 'Evidence for this completed step could not be verified.';
      row.action = 'Recover access to the affected evidence before relying on this step.';
      row.owner = 'Agent';
    } else if (finished.has(step.status)) {
      if (step.requiresApproval && !approval && step.status === 'complete') {
        row.status = 'needs-approval';
        row.reason = 'This completed action has no recorded approval for its exact scope.';
        row.action = 'Ask the owner to reconcile the completion record.';
      }
      if (step.requiresApproval && approval) row.approval = approval;
    } else if (staleWait) {
      row.status = 'recheck';
      row.reason = 'This request predates a change to its scope, owner facts or evidence.';
      row.action =
        'Review the new information. Close the supported work or narrow the remaining request.';
      row.owner = 'Agent';
    } else if (step.status === 'waiting-for-fact') {
      row.status = 'needs-fact';
    } else if (copied.has(step.id)) {
      row.status = 'recheck';
      row.owner = 'Agent';
      row.reason = 'The resolution condition repeats the original checklist instruction.';
      row.action =
        'Check available evidence. Identify the specific missing proof, who can supply it and how to verify it.';
    } else if (step.status === 'waiting-for-evidence') {
      row.status = step.status;
    } else if (unavailable.length) {
      row.status = 'verify-inputs';
      row.reason = 'Check the applicable recorded inputs before continuing.';
      row.action = 'Verify the current versions of the listed inputs.';
      row.owner = 'Agent';
    } else if (step.requiresApproval) {
      row.status = approval ? 'approved' : 'needs-approval';
      row.approval = approval;
      if (!approval) row.action = 'Ask the owner to approve this action. ' + step.action;
    } else {
      row.status = step.status === 'open' ? 'ready' : step.status;
    }
    // Keep superseded requests in the stored row for audit only. Exposing
    // them as pending in the effective handoff can provoke duplicate asks.
    if (staleWait) row.staleWait = true;
    if (row.status === 'recheck') {
      delete row.pendingFact;
      delete row.resolvedWhen;
    }
    if (row.status === 'ready' && !facts.length && untouched.has(step.id)) row.unassessed = true;
    return row;
  });
  markQuestionsForReview(
    ownerFacts,
    new Set(steps.filter((row) => finished.has(row.status)).map((row) => row.id)),
  );
  const open = steps.filter((row) => !finished.has(row.status));
  const next = availableWork(open)[0] ?? open[0] ?? null;
  return { next, steps, ownerFacts };
}

// Keep unresolved questions linked to the evidence that prompted them.
// Only an explicit acknowledgement of the current binding renews a wait.
function recordWaitBindings(state, prior, renew = {}) {
  if (!renew || typeof renew !== 'object' || Array.isArray(renew))
    throw new Error('Supply named wait bindings to renew.');
  const pending = new Set(Object.keys(renew));
  const waits = new Map();
  delete state.waitBindings;
  const { steps } = assessProgress(state, state.inputs);
  for (const row of steps) {
    if (!['waiting-for-fact', 'waiting-for-evidence'].includes(row.recordedStatus)) continue;
    const existing = Object.hasOwn(prior?.waitBindings ?? {}, row.id) && prior.waitBindings[row.id];
    const renewing = pending.delete(row.id);
    if (renewing && (!existing || renew[row.id] !== row.evidenceBinding))
      throw new Error('Recheck the current evidence before renewing this request.');
    waits.set(row.id, renewing ? row.evidenceBinding : existing || row.evidenceBinding);
  }
  if (pending.size) throw new Error('Only existing evidence or fact requests can be renewed.');
  if (waits.size) state.waitBindings = Object.fromEntries(waits);
}

function text(value) {
  return value.replace(
    /[&<>"'\\[\]*_~\x60|!]/g,
    (character) => '&#' + character.charCodeAt(0) + ';',
  );
}

function renderSection(state, { next, steps, ownerFacts }, coverage) {
  const { assessment, deliverables, publication } = state;
  // A handover is a return point. The full register stays searchable in
  // the same atomic record via progress-read.
  const settled = steps.filter((step) => finished.has(step.status));
  const pending = steps.filter((step) => !finished.has(step.status));
  const available = availableWork(pending).length;
  const focus = [
    ...new Set([
      ...(next ? [next] : []),
      ...pending
        .filter((step) => ['needs-fact', 'needs-approval', 'declined'].includes(step.status))
        .slice(0, 3),
      ...settled.slice(-2),
    ]),
  ];
  const entries = [
    start,
    '## CRA Compliance progress',
    '',
    '**Scope** · ' + text(assessment.scope),
    '',
    '**Current work** · ' + text(assessment.stage),
    '',
    '**Next** · ' +
      (next
        ? text(next.owner) + ' · ' + text(next.action) + ' ' + text(next.reason)
        : 'All recorded steps have a disposition. Check requirement coverage before closeout.'),
    '',
    '**Checks** · ' +
      settled.length +
      ' resolved or excluded · ' +
      (available - coverage.unassessed.length) +
      ' active · ' +
      (pending.length - available) +
      ' blocked' +
      (coverage.scope === 'preparation'
        ? ' · ' +
          coverage.unassessed.length +
          ' unassessed · ' +
          coverage.missing.length +
          ' absent from the register · ' +
          coverage.unsupported.length +
          ' unsupported conclusions' +
          (coverage.catalogueChanged ? ' · Reconcile catalogue' : '')
        : ' · Targeted review only'),
    '',
    ...focus.map((row) => {
      const lines = [
        '- ' +
          (finished.has(row.status) ? '[x]' : '[ ]') +
          ' **' +
          text(row.title) +
          '** · ' +
          (row.unassessed ? 'Unassessed' : statusLabels[row.status]) +
          (row === next ? '' : '. ' + text(row.reason)),
      ];
      if (row.pendingFact && row.status === 'needs-fact') {
        lines.push('  - Open question · ' + text(row.pendingFact.question));
        lines.push('  - Source · ' + text(row.pendingFact.source));
      }
      if (row.resolvedWhen) lines.push('  - Resolve when · ' + text(row.resolvedWhen));
      if (row.approval)
        lines.push('  - Approval · ' + text(row.approval.by) + ' · ' + row.approval.at);
      if (row.timing && !finished.has(row.status)) lines.push('  - Timing · ' + text(row.timing));
      return lines.join('\n');
    }),
    '',
    ...ownerFacts
      .slice(-4)
      .flatMap((fact) => [
        '**' + text(fact.scope) + '** · ' + text(fact.statement),
        'Source · ' +
          text(fact.source) +
          ' (' +
          fact.confidence +
          ', evidence ' +
          fact.evidenceStatus +
          ')',
        ...fact.unresolved.map(
          (question) =>
            (fact.needsReconciliation
              ? '- Check against the completed review · '
              : '- Still unknown · ') + text(question),
        ),
        '',
      ]),
    ...(ownerFacts.length > 4 ? ['Other owner answers remain in the assessment record.', ''] : []),
    '### Deliverables and publication',
    '',
    ...deliverables.map(({ name, status, reference, issueTrigger, dependsOn }) => {
      const verified =
        status !== 'complete' ||
        (dependsOn?.length && dependsOn.every((id) => settled.some((row) => row.id === id)));
      return (
        '- **' +
        text(name) +
        '** · ' +
        (verified ? status.replaceAll('-', ' ') : 'verify scope') +
        (reference ? ' · ' + text(reference) : '') +
        (issueTrigger ? '. Formal issue trigger · ' + text(issueTrigger) : '')
      );
    }),
    '- **Publication** · ' +
      publication.status +
      (publication.reference ? ' · ' + text(publication.reference) : ''),
    '',
    'The detailed assessment is saved below. Recheck current evidence before acting. This record never authorizes release.',
    '',
  ];
  // Escape HTML delimiters even inside JSON strings so data cannot close the details block.
  const data = JSON.stringify(compactCheckpoint(state))
    .replaceAll('<', '\\u003c')
    .replaceAll('>', '\\u003e');
  return entries.join('\n') + dataStart + data + dataEnd;
}

export function readProgress(file, observations, options = {}) {
  const { content, revision } = readDocument(resolve(file));
  const { state } = readSection(content);
  if (!state && observations) throw new Error('Save a checkpoint before checking current inputs.');
  const progress = state
    ? assessProgress(state, readObserved(observations, state))
    : { next: null, steps: [] };
  if (!state) return progressView({ revision, state, ...progress }, options);
  const coverage = reconcileCoverage(state, progress.steps);
  const handoff = projectHandoff(state, progress.steps, coverage, options, progress.ownerFacts);
  return progressView({ revision, state, ...progress, coverage, handoff }, options);
}

// Share the evidence reference, never a disposition. Expand to ordinary
// changes so revisions, approvals and review bindings remain per step.
function linkEvidence(prior, { sharedInputs, steps }) {
  if (
    !Array.isArray(sharedInputs) ||
    !sharedInputs.length ||
    new Set(sharedInputs).size !== sharedInputs.length ||
    !Array.isArray(steps) ||
    steps.length < 2
  )
    throw new Error('Supply distinct shared input IDs and at least two checks.');
  const reasons = new Set();
  return steps.map((step) => {
    const previous = prior.steps.find(({ id }) => id === step?.id);
    if (!previous || 'inputs' in step || 'dependsOn' in step)
      throw new Error(
        'Share evidence across existing checks without replacing inputs or dependencies.',
      );
    const reason =
      typeof step.reason === 'string' && step.reason.trim().replace(/\s+/gu, ' ').toLowerCase();
    if (!step.status || !reason || reasons.has(reason))
      throw new Error('Explain the status and distinct finding for each check sharing evidence.');
    reasons.add(reason);
    if (previous.status === 'declined' && step.status !== 'declined')
      throw new Error('Reopen declined work separately with the owner before sharing evidence.');
    if (finished.has(step.status) && !step.reviewed)
      throw new Error(
        'Review the current evidence binding separately for each completed or excluded check.',
      );
    return { ...step, inputs: [...new Set([...previous.inputs, ...sharedInputs])] };
  });
}

// Merge only named step fields and replace whole deliverables. Validate the
// resulting graph under the same lock as the revision check and atomic write.
function patchProgress(prior, patch) {
  if (
    !prior ||
    !patch ||
    typeof patch !== 'object' ||
    Array.isArray(patch) ||
    !Object.keys(patch).length ||
    Object.keys(patch).some(
      (key) =>
        ![
          'scope',
          'renewWaits',
          'stage',
          'inputs',
          'sharedInputs',
          'steps',
          'deliverables',
          'approvals',
          'publication',
          'ownerFacts',
        ].includes(key),
    )
  )
    throw new Error('Supply only named changes to an existing checkpoint.');
  const state = structuredClone(prior);
  if ('sharedInputs' in patch) patch = { ...patch, steps: linkEvidence(prior, patch) };
  for (const [field, key] of [
    ['steps', 'id'],
    ['deliverables', 'name'],
  ]) {
    if (!Object.hasOwn(patch, field)) continue;
    const changes = patch[field];
    if (
      !Array.isArray(changes) ||
      changes.some((item) => !item || typeof item[key] !== 'string') ||
      new Set(changes.map((item) => item[key])).size !== changes.length
    )
      throw new Error('Supply distinct rows for each patch.');
    for (const item of changes) {
      const index = state[field].findIndex((row) => row[key] === item[key]);
      if (index === -1) state[field].push(item);
      else if (field === 'steps') {
        const previous = state.steps[index];
        // Never carry a disposition or pending request across a change
        // of status. Preserve dependencies and approval requirements.
        if (item.status && item.status !== previous.status) {
          delete previous.reviewed;
          delete previous.resolvedWhen;
          delete previous.pendingFact;
        }
        state.steps[index] = { ...previous, ...item };
      } else state[field][index] = item;
    }
  }
  if ('scope' in patch) state.assessment.scope = patch.scope;
  if ('stage' in patch) state.assessment.stage = patch.stage;
  if ('publication' in patch) state.publication = patch.publication;
  if ('inputs' in patch) {
    if (!patch.inputs || typeof patch.inputs !== 'object' || Array.isArray(patch.inputs))
      throw new Error('Supply named inputs.');
    state.inputs = { ...state.inputs, ...patch.inputs };
  }
  if ('approvals' in patch) {
    if (!Array.isArray(patch.approvals)) throw new Error('Supply an array of approval receipts.');
    state.approvals.push(...patch.approvals);
  }
  if ('ownerFacts' in patch) {
    if (!Array.isArray(patch.ownerFacts)) throw new Error('Supply an array of owner facts.');
    state.ownerFacts = [...(state.ownerFacts ?? []), ...patch.ownerFacts];
  }
  return state;
}

export function saveProgress(file, input, revision, options = {}) {
  const path = resolve(file);
  const data = readJson(input === '-' ? 0 : input, 'Checkpoint');
  const lock = path + '.compliance-arsenal.lock';
  let lockHandle;
  try {
    lockHandle = openSync(lock, 'wx', 0o600);
  } catch (error) {
    if (error.code === 'EEXIST')
      throw new Error('The progress record is locked by another save. Reload before retrying.');
    throw error;
  }
  let temporary;
  try {
    const current = readDocument(path);
    if (current.revision !== revision)
      throw new Error('The progress record changed. Reload and reconcile before saving.');
    const { offset, limit, state: prior } = readSection(current.content);
    const state = options.patch ? patchProgress(prior, data) : data;
    if (options.seed) seedProgress(state, options.route);
    validateState(state, prior);
    if (
      prior &&
      !options.seed &&
      (prior.assessment.route !== state.assessment.route ||
        prior.assessment.catalogue !== state.assessment.catalogue)
    )
      throw new Error('Review the scope change and explicitly seed the reconciled catalogue.');
    preserveWork(prior, state);
    if (prior && prior.assessment.id !== state.assessment.id)
      throw new Error('The progress record belongs to a different assessment.');
    recordWaitBindings(state, prior, options.patch ? data.renewWaits : undefined);
    const progress = assessProgress(state, state.inputs);
    const coverage = reconcileCoverage(state, progress.steps);
    const newline = current.content.includes('\r\n') ? '\r\n' : '\n';
    const section = renderSection(state, progress, coverage).replaceAll('\n', newline);
    const content = prior
      ? current.content.slice(0, offset) + section + current.content.slice(limit)
      : current.content + (current.content ? newline + newline : '') + section + newline;
    temporary = mkdtempSync(join(dirname(path), '.arsenal-progress-'));
    const pending = join(temporary, 'checkpoint.md');
    const handle = openSync(pending, 'wx', current.mode);
    try {
      writeFileSync(handle, content);
      if (current.revision !== 'missing' && process.platform !== 'win32') {
        const owner = fstatSync(handle);
        if (owner.uid !== current.uid || owner.gid !== current.gid)
          fchownSync(handle, current.uid, current.gid);
        fchmodSync(handle, current.mode);
      }
      fsyncSync(handle);
    } finally {
      closeSync(handle);
    }
    if (revision === 'missing') {
      try {
        linkSync(pending, path);
      } catch (error) {
        if (error.code === 'EEXIST')
          throw new Error('The progress record changed. Reload and reconcile before saving.');
        throw error;
      }
    } else {
      // Check again for editors outside the CLI that do not honor the lock.
      const latest = readDocument(path);
      if (
        latest.revision !== revision ||
        latest.mode !== current.mode ||
        latest.uid !== current.uid ||
        latest.gid !== current.gid
      )
        throw new Error('The progress record changed. Reload and reconcile before saving.');
      renameSync(pending, path);
    }
    return {
      revision: sha256(content),
      missing: coverage.missing,
      unsupported: coverage.unsupported,
      catalogueChanged: coverage.catalogueChanged,
      readbackRequired: true,
    };
  } finally {
    try {
      if (temporary) rmSync(temporary, { recursive: true, force: true });
    } finally {
      closeSync(lockHandle);
      unlinkSync(lock);
    }
  }
}

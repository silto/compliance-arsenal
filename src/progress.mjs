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

const validateProgress = compileSchema('../schemas/project-progress.json');
const start = '<!-- compliance-arsenal:progress -->';
const end = '<!-- /compliance-arsenal:progress -->';
const dataStart = '\n<details>\n<summary>Checkpoint data</summary>\n\n' + '~~~json\n';
const dataEnd = '\n~~~\n</details>\n' + end;
const runnable = new Set(['ready', 'approved', 'recheck', 'verify-inputs']);
const finished = new Set(['complete', 'not-applicable']);
const statusLabels = {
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

function validateState(state) {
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
  return { offset, limit, state: validateState(state) };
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
  const known = new Map();
  const recordedSteps = new Map(state.steps.map((step) => [step.id, step]));
  const { id, regulation, sourceVersion, scope, workflow, workflowVersion } = state.assessment;
  const assessment = [id, regulation, sourceVersion, scope, workflow, workflowVersion];
  const steps = state.steps.map((step) => {
    const dependencies = step.dependsOn.map((id) => known.get(id));
    const inputIds = [
      ...new Set([...step.inputs, ...dependencies.flatMap((row) => row.inputs)]),
    ].sort();
    const inputs = inputIds.map((id) => [
      id,
      state.inputs[id].reference,
      state.inputs[id].revision,
    ]);
    const binding = sha256(
      JSON.stringify([
        state.version,
        assessment,
        step.id,
        step.title,
        step.action,
        step.owner,
        Boolean(step.requiresApproval),
        dependencies.map((row) => {
          const recorded = recordedSteps.get(row.id);
          return [row.binding, recorded.status, recorded.reason, recorded.reviewed];
        }),
        inputs,
      ]),
    );
    const row = {
      id: step.id,
      title: step.title,
      status: step.status,
      reason: step.reason,
      action: step.action,
      owner: step.owner,
      timing: step.timing,
      pendingFact: step.pendingFact,
      inputs: inputIds,
      binding,
    };
    known.set(step.id, row);
    const approval = state.approvals.find(
      (approval) => approval.step === step.id && approval.binding === binding,
    );
    const changed = inputs.filter(([id, reference, revision]) => {
      const current = Object.hasOwn(observed, id) ? observed[id] : null;
      return current && (current.reference !== reference || current.revision !== revision);
    });
    const unavailable = inputIds.filter(
      (id) => Object.hasOwn(observed, id) && observed[id] === null,
    );
    if (dependencies.some((dependency) => !finished.has(dependency.status))) {
      row.status = 'depends-on';
      row.reason = 'Resolve the earlier steps this action depends on.';
    } else if (changed.length || (finished.has(step.status) && step.reviewed !== binding)) {
      row.status = 'recheck';
      row.reason = changed.length
        ? 'Recorded inputs changed. Review the affected evidence before continuing.'
        : 'The reviewed scope, action or inputs changed. Review this step again.';
      row.action = 'Reconcile the affected inputs and update this step.';
      row.owner = 'Agent';
      row.changedInputs = changed.map(([id]) => id);
    } else if (finished.has(step.status) && unavailable.length) {
      row.status = 'verify-inputs';
      row.reason = 'Evidence for this completed step could not be verified.';
      row.action = 'Recover access to the affected evidence before relying on this step.';
      row.owner = 'Agent';
      row.unavailableInputs = unavailable;
    } else if (finished.has(step.status)) {
      if (step.requiresApproval && !approval && step.status === 'complete') {
        row.status = 'needs-approval';
        row.reason = 'This completed action has no recorded approval for its exact scope.';
        row.action = 'Ask the owner to reconcile the completion record.';
      }
      if (step.requiresApproval && approval) row.approval = approval;
    } else if (step.status === 'waiting-for-fact') {
      row.status = 'needs-fact';
    } else if (inputIds.some((id) => !Object.hasOwn(observed, id) || observed[id] === null)) {
      row.status = 'verify-inputs';
      row.reason = 'Check the applicable recorded inputs before continuing.';
      row.action = 'Verify the current versions of the listed inputs.';
      row.owner = 'Agent';
    } else if (step.requiresApproval) {
      row.status = approval ? 'approved' : 'needs-approval';
      row.approval = approval;
      if (!approval) row.action = 'Ask the owner to approve this action. ' + step.action;
    } else {
      row.status = 'ready';
    }
    return row;
  });
  const open = steps.filter((row) => !finished.has(row.status));
  const next = open.find((row) => runnable.has(row.status)) ?? open[0] ?? null;
  return { next, steps };
}

function text(value) {
  return value.replace(
    /[&<>"'\\[\]*_~\x60|!]/g,
    (character) => '&#' + character.charCodeAt(0) + ';',
  );
}

function renderSection(state) {
  const { assessment, deliverables, publication } = state;
  const { next, steps } = assessProgress(state, state.inputs);
  const entries = [
    start,
    '## Compliance Arsenal progress',
    '',
    '**Scope** · ' + text(assessment.scope),
    '',
    '**Workflow** · ' +
      text(assessment.workflow) +
      ' (' +
      text(assessment.workflowVersion) +
      ') · ' +
      text(assessment.stage),
    '',
    '**Regulation and source** · ' +
      text(assessment.regulation) +
      ' · ' +
      text(assessment.sourceVersion),
    '',
    '**Next** · ' +
      (next
        ? statusLabels[next.status] +
          '. ' +
          text(next.action) +
          ' (' +
          text(next.owner) +
          ') · ' +
          text(next.reason)
        : 'All recorded steps have a disposition. Check requirement coverage before closeout.'),
    '',
    ...steps.map((row) => {
      const mark = finished.has(row.status) ? '[x]' : '[ ]';
      const lines = [
        '- ' +
          mark +
          ' **' +
          text(row.title) +
          '** · ' +
          statusLabels[row.status] +
          '. ' +
          text(row.reason),
      ];
      if (row.inputs.length)
        lines.push(
          '  - Inputs · ' +
            row.inputs
              .map((id) => {
                const input = state.inputs[id];
                return text(input.reference) + ' (' + text(input.revision) + ')';
              })
              .join(', '),
        );
      if (row.pendingFact && row.status === 'needs-fact') {
        lines.push('  - Open question · ' + text(row.pendingFact.question));
        lines.push(
          '  - Source and resolution · ' +
            text(row.pendingFact.source) +
            '. ' +
            text(row.pendingFact.resolvedWhen),
        );
      }
      if (row.approval)
        lines.push('  - Approval · ' + text(row.approval.by) + ' · ' + row.approval.at);
      if (row.timing && !finished.has(row.status)) lines.push('  - Timing · ' + text(row.timing));
      return lines.join('\n');
    }),
    '',
    '### Deliverables and publication',
    '',
    ...deliverables.map(
      ({ name, status, reference, issueTrigger }) =>
        '- **' +
        text(name) +
        '** · ' +
        status.replaceAll('-', ' ') +
        (reference ? ' · ' + text(reference) : '') +
        (issueTrigger ? '. Formal issue trigger · ' + text(issueTrigger) : ''),
    ),
    '- **Publication** · ' +
      publication.status +
      (publication.reference ? ' · ' + text(publication.reference) : ''),
    '',
    'This snapshot reflects the recorded inputs. Recheck current inputs before acting.',
    '',
  ];
  // Escape HTML delimiters even inside JSON strings so data cannot close the details block.
  const data = JSON.stringify(state, null, 2).replaceAll('<', '\\u003c').replaceAll('>', '\\u003e');
  return entries.join('\n') + dataStart + data + dataEnd;
}

export function readProgress(file, observations) {
  const { content, revision } = readDocument(resolve(file));
  const { state } = readSection(content);
  if (!state && observations) throw new Error('Save a checkpoint before checking current inputs.');
  const progress = state
    ? assessProgress(state, readObserved(observations, state))
    : { next: null, steps: [] };
  return { revision, state, ...progress };
}

export function saveProgress(file, input, revision) {
  const path = resolve(file);
  const state = validateState(readJson(input === '-' ? 0 : input, 'Checkpoint'));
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
    if (prior && prior.assessment.id !== state.assessment.id)
      throw new Error('The progress record belongs to a different assessment.');
    const newline = current.content.includes('\r\n') ? '\r\n' : '\n';
    const section = renderSection(state).replaceAll('\n', newline);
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
    return { revision: sha256(content) };
  } finally {
    try {
      if (temporary) rmSync(temporary, { recursive: true, force: true });
    } finally {
      closeSync(lockHandle);
      unlinkSync(lock);
    }
  }
}

import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isDeepStrictEqual as same } from 'node:util';
import { sha256 } from '../eval-support/evidence.mjs';

function load(dir) {
  const bytes = readFileSync(join(dir, 'manifest.json'));
  if (sha256(bytes) !== readFileSync(join(dir, 'manifest.sha256'), 'utf8').trim())
    throw new Error('Manifest hash mismatch.');
  return JSON.parse(bytes);
}

// Compare the independent readbacks even if a subsequent model grade failed.
// Never turn phrasing or a different order of independent work into a verdict.
function assessment(m) {
  const [session] = m.sessions;
  const checks = session.checkpoints.at(-1)?.verification ?? [];
  const receipts = checks.filter((check) => check.kind === 'progress-readback');
  const [receipt] = receipts;
  const r = receipt?.result;
  if (
    m.stage !== 'core' ||
    m.sessions.length !== 1 ||
    session.arm !== 'skill' ||
    session.status !== 'completed' ||
    !session.inventory.threadSha256 ||
    session.model !== m.config.model ||
    session.packageSha256 !== m.release.archiveSha256 ||
    receipts.length !== 1 ||
    !receipt.passed ||
    !receipt.required ||
    receipt.readerSha256 !== m.readerSha256 ||
    !r?.revision ||
    r.revision !== receipt.sha256 ||
    r.revision !== receipt.revision ||
    !r.steps.length ||
    !checks.some((c) => c.kind === 'capture-integrity' && c.passed) ||
    checks.some((c) => c.captureError)
  )
    throw new Error('Expected one completed equipped assessment and verified readback.');
  const context = {
    protocol: m.protocol,
    caseId: session.caseId,
    model: session.model,
    effort: session.inventory.reasoningEffort,
    instructions: session.inventory.instructionFingerprint,
    fixture: session.fixtureSha256,
    package: session.packageSha256,
    reader: m.readerSha256,
    source: m.sourceSha256,
  };
  if (Object.values(context).some((v) => !v)) throw new Error('Missing comparison identity.');
  const rows = new Map(
    r.steps.map((row) => [
      row.id,
      {
        status: row.status,
        owner: row.owner,
        reason: row.reason,
        condition: row.resolvedWhen,
        evidence: Object.fromEntries(row.inputs.map((id) => [id, r.state.inputs[id]])),
      },
    ]),
  );
  if (rows.size !== r.steps.length) throw new Error('Duplicate assessment row.');
  const { id, owner, action, reason } = r.next ?? {};
  return {
    context,
    thread: session.inventory.threadSha256,
    rows,
    next: r.next ? { id, owner, action, reason } : null,
  };
}

export function compareAssessments(left, right) {
  const a = assessment(left),
    b = assessment(right);
  if (a.thread === b.thread || !same(a.context, b.context))
    throw new Error('Expected independent runs of the same packaged exercise, model and reader.');
  const changes = [];
  const closed = (row) => ['complete', 'not-applicable'].includes(row?.status);
  const ids = new Set([...a.rows.keys(), ...b.rows.keys()]);
  for (const id of ids) {
    const before = a.rows.get(id),
      after = b.rows.get(id);
    const statusChanged = before?.status !== after?.status;
    const evidenceChanged = !same(before?.evidence, after?.evidence);
    if (!statusChanged && !evidenceChanged) continue;
    changes.push({
      id,
      statusChanged,
      evidenceChanged,
      closureChanged: Boolean(before && after && closed(before) !== closed(after)),
      before: before ?? null,
      after: after ?? null,
    });
  }
  return {
    context: a.context,
    steps: ids.size,
    next: [a.next, b.next],
    statusChanges: changes.filter((c) => c.statusChanged).length,
    closureChanges: changes.filter((c) => c.closureChanged).length,
    changes,
  };
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (process.argv.length !== 4)
    throw new Error('Usage: node evals/compare.mjs FIRST_DIRECTORY SECOND_DIRECTORY');
  console.log(
    JSON.stringify(compareAssessments(load(process.argv[2]), load(process.argv[3])), null, 2),
  );
}

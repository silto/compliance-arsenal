import { createHash } from 'node:crypto';
import {
  closeSync,
  constants,
  fstatSync,
  openSync,
  readFileSync,
  readSync,
  realpathSync,
} from 'node:fs';
import { dirname, isAbsolute, relative, resolve, sep, win32 } from 'node:path';
import Ajv from 'ajv';

const utcTimestamp = /^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2})(\.\d{1,3})?(?:Z|\+00:00)$/;
const ajv = new Ajv({ allErrors: true });

ajv.addFormat('iso-date', (value) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(value);
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
});

ajv.addFormat('utc-timestamp', (value) => {
  const parts = utcTimestamp.exec(value);
  if (!parts) return false;
  const [, wholeSeconds, fraction = '.0'] = parts;
  const normalized = wholeSeconds + fraction.padEnd(4, '0') + 'Z';
  const epoch = Date.parse(normalized);
  return Number.isFinite(epoch) && new Date(epoch).toISOString() === normalized;
});

export function compileSchema(file) {
  const schema = JSON.parse(readFileSync(new URL(file, import.meta.url), 'utf8'));
  return ajv.compile(schema);
}

const validateProfile = compileSchema('../schemas/article-14-profile.json');
const validateCase = compileSchema('../schemas/article-14-case.json');

export const triggers = ['severeIncident', 'activelyExploitedVulnerability'];
export const stages = ['earlyWarning', 'followUp', 'finalReport'];

export function readJson(file, label) {
  let record;
  try {
    record = JSON.parse(readFileSync(file, 'utf8'));
  } catch (error) {
    // JSON parser diagnostics can contain excerpts of private input.
    const reason =
      error instanceof SyntaxError ? 'invalid JSON' : (error.code ?? 'file unavailable');
    throw new Error(`${label}: ${reason}`);
  }
  return record;
}

export function validateRecord(record, label, validate) {
  if (!validate(record)) {
    const issues = validate.errors.map(
      (error) =>
        `${error.instancePath || '/'} ${error.message}${error.params.missingProperty ? ` (${error.params.missingProperty})` : ''}`,
    );
    throw new Error(`${label}: ${issues.join('; ')}`);
  }
  return record;
}

export function loadRecord(file, label, validate) {
  return validateRecord(readJson(file, label), label, validate);
}

function indexRecords(records, label) {
  const index = new Map();
  for (const record of records) {
    if (index.has(record.id)) throw new Error(`Duplicate ${label} ID: ${record.id}`);
    index.set(record.id, record);
  }
  return index;
}

function requireReference(index, id, context) {
  if (id !== undefined && !index.has(id)) throw new Error(`${context}: unknown reference ${id}`);
}

export function loadProfile(file) {
  const profile = loadRecord(file, 'Product profile', validateProfile);
  return { profile, releases: indexRecords(profile.product.releases, 'release') };
}

export function loadInputs(profileFile, caseFile) {
  const { profile, releases } = loadProfile(profileFile);
  const incident = loadRecord(caseFile, 'Case', validateCase);

  if (profile.product.id !== incident.productId)
    throw new Error('Case product ID does not match the profile');
  if (
    incident.firstReviewedAt &&
    Date.parse(incident.firstReviewedAt) < Date.parse(incident.firstSignalAt)
  ) {
    throw new Error('Case firstReviewedAt precedes firstSignalAt');
  }

  const evidenceById = indexRecords(incident.evidence, 'evidence');
  const affected = new Set(incident.affectedReleaseIds);
  for (const releaseId of affected) requireReference(releases, releaseId, 'Affected release');
  for (const item of incident.evidence) {
    requireReference(releases, item.releaseId, `Evidence ${item.id} release`);
    if (item.releaseId && !affected.has(item.releaseId)) {
      throw new Error(
        `Evidence ${item.id} refers to release ${item.releaseId}, which is not an affected release`,
      );
    }
  }
  for (const trigger of triggers) {
    for (const evidenceId of incident.assessments[trigger].evidenceIds) {
      requireReference(evidenceById, evidenceId, `Assessment ${trigger} evidence`);
    }
    for (const stage of stages) {
      requireReference(
        evidenceById,
        incident.actions?.[trigger]?.[stage]?.receiptEvidenceId,
        `${trigger} ${stage} receipt`,
      );
    }
  }
  requireReference(
    evidenceById,
    incident.userCommunication?.evidenceId,
    'User communication evidence',
  );

  return {
    profile,
    incident,
    evidenceById,
    affectedReleases: incident.affectedReleaseIds.map((id) => releases.get(id)),
    caseDirectory: realpathSync(dirname(resolve(caseFile))),
  };
}

function insideDirectory(directory, file) {
  const remainder = relative(directory, file);
  return (
    remainder !== '' &&
    !isAbsolute(remainder) &&
    remainder !== '..' &&
    !remainder.startsWith(`..${sep}`)
  );
}

function artifactLocation(directory, artifactPath, directoryLabel) {
  if (
    isAbsolute(artifactPath) ||
    win32.isAbsolute(artifactPath) ||
    /[:\\\u0000-\u001f]/.test(artifactPath) ||
    artifactPath.split('/').includes('..')
  ) {
    throw new Error(`Artifact path must be a relative file inside the ${directoryLabel}`);
  }

  // Resolve existing ancestors too, so a missing file under an escaping link is invalid.
  let current = directory;
  try {
    for (const part of artifactPath.split('/').filter((name) => name && name !== '.')) {
      current = realpathSync(resolve(current, part));
      if (!insideDirectory(directory, current))
        throw new Error(`Artifact resolves outside the ${directoryLabel}`);
    }
  } catch (error) {
    if (error.code === 'ENOENT' || error.code === 'ENOTDIR') return null;
    if (error.code) throw new Error(`Artifact path could not be resolved (${error.code})`);
    throw error;
  }
  if (!insideDirectory(directory, current))
    throw new Error(`Artifact path must name a file inside the ${directoryLabel}`);
  return current;
}

export function verifyArtifact(directory, artifact, directoryLabel = 'case directory') {
  if (!artifact) return null;
  const location = artifactLocation(directory, artifact.path, directoryLabel);
  if (!location) return 'missing';

  let descriptor;
  try {
    descriptor = openSync(
      location,
      constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK,
    );
    if (!fstatSync(descriptor).isFile()) return 'not-regular-file';
    if (!artifact.sha256) return 'hash-missing';
    const hash = createHash('sha256');
    const buffer = Buffer.alloc(64 * 1024);
    let bytesRead;
    while ((bytesRead = readSync(descriptor, buffer, 0, buffer.length, null)) !== 0) {
      hash.update(buffer.subarray(0, bytesRead));
    }
    return hash.digest('hex') === artifact.sha256.toLowerCase() ? 'verified' : 'hash-mismatch';
  } catch (error) {
    if (error.code === 'ELOOP')
      throw new Error('Artifact changed to a symbolic link during validation');
    if (error.code === 'ENOENT') return 'missing';
    return 'unavailable';
  } finally {
    if (descriptor !== undefined) closeSync(descriptor);
  }
}

// Intake can precede both the profile and a known signal time. Reuse the
// existing field validators, without manufacturing dates or identity values.
const intakeSchema = readJson(
  new URL('../schemas/article-14-case.json', import.meta.url),
  'Case schema',
);
delete intakeSchema.$id;
intakeSchema.required = ['mode', 'summary'];
delete intakeSchema.properties.assessments.required;
intakeSchema.properties.reviewer = { $ref: '#/definitions/text' };
intakeSchema.properties.returnPoint = { $ref: '#/definitions/text' };
intakeSchema.properties.drafts = { $ref: '#/definitions/references' };
const validateIntake = ajv.compile(intakeSchema);
const validateTime = ajv.compile({ type: 'string', format: 'utc-timestamp' });

export function loadIntake(file, asOf) {
  validateRecord(asOf, 'Current time', validateTime);
  const input = loadRecord(file === '-' ? 0 : file, 'Intake', validateIntake);
  const incident = { evidence: [], affectedReleaseIds: [], ...input };
  const evidenceById = indexRecords(incident.evidence, 'evidence');
  const current = Date.parse(asOf);
  const checkTime = (time) => {
    if (time && Date.parse(time) > current)
      throw new Error('Recorded event is later than the intake time.');
  };
  checkTime(incident.firstSignalAt);
  checkTime(incident.firstReviewedAt);
  checkTime(incident.approval?.at);
  if (Date.parse(incident.firstReviewedAt) < Date.parse(incident.firstSignalAt))
    throw new Error('First review precedes the recorded first signal.');
  if (incident.evidence.some((item) => item.artifact))
    throw new Error(
      'Use private evidence references for partial intake. Verify artifacts with the approved profile and case.',
    );
  incident.assessments ??= {};
  for (const trigger of triggers) {
    const assessment = (incident.assessments[trigger] ??= {
      status: 'under-assessment',
      reason: 'No decision recorded.',
      evidenceIds: [],
    });
    checkTime(assessment.awarenessAt);
    for (const id of assessment.evidenceIds) requireReference(evidenceById, id, 'Assessment');
    const actions = incident.actions?.[trigger];
    checkTime(actions?.mitigationAvailableAt);
    for (const stage of stages) {
      checkTime(actions?.[stage]?.submittedAt);
      requireReference(evidenceById, actions?.[stage]?.receiptEvidenceId, 'Submission');
    }
  }
  requireReference(evidenceById, incident.userCommunication?.evidenceId, 'User communication');
  return { incident, evidenceById, asOf };
}

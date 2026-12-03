import { realpathSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { compileSchema, loadRecord, verifyArtifact } from './validation.mjs';

const validateRelease = compileSchema('../schemas/release-record.json');
const buildFields = ['applicationId', 'version', 'number'];

const fileMessages = {
  verified: 'The file matches its recorded SHA-256 fingerprint.',
  missing: 'The file could not be found in the release record directory.',
  'not-regular-file': 'The path must name an individual file.',
  'hash-missing': 'The file needs a SHA-256 fingerprint.',
  'hash-mismatch': 'The file differs from the one identified by the recorded fingerprint.',
  unavailable: 'The file could not be read.',
};

const fileActions = {
  missing: 'Locate the original file and check the path in the record.',
  'not-regular-file': 'Select an individual file and record its fingerprint.',
  'hash-missing': 'Record the fingerprint from the build or from the original evidence file.',
  'hash-mismatch':
    'Find the file captured for this build or investigate why it changed before updating the fingerprint.',
  unavailable: 'Check the file permissions and make sure the evidence is available locally.',
};

export function checkRelease(recordFile) {
  const record = loadRecord(recordFile, 'Release record', validateRelease);
  const directory = realpathSync(dirname(resolve(recordFile)));
  const checks = [];
  const nextActions = [];

  function checkFile(target, file) {
    const status = verifyArtifact(directory, file, 'release record directory');
    checks.push({
      target,
      status: status === 'verified' ? 'passed' : 'failed',
      message: fileMessages[status],
    });
    if (status !== 'verified') nextActions.push({ target, message: fileActions[status] });
    return { ...file, status };
  }

  const artifact = checkFile('Build artifact', record.artifact);
  const inventories = record.inventories.map((inventory) => ({
    ...inventory,
    file: checkFile(`Inventory "${inventory.label}"`, inventory.file),
  }));
  const { build, channel, platform, productId, source } = record;

  if (source.status === 'recorded') {
    checks.push({
      target: 'Source revision',
      status: 'recorded',
      message: 'A source revision was recorded for this build.',
    });
  } else {
    const message =
      source.status === 'candidate'
        ? 'The listed revision is a candidate for this build. Its link to the artifact is unconfirmed.'
        : 'The source revision for this build is unknown.';
    checks.push({ target: 'Source revision', status: 'pending', message });
    nextActions.push({
      target: 'Source revision',
      message: 'Look for the source revision in the build log or release system.',
    });
  }

  let distribution = { status: 'pending' };
  if (record.distribution) {
    const { build: distributionBuild } = record.distribution;
    const differences = buildFields.filter((field) => build[field] !== distributionBuild[field]);
    checks.push({
      target: 'Distribution build identity',
      status: differences.length ? 'failed' : 'passed',
      message: differences.length
        ? `The recorded distribution build differs in these fields (${differences.join(', ')}).`
        : 'The recorded application ID, version, and build number agree.',
    });
    if (differences.length) {
      nextActions.push({
        target: 'Distribution build identity',
        message: 'Check the store or deployment system and use the receipt for this exact build.',
      });
    }
    const receipt = checkFile('Distribution receipt', record.distribution.receipt);
    let status = 'matched';
    if (differences.length) status = 'mismatch';
    else if (receipt.status !== 'verified') status = 'receipt-unverified';
    distribution = { status, build: distributionBuild, receipt };
  } else {
    checks.push({
      target: 'Distribution receipt',
      status: 'pending',
      message: 'No store or deployment confirmation has been recorded.',
    });
    nextActions.push({
      target: 'Distribution receipt',
      message:
        'After distribution, add its confirmation and record the application ID, version, and build number shown there.',
    });
  }

  return {
    productId,
    platform,
    channel,
    build,
    status: checks.some((check) => check.status === 'failed') ? 'needs-review' : 'passed',
    scope:
      'Checks local file fingerprints and the recorded build identifiers. Confirm build contents, inventory coverage, source provenance, and distribution against the original evidence.',
    source,
    artifact,
    inventories,
    distribution,
    checks,
    nextActions,
  };
}

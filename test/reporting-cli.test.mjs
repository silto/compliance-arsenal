import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const cli = fileURLToPath(new URL('../src/cli.mjs', import.meta.url));
const examples = fileURLToPath(new URL('../examples/cra-reporting/', import.meta.url));
const profilePath = join(examples, 'product.json');
const severePath = join(examples, 'severe-incident.json');
const aevPath = join(examples, 'actively-exploited-vulnerability.json');
const scannerPath = join(examples, 'scanner-alert.json');

function run(command, casePath, nodeArguments = []) {
  const result = spawnSync(
    process.execPath,
    [...nodeArguments, cli, command, '--profile', profilePath, '--case', casePath],
    { encoding: 'utf8', timeout: 5000 },
  );
  assert.ifError(result.error);
  return result;
}

function check(casePath) {
  const result = run('check', casePath);
  assert.equal(result.status, 0, result.stderr);
  return JSON.parse(result.stdout);
}

function temporaryCase(t) {
  const directory = mkdtempSync(join(tmpdir(), 'cra-reporting-test-'));
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  const caseDirectory = join(directory, 'case');
  mkdirSync(caseDirectory);
  const path = join(caseDirectory, 'case.json');
  const record = JSON.parse(readFileSync(severePath, 'utf8'));
  return {
    directory,
    caseDirectory,
    path,
    record,
    save() {
      writeFileSync(path, JSON.stringify(record), 'utf8');
    },
  };
}

function assertInvalid(casePath, expectedDiagnostic) {
  const result = run('check', casePath);
  assert.notEqual(result.status, 0);
  assert.equal(result.stdout, '');
  assert.match(result.stderr, expectedDiagnostic);
}

test('severe incident uses awareness for both initial limits and actual follow-up for the final planning date', () => {
  const result = check(severePath);
  const { status, stages } = result.assessments.severeIncident;

  assert.equal(status, 'met');
  assert.equal(stages.earlyWarning.anchorAt, '2027-01-30T09:30:00.000Z');
  assert.equal(stages.earlyWarning.dueAt, '2027-01-31T09:30:00.000Z');
  assert.equal(stages.followUp.dueAt, '2027-02-02T09:30:00.000Z');
  assert.equal(stages.earlyWarning.status, 'recorded-within-hour-limit');
  assert.equal(stages.followUp.status, 'recorded-within-hour-limit');
  assert.equal(stages.finalReport.anchorAt, '2027-01-31T17:00:00.000Z');
  assert.equal(stages.finalReport.planningDate, '2027-02-28');
  assert.equal(stages.finalReport.dueAt, null);
  assert.equal(result.evidence[0].sourceReference, 'LAB-42 (fictional support case)');
});

test('actively exploited vulnerability plans the final stage from mitigation availability and keeps approval open', () => {
  const result = check(aevPath);
  const { status, stages } = result.assessments.activelyExploitedVulnerability;

  assert.equal(status, 'met');
  assert.equal(stages.earlyWarning.dueAt, '2027-01-19T15:10:00.000Z');
  assert.equal(stages.followUp.dueAt, '2027-01-21T15:10:00.000Z');
  assert.equal(stages.finalReport.anchorAt, '2027-01-20T11:00:00.000Z');
  assert.equal(stages.finalReport.planningDate, '2027-02-03');
  assert.equal(stages.finalReport.dueAt, null);
  assert.ok(result.gaps.some(({ code, message }) => /approval/i.test(`${code} ${message}`)));
});

test('scanner alert preserves independent assessments and does not infer a report or deadline', () => {
  const result = check(scannerPath);
  const { severeIncident, activelyExploitedVulnerability } = result.assessments;

  assert.equal(severeIncident.status, 'not-met');
  assert.equal(activelyExploitedVulnerability.status, 'under-assessment');
  for (const { stages } of [severeIncident, activelyExploitedVulnerability]) {
    for (const stage of Object.values(stages)) {
      assert.equal(stage.dueAt, null);
      assert.equal(stage.planningDate, null);
      assert.equal(stage.submittedAt, null);
    }
  }
});

test('both trigger paths keep their own awareness timestamps and final-stage rules', (t) => {
  const fixture = temporaryCase(t);
  fixture.record.evidence.push({
    id: 'later-exploitation-confirmation',
    kind: 'confirmed',
    summary:
      'A later fictional investigation confirmed malicious use of a weakness in this release.',
    releaseId: 'mobile-1.4.0',
  });
  fixture.record.assessments.activelyExploitedVulnerability = {
    status: 'met',
    reason: 'The exercise links actual malicious use to the released app.',
    evidenceIds: ['later-exploitation-confirmation'],
    awarenessAt: '2027-01-31T13:00:00Z',
  };
  fixture.record.actions.activelyExploitedVulnerability = {
    mitigationAvailableAt: '2027-02-01T10:00:00Z',
  };
  fixture.save();

  const { severeIncident, activelyExploitedVulnerability } = check(fixture.path).assessments;
  assert.equal(severeIncident.stages.earlyWarning.dueAt, '2027-01-31T09:30:00.000Z');
  assert.equal(severeIncident.stages.finalReport.planningDate, '2027-02-28');
  assert.equal(
    activelyExploitedVulnerability.stages.earlyWarning.dueAt,
    '2027-02-01T13:00:00.000Z',
  );
  assert.equal(activelyExploitedVulnerability.stages.finalReport.planningDate, '2027-02-15');
});

test('a submitted early warning after the 24-hour limit remains visible as late', (t) => {
  const fixture = temporaryCase(t);
  fixture.record.actions.severeIncident.earlyWarning.submittedAt = '2027-01-31T10:00:00Z';
  fixture.save();

  const { stages } = check(fixture.path).assessments.severeIncident;
  assert.equal(stages.earlyWarning.status, 'recorded-late');
  assert.equal(stages.earlyWarning.submittedAt, '2027-01-31T10:00:00.000Z');
  assert.equal(stages.followUp.dueAt, '2027-02-02T09:30:00.000Z');
});

test('invalid timeline and evidence data fail before producing output', (t) => {
  const fixture = temporaryCase(t);
  const { record } = fixture;
  const originalReview = record.firstReviewedAt;
  const assessment = record.assessments.severeIncident;
  const originalReferences = assessment.evidenceIds;
  const confirmedEvidence = record.evidence.find(({ id }) => id === 'verified-stock-changes');

  record.firstReviewedAt = '2027-01-30T08:30:00Z';
  fixture.save();
  assertInvalid(fixture.path, /review|signal|chronolog/i);
  record.firstReviewedAt = originalReview;

  assessment.evidenceIds = ['unknown-evidence'];
  fixture.save();
  assertInvalid(fixture.path, /unknown-evidence/);
  assessment.evidenceIds = originalReferences;

  record.evidence.push({ ...confirmedEvidence });
  fixture.save();
  assertInvalid(fixture.path, /duplicat/i);
  record.evidence.pop();

  confirmedEvidence.releaseId = 'mobile-1.4.1';
  fixture.save();
  assertInvalid(fixture.path, /affected release|mobile-1.4.1/i);
});

test('Markdown is deterministic and keeps the simulation and evidence qualification visible', () => {
  const first = run('report', severePath);
  const second = run('report', severePath);

  assert.equal(first.status, 0, first.stderr);
  assert.equal(second.status, 0, second.stderr);
  assert.equal(second.stdout, first.stdout);
  assert.match(first.stdout, /simulation/i);
  assert.match(first.stdout, /complete the relevant ENISA portal fields/i);
  assert.match(first.stdout, /add its stage, actual submission time, and confirmation reference/i);
  assert.match(first.stdout, /SIM-LEDGER-01/);
  assert.match(first.stdout, /confirmed/i);
  assert.match(first.stdout, /reported/i);
  assert.match(first.stdout, /total number of affected teams is unknown/i);
  assert.match(first.stdout, /LAB-42/);
  assert.match(first.stdout, /2027-02-28/);
});

test('a private case-system URL is preserved as a reference without fetching it', (t) => {
  const fixture = temporaryCase(t);
  const sourceReference = 'https://tracker.example.invalid/cases/LAB-42';
  fixture.record.evidence[0].sourceReference = sourceReference;
  fixture.save();

  const denyFetch = 'data:text/javascript,globalThis.fetch=()=>process.exit(97)';
  const result = run('check', fixture.path, ['--import', denyFetch]);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(JSON.parse(result.stdout).evidence[0].sourceReference, sourceReference);
});

test('artifact integrity checking excludes private bytes from both outputs', (t) => {
  const fixture = temporaryCase(t);
  const privateBytes = 'PRIVATE_EVIDENCE_MARKER_DO_NOT_PRINT';
  const artifact = {
    path: 'audit.txt',
    sha256: createHash('sha256').update(privateBytes).digest('hex'),
  };
  const artifactPath = join(fixture.caseDirectory, artifact.path);
  writeFileSync(artifactPath, privateBytes, 'utf8');
  fixture.record.evidence[1].artifact = artifact;
  fixture.save();

  for (const command of ['check', 'report']) {
    const result = run(command, fixture.path);
    assert.equal(result.status, 0, result.stderr);
    assert.ok(!result.stdout.includes(privateBytes), 'artifact content leaked to stdout');
    assert.ok(!result.stderr.includes(privateBytes), 'artifact content leaked to stderr');
  }

  writeFileSync(artifactPath, 'changed', 'utf8');
  const mismatched = check(fixture.path);
  assert.ok(mismatched.gaps.some(({ code }) => code === 'artifact-hash-mismatch'));
  const report = run('report', fixture.path);
  assert.equal(report.status, 0, report.stderr);
  assert.match(report.stdout, /hash mismatch|hash-mismatch|did not match/i);
});

test('artifact references are checked for presence and confined to the case directory', (t) => {
  const fixture = temporaryCase(t);
  const external = join(fixture.directory, 'other.txt');
  writeFileSync(external, 'unrelated test file', 'utf8');
  const artifact = { path: 'missing.txt' };
  fixture.record.evidence[1].artifact = artifact;
  fixture.save();

  assert.ok(check(fixture.path).gaps.some(({ code }) => code === 'artifact-missing'));

  artifact.path = '../other.txt';
  fixture.save();
  assertInvalid(fixture.path, /relative|outside|escape|case directory|travers/i);

  artifact.path = 'linked.txt';
  symlinkSync(external, join(fixture.caseDirectory, artifact.path));
  fixture.save();
  assertInvalid(fixture.path, /outside|escape|case directory|symbolic|symlink/i);
});

import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

function intake(data, at = '2027-02-01T10:00:00Z', expected = 0) {
  const cli = fileURLToPath(new URL('../src/cli.mjs', import.meta.url));
  const result = spawnSync(process.execPath, [cli, 'intake', '--case', '-', '--as-of', at], {
    input: JSON.stringify(data),
    encoding: 'utf8',
  });
  assert.equal(result.status, expected, result.stderr);
  return expected === 0 ? JSON.parse(result.stdout) : result.stderr;
}
const fixture = () =>
  JSON.parse(
    readFileSync(new URL('../examples/cra-reporting/severe-incident.json', import.meta.url)),
  );
test('partial intake accepts an unknown signal and keeps private locations out of the action list', () => {
  const result = intake({
    summary: 'Display order unclear',
    mode: 'simulation',
    drafts: ['secret-path'],
    returnPoint: 'restricted',
  });
  assert.equal(result.mode, 'simulation');
  assert.equal(result.assessments.severeIncident.stages.earlyWarning.dueAt, null);
  assert.equal(result.pending.length, 2);
  assert.doesNotMatch(JSON.stringify(result), /secret-path|restricted/);
  assert.equal(result.approval, 'pending');
  assert.match(intake({ summary: 'private', mode: 'simulation' }, 'bad-time', 1), /Current time/);
});
test('initial clocks run independently and receipt evidence is distinct from authorization', () => {
  const data = fixture();
  data.actions = {};
  data.assessments.activelyExploitedVulnerability = {
    ...data.assessments.severeIncident,
    awarenessAt: '2027-01-30T12:00:00Z',
  };
  const before = intake(data, '2027-01-31T09:29:59Z');
  assert.equal(before.next.overdue, false);
  const after = intake(data, '2027-01-31T09:31:00Z');
  assert.equal(after.next.overdue, true);
  assert.equal(after.next.trigger, 'severeIncident');
  assert.equal(after.pending[1].dueAt, '2027-01-31T12:00:00.000Z');
  assert.equal(after.pending[1].overdue, false);
  assert.equal(after.approval, 'approved');
  assert.equal(after.userCommunication, 'pending');
  data.actions.severeIncident = { earlyWarning: { submittedAt: '2027-01-31T09:31:00Z' } };
  const late = intake(data);
  assert.ok(late.gaps.some((gap) => gap.code === 'submission-after-hourly-limit'));
  assert.ok(late.gaps.some((gap) => gap.code === 'missing-submission-receipt'));
  assert.ok(late.pending.some((row) => row.action.includes('Avoid duplicate')));
  assert.match(intake(data, '2027-01-31T09:29:59Z', 1), /later/);
});
test('confirmed follow-up starts only the corresponding calendar planning period', () => {
  const result = intake(fixture());
  assert.equal(result.assessments.severeIncident.stages.finalReport.planningDate, '2027-02-28');
  assert.equal(
    result.assessments.activelyExploitedVulnerability.stages.finalReport.planningDate,
    null,
  );
  assert.ok(result.pending.every((row) => !row.stage || row.stage === 'finalReport'));
});

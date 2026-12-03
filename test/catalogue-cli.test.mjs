import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const cli = fileURLToPath(new URL('../src/cli.mjs', import.meta.url));

function run(...args) {
  const result = spawnSync(process.execPath, [cli, 'catalogue', ...args], { encoding: 'utf8' });
  assert.ifError(result.error);
  return result;
}

function readCatalogue(...args) {
  const result = run(...args);
  assert.equal(result.status, 0, result.stderr);
  return JSON.parse(result.stdout);
}

function assessmentFile(t, decisions, asOf = '2026-12-03') {
  const folder = mkdtempSync(join(tmpdir(), 'cra-assessment-'));
  t.after(() => rmSync(folder, { recursive: true, force: true }));
  const file = join(folder, 'assessment.json');
  writeFileSync(
    file,
    JSON.stringify({ schemaVersion: 1, productId: 'fictional-tool', asOf, decisions }),
  );
  return file;
}

test('catalogue loads all three sections with the official application dates and stable output', () => {
  const result = run();
  assert.equal(result.status, 0, result.stderr);
  assert.equal(run().stdout, result.stdout);
  const catalogue = JSON.parse(result.stdout);
  assert.deepEqual(
    catalogue.sections.map(({ id }) => id),
    ['manufacturer', 'conformity', 'transition-and-oversight'],
  );
  assert.equal(catalogue.timing.general.startsOn, '2027-12-11');
  assert.equal(catalogue.timing.reporting.startsOn, '2026-09-11');
  assert.equal(catalogue.timing['notified-bodies'].startsOn, '2026-06-11');
  const entries = catalogue.sections.flatMap(({ entries }) => entries);
  assert.equal(new Set(entries.map(({ id }) => id)).size, entries.length);
  const firstManufacturerDuty = entries.find(({ id }) => id === 'article-13-1');
  assert.deepEqual(firstManufacturerDuty.references[0], {
    sourceId: 'EU-CRA',
    provision: 'Article 13(1)',
  });
  for (const { references } of entries) {
    for (const { sourceId } of references) assert.ok(Object.hasOwn(catalogue.sources, sourceId));
  }
});

test('an assessment preserves the five human statuses and leaves missing duties unresolved', (t) => {
  const { entries } = readCatalogue('--section', 'manufacturer').sections[0];
  const assessable = entries.filter(({ kind }) => kind === 'duty').slice(0, 6);
  const statuses = ['currently-applicable', 'future', 'voluntary', 'unresolved', 'not-applicable'];
  const recorded = statuses.map((status, index) => ({
    requirementId: assessable[index].id,
    status,
    reason: 'Reason for this fictional assessment.',
  }));
  recorded[4].approval = { role: 'Fictional product owner', date: '2026-12-01' };
  recorded[4].evidenceReferences = ['private fictional record 27'];
  const file = assessmentFile(t, recorded);
  const result = readCatalogue('--section', 'manufacturer', '--assessment', file);

  assert.deepEqual(result.assessment, { productId: 'fictional-tool', asOf: '2026-12-03' });
  const applied = new Map(
    result.sections[0].entries.map(({ id, applicability }) => [id, applicability]),
  );
  for (const { requirementId, ...decision } of recorded) {
    assert.deepEqual(applied.get(requirementId), decision);
  }
  assert.deepEqual(applied.get(assessable[5].id), { status: 'unresolved' });
});

test('invalid assessments fail before emitting catalogue data', (t) => {
  const valid = {
    requirementId: 'article-13-1',
    status: 'future',
    reason: 'Fictional release planned after general application.',
  };
  const invalidCases = [
    { file: assessmentFile(t, [{ ...valid, requirementId: 'unknown-1' }]), message: /known duty/ },
    { file: assessmentFile(t, [valid, valid]), message: /duplicate decision/ },
    { file: assessmentFile(t, [valid], '2026-02-31'), message: /iso-date/ },
    {
      file: assessmentFile(t, [{ ...valid, approval: { role: 'Owner', date: '2026-12-04' } }]),
      message: /approval date/,
    },
    { file: assessmentFile(t, [{ ...valid, reason: ' ' }]), message: /reason/ },
  ];
  for (const { file, message } of invalidCases) {
    const result = run('--assessment', file);
    assert.notEqual(result.status, 0);
    assert.equal(result.stdout, '');
    assert.match(result.stderr, message);
  }
});

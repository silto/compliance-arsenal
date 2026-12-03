import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const cli = fileURLToPath(new URL('../src/cli.mjs', import.meta.url));

function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), 'cra-release-test-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const directory = join(root, 'release');
  mkdirSync(directory);

  function file(path, content) {
    writeFileSync(join(directory, path), content, 'utf8');
    return { path, sha256: createHash('sha256').update(content).digest('hex') };
  }

  const record = {
    schemaVersion: 1,
    productId: 'fictional-notebook',
    platform: 'ios',
    channel: 'app-store',
    build: { applicationId: 'example.notebook', version: '2.1', number: '83' },
    source: { status: 'recorded', revision: 'a'.repeat(40) },
    artifact: file('build.bin', 'fictional private build bytes'),
    inventories: [
      {
        label: 'Packaged dependencies',
        scope: 'Embedded libraries',
        tool: 'Fictional inventory tool',
        toolVersion: '1.0',
        file: file('inventory.json', '{"packages":[]}'),
      },
    ],
  };

  return {
    record,
    directory,
    addDistribution(fields = {}) {
      record.distribution = {
        build: { ...record.build, ...fields },
        receipt: file('receipt.txt', 'fictional private confirmation'),
      };
    },
    run() {
      const path = join(directory, 'release.json');
      writeFileSync(path, JSON.stringify(record), 'utf8');
      const result = spawnSync(process.execPath, [cli, 'release-check', '--record', path], {
        encoding: 'utf8',
        timeout: 5000,
      });
      assert.ifError(result.error);
      return result;
    },
  };
}

test('a local build can pass with evidence for distribution still pending', (t) => {
  const { record, run } = fixture(t);
  record.source.status = 'candidate';
  const result = run();
  assert.equal(result.status, 0, result.stderr);
  const check = JSON.parse(result.stdout);
  assert.equal(check.status, 'passed');
  assert.equal(check.artifact.status, 'verified');
  assert.equal(check.inventories[0].file.status, 'verified');
  assert.equal(check.source.status, 'candidate');
  assert.equal(check.distribution.status, 'pending');
  assert.ok(
    check.checks.some((entry) => entry.target === 'Source revision' && entry.status === 'pending'),
  );
  assert.ok(check.nextActions.some((entry) => entry.target === 'Distribution receipt'));
  assert.doesNotMatch(result.stdout, /fictional private build bytes/);
});

test('a recorded distribution identity and receipt fingerprint can both match', (t) => {
  const { record, addDistribution, run } = fixture(t);
  addDistribution();
  const result = run();
  assert.equal(result.status, 0, result.stderr);
  const check = JSON.parse(result.stdout);
  assert.deepEqual(check.distribution.build, record.build);
  assert.equal(check.distribution.status, 'matched');
  assert.equal(check.distribution.receipt.status, 'verified');
  assert.deepEqual(check.nextActions, []);
  assert.doesNotMatch(result.stdout, /fictional private confirmation/);
});

test('a receipt with a valid fingerprint still needs review for the wrong app or build', async (t) => {
  for (const [field, value] of Object.entries({
    applicationId: 'example.other-brand',
    version: '2.0',
    number: '82',
  })) {
    await t.test(field, (child) => {
      const { addDistribution, run } = fixture(child);
      addDistribution({ [field]: value });
      const result = run();
      assert.equal(result.status, 1, result.stderr);
      const check = JSON.parse(result.stdout);
      assert.equal(check.status, 'needs-review');
      assert.equal(check.distribution.status, 'mismatch');
      assert.equal(check.distribution.receipt.status, 'verified');
      assert.ok(
        check.checks.some((entry) => entry.status === 'failed' && entry.message.includes(field)),
      );
    });
  }
});

test('changed or missing evidence produces an actionable failure', (t) => {
  const { record, directory, addDistribution, run } = fixture(t);
  addDistribution();
  writeFileSync(join(directory, record.artifact.path), 'different private build bytes');
  rmSync(join(directory, record.inventories[0].file.path));
  rmSync(join(directory, record.distribution.receipt.path));
  const result = run();
  assert.equal(result.status, 1, result.stderr);
  const check = JSON.parse(result.stdout);
  assert.equal(check.status, 'needs-review');
  assert.equal(check.artifact.status, 'hash-mismatch');
  assert.equal(check.inventories[0].file.status, 'missing');
  assert.equal(check.distribution.status, 'receipt-unverified');
  assert.equal(check.distribution.receipt.status, 'missing');
  assert.equal(check.nextActions.length, 3);
  assert.doesNotMatch(result.stdout, /different private build bytes/);
});

test('artifact references cannot leave the release record directory', (t) => {
  const { record, directory, run } = fixture(t);
  const outside = join(directory, '..', 'outside.txt');
  writeFileSync(outside, 'outside bytes');
  record.artifact.path = '../outside.txt';
  let result = run();
  assert.equal(result.status, 1);
  assert.equal(result.stdout, '');
  assert.match(result.stderr, /relative file inside the release record directory/);

  symlinkSync(outside, join(directory, 'linked.txt'));
  record.artifact.path = 'linked.txt';
  result = run();
  assert.equal(result.status, 1);
  assert.equal(result.stdout, '');
  assert.match(result.stderr, /outside the release record directory/);
});

test('source and inventory entries require enough information to interpret the evidence', (t) => {
  const { record, run } = fixture(t);
  record.source = { status: 'unknown' };
  let result = run();
  assert.equal(result.status, 0, result.stderr);
  assert.equal(JSON.parse(result.stdout).source.status, 'unknown');

  record.source = { status: 'candidate' };
  result = run();
  assert.equal(result.status, 1);
  assert.equal(result.stdout, '');
  assert.match(result.stderr, /revision/);

  record.source = { status: 'unknown' };
  record.inventories[0].scope = '   ';
  result = run();
  assert.equal(result.status, 1);
  assert.equal(result.stdout, '');
  assert.match(result.stderr, /inventories\/0\/scope/);
});

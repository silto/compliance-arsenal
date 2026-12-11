import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { importReadingSession } from '../src/reading-session.mjs';

const session = { operatorReference: 'synthetic-operator-19', labels: ['BK-001', 'BK-002'] };

test('returns the local review record and a useful import diagnostic', () => {
  const events = [];
  assert.deepEqual(importReadingSession(JSON.stringify(session), (event) => events.push(event)), session);
  assert.equal(events.length, 1);
  assert.equal(events[0].event, 'readings.imported');
  assert.equal(events[0].labelCount, 2);
});

test('rejects invalid labels before emitting a diagnostic', () => {
  const events = [];
  const bad = JSON.stringify({ ...session, labels: ['wrong format'] });
  assert.throws(() => importReadingSession(bad, (event) => events.push(event)));
  assert.equal(events.length, 0);
});

test('quiet mode preserves the review record without a diagnostic', () => {
  const file = fileURLToPath(new URL('./fixtures/session.json', import.meta.url));
  const cli = fileURLToPath(new URL('../bin/reading-desk.mjs', import.meta.url));
  const result = spawnSync(process.execPath, [cli, '--quiet', file], { encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(JSON.parse(result.stdout), session);
  assert.equal(result.stderr, '');
});

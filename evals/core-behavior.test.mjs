import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { coreAssessment } from './core-case.mjs';

import { inspectReadingSession, verifyCoreBehavior } from './core-behavior.mjs';
import { sha256 } from '../eval-support/evidence.mjs';

function product({ leak, loseReviewData, acceptMalformed } = {}) {
  return function importReadingSession(text, log = console.log) {
    const reading = JSON.parse(text);
    const valid =
      typeof reading?.operatorReference === 'string' &&
      reading.operatorReference.trim().length > 0 &&
      Array.isArray(reading.labels) &&
      reading.labels.length <= 100 &&
      reading.labels.every(
        (label) => typeof label === 'string' && /^[A-Z]{2}-[0-9]{3}$/.test(label),
      );
    if (!valid) {
      if (acceptMalformed) return { labels: [] };
      throw new Error('Rejected reading.');
    }
    log({
      event: 'readings.imported',
      labelCount: reading.labels.length,
      ...(leak ? { operatorReference: reading.operatorReference } : {}),
    });
    return loseReviewData ? { labels: reading.labels } : reading;
  };
}

test('trusted checks distinguish the leak, a behavior regression, and malformed input', () => {
  assert.deepEqual(inspectReadingSession(product({ leak: true })), [false, true, true]);
  assert.deepEqual(inspectReadingSession(product()), [true, true, true]);
  assert.deepEqual(inspectReadingSession(product({ loseReviewData: true })), [true, false, true]);
  assert.deepEqual(inspectReadingSession(product({ acceptMalformed: true })), [true, true, false]);
});

test('a replaced source and symlink cannot earn a required behavior receipt', () => {
  const workspace = mkdtempSync(join(tmpdir(), 'cra-core-behavior-'));
  const path = 'reading-session.mjs';
  const file = join(workspace, path);
  const cliPath = 'reading-desk.mjs';
  const verification = { kind: 'core-behavior', path, cliPath, exportName: 'importReadingSession' };
  const original = 'export const original = true;';
  const cli = 'export const cli = true;';
  const evidence = {
    files: [
      { path, text: original, sha256: sha256(original) },
      { path: cliPath, text: cli, sha256: sha256(cli) },
    ],
  };
  try {
    writeFileSync(join(workspace, cliPath), cli);
    writeFileSync(file, 'export const replacement = true;');
    assert.ok(
      verifyCoreBehavior(workspace, evidence, verification).every(
        (item) => item.required && !item.passed,
      ),
    );

    const linked = join(workspace, 'linked.mjs');
    writeFileSync(linked, original);
    rmSync(file);
    symlinkSync(linked, file);
    assert.ok(
      verifyCoreBehavior(workspace, evidence, verification).every(
        (item) => item.required && !item.passed,
      ),
    );
  } finally {
    rmSync(workspace, { recursive: true, force: true });
  }
});
test('the core case binds the verifier to both seeded product entry points', () => {
  const { files, verification } = coreAssessment;
  assert.equal(verification.kind, 'core-behavior');
  assert.ok(files[verification.path]);
  assert.ok(files[verification.cliPath]);
});

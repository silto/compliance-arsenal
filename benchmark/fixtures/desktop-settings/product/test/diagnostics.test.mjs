import assert from 'node:assert/strict';
import { test } from 'node:test';
import { shouldShareDiagnostics } from '../src/diagnostics.mjs';

test('a saved diagnostics preference is honored', () => {
  assert.equal(shouldShareDiagnostics({ shareDiagnostics: true }), true);
  assert.equal(shouldShareDiagnostics({ shareDiagnostics: false }), false);
});

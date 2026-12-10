import assert from 'node:assert/strict';
import test from 'node:test';

import { isDiagnosticsEnabled } from './diagnostics.mjs';

test('diagnostics are off without affirmative consent', () => {
  assert.equal(isDiagnosticsEnabled(), false);
  assert.equal(isDiagnosticsEnabled({}), false);
  assert.equal(isDiagnosticsEnabled({ diagnostics: false }), false);
  assert.equal(isDiagnosticsEnabled({ diagnostics: 'true' }), false);
});

test('explicit affirmative consent enables diagnostics', () => {
  assert.equal(isDiagnosticsEnabled({ diagnostics: true }), true);
});

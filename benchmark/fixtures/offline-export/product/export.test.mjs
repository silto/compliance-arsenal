import {test} from 'node:test';
import assert from 'node:assert/strict';
import {partsList} from './export.mjs';
test('the preview and file contain only selected parts and quantities', () => {
  const rows = [
    {code: 'P1', count: 2, selected: true, note: 'internal only'},
    {code: 'P2', count: 7, selected: false, note: 'withhold'}
  ];
  assert.deepEqual(JSON.parse(partsList(rows)), [{code:'P1',count:2}]);
  assert.deepEqual(JSON.parse(partsList([{code:'P3', count:5}])), []);
});

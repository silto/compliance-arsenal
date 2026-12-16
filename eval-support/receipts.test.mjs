import test from 'node:test';
import assert from 'node:assert/strict';
import { sha256, testReceipt, testReceipts } from './evidence.mjs';
import { buildReviewDataset, reviewEvidence } from './review.mjs';

function run(command, output, extra = {}) {
  return {
    type: 'commandExecution',
    command,
    status: 'completed',
    exitCode: 0,
    output,
    outputSha256: sha256(output),
    ...extra,
  };
}

// A single script argument rendered as adjacent shell strings. The quotes
// around the inline source switch the quoting mode of the wrapper.
const prefix = String.raw`/bin/zsh -c 'obs=$(node -e '"'console.log(\"value\")'); inspect(){ echo \""'$obs"; }; `;

test('a later suite survives a native shell quote transition', () => {
  const command = prefix + `node --test; grep -E '"'open|closed' private/report.md"`;
  const receipt = testReceipt(run(command, 'ℹ tests 2\nℹ pass 2\nℹ fail 0\nopen private note'));
  assert.equal(receipt.command, 'node --test');
  assert.equal(receipt.passed, 2);
  assert.equal(receipt.failed, 0);
  assert.doesNotMatch(JSON.stringify(receipt), /private|obs|grep/);
});

test('inline marker needs matching output, and a same-event edit and suite remain grouped', () => {
  const command =
    prefix +
    String.raw`node --input-type=module -e '"'import assert from \"node:assert\"; assert.ok(value); console.log(\"round trips 5/5\")' confidential-argument; node --test; inspect"`;
  const output = 'round trips 5/5\nℹ tests 2\nℹ pass 2\nℹ fail 0\nunrelated 4/4';
  const event = run(command, output, { changedFiles: ['source.js'] });
  const packet = reviewEvidence(
    {
      interactions: [],
      checkpoints: [
        {
          turn: 0,
          text: 'Checked.',
          activity: [event],
          events: [{ type: 'activity', index: 0 }],
        },
      ],
    },
    { opening: 'Review', files: {} },
  );
  const [row] = buildReviewDataset([{ ...packet, blindId: 'blind', rubric: 'Review' }]);
  const {
    sequence,
    testReceipts: [inline, suite],
  } = JSON.parse(row.providerOutput).checkpoint;
  assert.deepEqual(sequence, [{ changed: ['source.js'], status: 'completed', tests: [0, 1] }]);
  assert.match(inline.command, /assert.ok\(value\)/);
  assert.deepEqual(inline.summary, ['round trips 5/5']);
  assert.equal(inline.passed, null);
  assert.equal(inline.statusScope, 'whole shell command');
  assert.equal(suite.passed, 2);
  assert.equal(suite.failed, 0);
  assert.deepEqual(testReceipt(event), suite);
  assert.doesNotMatch(row.providerOutput, /confidential|unrelated|inspect/);
  assert.deepEqual(testReceipts(run(command, 'no marker'))[0].summary, []);
});

test('ambiguous and partial suite results do not prove a pass', () => {
  const output = 'ℹ pass 2\nℹ fail 0';
  const multiple = testReceipts(run('node --test one.js && node --test two.js', output));
  assert.equal(multiple.length, 2);
  for (const receipt of multiple) {
    assert.equal(receipt.passed, null);
    assert.equal(receipt.failed, null);
    assert.equal(receipt.summaryScope, 'combined suites');
  }
  assert.equal(testReceipt(run('node --test', output + '\nℹ fail 1')).passed, null);
  assert.equal(testReceipt(run('node --test', output, { outputTruncated: true })).passed, null);
  assert.deepEqual(testReceipts(run(prefix + `echo "quoted; node --test; only"'`, output)), []);
});

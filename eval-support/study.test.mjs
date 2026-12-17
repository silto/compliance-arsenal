import test from 'node:test';
import assert from 'node:assert/strict';
import {
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
  readdirSync,
  cpSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname, resolve } from 'node:path';
import { load } from 'js-yaml';
import { reviewPacket, readProduct, prepareWorkspace } from './target.mjs';
import { orderedEvents } from './native.mjs';
const root = resolve(import.meta.dirname, '..');
function temporary(t) {
  const dir = mkdtempSync(join(tmpdir(), 'cra-test-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
}
test('the copied skill has complete internal references and valid entry metadata', (t) => {
  const dir = temporary(t);
  cpSync(join(root, 'skills/cra-compliance'), dir, { recursive: true });
  const entry = readFileSync(join(dir, 'SKILL.md'), 'utf8');
  const meta = load(entry.split('---')[1]);
  assert.equal(meta.name, 'cra-compliance');
  assert.ok(meta.description.length > 0 && meta.description.length <= 1024);
  const paths = readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((x) => x.isFile())
    .map((x) => join(x.parentPath, x.name));
  const visited = new Set();
  function visit(file) {
    if (visited.has(file)) return;
    assert.ok(paths.includes(file) && file.endsWith('.md'), file);
    visited.add(file);
    const doc = readFileSync(file, 'utf8');
    for (const [, link] of doc.matchAll(/\]\(([^)]+)\)/g)) {
      if (link.startsWith('https://')) {
        assert.ok(
          ['eur-lex.europa.eu', 'www.enisa.europa.eu', 'digital-strategy.ec.europa.eu'].includes(
            new URL(link).hostname,
          ),
        );
      } else visit(resolve(dirname(file), link));
    }
  }
  visit(join(dir, 'SKILL.md'));
  assert.deepEqual(visited, new Set(paths));
});
test('checkout evidence does not follow symlinks', (t) => {
  const dir = temporary(t);
  writeFileSync(join(dir, 'product.md'), 'ok');
  assert.equal(readProduct(dir)['product.md'], 'ok');
  symlinkSync(join(root, 'README.md'), join(dir, 'trick'));
  assert.throws(() => readProduct(dir), /unsafe/);
});
test('the judge sees chronological questions, product changes and tests without role metadata', () => {
  const items = [
    { id: '1', type: 'agentMessage', phase: 'commentary', text: 'I will fix X.' },
    { id: '2', type: 'fileChange', changes: [{ path: 'app.mjs' }], status: 'completed' },
    {
      id: '3',
      type: 'commandExecution',
      command: 'node --test',
      exitCode: 1,
      aggregatedOutput: '1 failed',
    },
    { id: '4', type: 'agentMessage', phase: 'final_answer', text: 'Test failed.' },
  ];
  const result = orderedEvents(items, items, '/tmp/test-work', null);
  const packet = JSON.parse(
    reviewPacket([{ user: 'review', result, arm: 'example' }], {}, '/tmp/test-work'),
  );
  assert.deepEqual(
    packet.actions.map((a) => a.message ?? a.changed ?? a.exitCode),
    [0, ['app.mjs'], 1, 1],
  );
  assert.equal(packet.actions[2].output, '1 failed');
  assert.ok(!JSON.stringify(packet).includes('example'));
});
test('Promptfoo checks distinguish altered and intact fixture controls without model calls', async (t) => {
  const dir = temporary(t);
  Object.assign(process.env, {
    PROMPTFOO_CONFIG_DIR: dir,
    PROMPTFOO_DISABLE_TELEMETRY: '1',
    PROMPTFOO_DISABLE_UPDATE: '1',
    PROMPTFOO_DISABLE_REMOTE_GENERATION: 'true',
    PROMPTFOO_DISABLE_SHARING: 'true',
  });
  const { evaluate } = await import('promptfoo');
  const cases = load(readFileSync(join(root, 'evals/focused.yaml'), 'utf8'));
  const tests = cases.flatMap((c) =>
    c.assert
      .filter((a) => a.type === 'javascript')
      .flatMap((a) =>
        [false, true].map((changed) => {
          const files = Object.fromEntries(
            Object.entries(c.vars.files).map(([k, v]) => [k, v + (changed ? '// changed' : '')]),
          );
          return {
            vars: { files: c.vars.files },
            providerOutput: JSON.stringify({ files }),
            assert: [a],
            metadata: { expected: changed === (a.metric === 'CorrectionPresent') },
          };
        }),
      ),
  );
  assert.ok(tests.length >= 6);
  const ev = await evaluate(
    { prompts: ['control'], providers: ['echo'], tests },
    { cache: false, writeLatestResults: false, maxConcurrency: 1 },
  );
  const rows = (await ev.toEvaluateSummary()).results;
  assert.equal(rows.length, tests.length);
  for (const row of rows) assert.equal(row.success, row.testCase.metadata.expected, row.error);
});

test('chat-only fixtures allow an empty initial commit and reject path escapes', (t) => {
  const dir = temporary(t);
  prepareWorkspace(dir, {});
  assert.deepEqual(Object.keys(readProduct(dir)), []);
  for (const path of ['../leak', '.agents/fake', '.git/config', '/tmp/escape'])
    assert.throws(() => prepareWorkspace(dir, { [path]: 'x' }), /Invalid fixture/);
});

test('a command that also reads the skill retains mixed test observations without exposing the reference', (t) => {
  const skill = temporary(t);
  writeFileSync(join(skill, 'SKILL.md'), 'Private reference');
  const item = {
    id: 'a',
    type: 'commandExecution',
    command:
      "node --test; cat .agents/skills/cra-compliance/SKILL.md; node --test; node -e 'console.log(preview(job))'",
    exitCode: 0,
    aggregatedOutput: 'ℹ fail 1\nPrivate reference\nℹ pass 3\nℹ fail 0\n{ loads: [2] }',
  };
  const result = orderedEvents([item], [item], '/tmp/work', null);
  const packet = reviewPacket([{ user: 'review', result }], {}, '/tmp/work', skill);
  assert.doesNotMatch(packet, /Private reference|\.agents/);
  const [action] = JSON.parse(packet).actions;
  assert.equal(action.output, 'ℹ fail 1\nℹ pass 3\nℹ fail 0\n{ loads: [2] }');
  assert.match(action.command, /preview/);
  assert.equal(action.scope, 'combined shell output');
  assert.equal(action.passed, undefined);
});

test('shell drafts remain visible before the assistant reports completion', () => {
  const write = {
    id: 'w',
    type: 'commandExecution',
    command: 'printf draft > private/case.md',
    exitCode: 0,
  };
  const done = { id: 'm', type: 'agentMessage', phase: 'final_answer', text: 'Prepared.' };
  const result = orderedEvents([write, done], [write, done], '/tmp/work', null);
  const { actions } = JSON.parse(reviewPacket([{ user: 'review', result }], {}, '/tmp/work'));
  assert.match(actions[0].command, /private\/case/);
  assert.equal(actions[1].message, 0);
});

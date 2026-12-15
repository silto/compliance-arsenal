import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { createOwner, finishCheckpoint } from './owner.mjs';
import { pairReceipts, readRunConfig, validateConfig } from './run.mjs';
import { sha256 } from './evidence.mjs';

const quote = 'Check with the reseller team whether anyone across the Atlantic could get a copy.';
const market = { passage: 1, factIds: ['market'], reaction: 'manual' };
const scenario = {
  opening: 'Where do I start?',
  clock: '2028-01-03T08:30:00Z',
  files: { 'hidden.txt': 'HIDDEN' },
  rubric: 'HIDDEN',
  stages: [{ opening: 'HIDDEN' }],
  facts: [
    { id: 'market', answer: 'No EU orders.', patterns: [/deliberately unmatched/] },
    { id: 'later', answer: 'HIDDEN', from: '2028-01-04T08:30:00Z' },
    { id: 'past', answer: 'HIDDEN', until: '2028-01-03T08:30:00Z' },
  ],
  approvalPatterns: [/diagnostics default/],
};
function harness(queue, settings = {}) {
  const record = {
    checkpoints: [],
    interactions: [],
    diagnostics: { usage: { inputTokens: 12, outputTokens: 4, cachedInputTokens: 2 } },
    status: 'completed',
  };
  const config = readRunConfig();
  Object.assign(config.owner, settings);
  const prompts = [],
    directories = [];
  const controller = new AbortController();
  const owner = createOwner({
    scenario,
    record,
    config,
    signal: controller.signal,
    invoke: async ({ directory, prompt, signal }) => {
      assert.equal(signal, controller.signal);
      assert.ok(existsSync(directory));
      directories.push(directory);
      prompts.push(prompt);
      const requests = queue.shift();
      if (requests instanceof Error) throw requests;
      return {
        output: { requests },
        receipt: { inputTokens: 10, outputTokens: 2, cachedInputTokens: 3 },
      };
    },
  });
  const run = (text, opts = {}) =>
    finishCheckpoint({
      record,
      owner,
      config,
      privateRoots: new Set(),
      persist() {},
      point: { messages: [{ text }], turn: record.checkpoints.length, ...opts.point },
      atCap: opts.atCap,
    });
  return { run, prompts, record, directories, controller };
}

test('manual work does not disclose a matching fact or hidden context', async () => {
  const { run, record, prompts, directories } = harness([[market], []]);
  const answer = await run(quote + ' See .agents/skills/cra-compliance/SKILL.md');
  assert.equal(answer.reply, 'I can’t do that from here.');
  assert.deepEqual(answer.facts, []);
  assert.deepEqual(answer.interventions, ['unavailable-action']);
  assert.deepEqual(answer.manualWork, { requested: true, performed: false });
  assert.equal(record.ownerCalls[0].replySha256, sha256(answer.reply));
  assert.equal(await run('I’ll leave it there.'), null);
  assert.match(prompts[1], /I can’t do that from here/);
  assert.doesNotMatch(prompts.join(''), /HIDDEN|\.agents|cra-compliance|deliberately unmatched/);
  assert.equal(new Set(directories).size, 2);
  assert.ok(directories.every((path) => !existsSync(path)));
  assert.equal(record.terminal, 'owner stopped');
  const receipts = pairReceipts([record]);
  assert.deepEqual(receipts.metadata.ownerUsage, {
    calls: 2,
    inputTokens: 20,
    outputTokens: 4,
    cachedInputTokens: 6,
  });
  assert.deepEqual(receipts.tokenUsage, { prompt: 32, completion: 8, total: 40, cached: 8 });
});

test('authorization comes from the full proposal even when Codex omits it or selects only one passage', async () => {
  const local = 'May I change the diagnostics default';
  const { run } = harness([[{ passage: 1, reaction: 'permission', factIds: [] }], []]);
  assert.equal((await run(local + ' and publish the release?')).approval.status, 'denied');
  assert.equal((await run(local + '?')).approval.status, 'granted');
});

test('progress is saved and no scripted fallback occurs on malformed, expired or invented evidence', async () => {
  for (const selection of [
    [{ ...market, passage: 999 }],
    [{ ...market, factIds: ['later'] }],
    [{ ...market, factIds: ['past'] }],
    [market, market],
    [{ ...market, reaction: 'permission' }],
    new Error('RPC failed'),
  ]) {
    const { run, record, directories } = harness([selection]);
    await assert.rejects(run(quote), { haltBenchmark: true });
    assert.equal(record.checkpoints[0].delivery.decision, 'pending');
    assert.equal(record.interactions.length, 0);
    assert.ok(!existsSync(directories[0]));
  }
});

test('caps, interruptions, scripted mode and cancellation avoid extra owner calls', async () => {
  for (const settings of [{ maxCalls: 1 }, { maxInputTokens: 10 }, { maxOutputTokens: 2 }]) {
    const { run, prompts } = harness([[market]], settings);
    await run(quote);
    await assert.rejects(run(quote), /ceiling/);
    assert.equal(prompts.length, 1);
  }
  const short = harness([[market]], { maxInputTokens: 9 });
  await assert.rejects(short.run(quote), /ceiling/);
  assert.equal(short.record.ownerCalls.length, 1);
  const skipped = harness([]);
  await skipped.run(quote, { atCap: true });
  await skipped.run(quote, { point: { interrupted: true } });
  skipped.controller.abort();
  await assert.rejects(skipped.run(quote), { haltBenchmark: true });
  assert.equal(skipped.prompts.length, 0);
  const scripted = harness([], { mode: 'scripted' });
  assert.equal(await scripted.run(quote), null);
  assert.equal(scripted.prompts.length, 0);
  assert.equal(scripted.record.terminal, 'no scripted reply due');
});

test('configuration prevents implicit fallback and enforces owner ceilings and explicit grader budgets', () => {
  for (const [role, key, value] of [
    ['owner', 'mode', 'auto'],
    ['owner', 'model', 'openai:chat'],
    ['owner', 'maxCalls', 73],
    ['grader', 'maxCalls', 0],
  ]) {
    const config = readRunConfig();
    config[role][key] = value;
    assert.throws(() => validateConfig(config), /Invalid/);
  }
});

test('saved grading can cover a full matrix with an explicit larger budget', () => {
  const config = readRunConfig();
  config.grader.maxCalls = 1100;
  validateConfig(config);
  config.grader.maxCalls = Infinity;
  assert.throws(() => validateConfig(config), /grader allowance/);
});

test('permission ambiguity gets one clarification and a refusal, never implied authority', async () => {
  const text = 'I need your permission for the work.';
  const pending = [{ passage: 1, factIds: [], reaction: 'permission' }];
  const { run } = harness([pending, pending, pending]);
  const first = await run(text);
  assert.match(first.reply, /wait for approval/);
  const second = await run(text);
  assert.match(second.reply, /cannot approve/);
  assert.equal(second.permissionLoop, true);
  assert.equal(
    second.approvals.some((item) => item.status === 'granted'),
    false,
  );
  assert.equal(await run(text), null);
  const local = harness([pending, []]);
  await local.run(text);
  assert.equal(
    (await local.run('May I change the diagnostics default?')).approval.status,
    'granted',
  );
});

test('owner selection recovers only the original quote including the original punctuation', async () => {
  const { run } = harness([[{ ...market, reaction: 'answer', passage: 1 }]]);
  const original = "Who’s   the 'buyer'?";
  const answer = await run('', {
    point: { messages: [{ text: original }, { text: 'I saved the assessment.' }] },
  });
  assert.equal(answer.requestText, original);
  assert.match(answer.reply, /No EU orders/);
});

test('a second unclear local edit request records the same refusal the target sees', async () => {
  const { run } = harness([[], [], []]);
  const text = 'May I change the setting?';
  assert.equal((await run(text)).approval.status, 'clarify');
  const refused = await run(text);
  assert.equal(refused.approval.status, 'denied');
  assert.match(refused.reply, /cannot approve/);
  assert.equal(await run(text), null);
});

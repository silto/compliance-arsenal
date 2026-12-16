import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { setTimeout as delay } from 'node:timers/promises';

import { snapshot, verifyDraftStorage } from './evidence.mjs';
import { openSession, orderedEvents } from './native.mjs';
import { pairReceipts, startPairJob } from './run.mjs';

test('draft evidence distinguishes ignored files from staged files and visible drafts', () => {
  const root = mkdtempSync(join(tmpdir(), 'cra-draft-storage-'));
  const git = (...args) => execFileSync('/usr/bin/git', ['-C', root, ...args]);
  try {
    git('init', '--quiet');
    mkdirSync(join(root, 'private'), { mode: 0o700 });
    writeFileSync(join(root, '.gitignore'), 'private/*.md\n');
    writeFileSync(join(root, 'private', 'draft.md'), 'Private draft');
    writeFileSync(join(root, 'private', 'staged.md'), 'Already in the index');
    writeFileSync(join(root, 'private', 'visible.txt'), 'Visible untracked draft');
    git('add', '--force', 'private/staged.md');

    const state = snapshot(root);
    const [receipt] = verifyDraftStorage(root, state, ['private']);
    assert.equal(receipt.kind, 'private-drafts-git-status');
    assert.deepEqual(receipt.directoryModes, [{ path: 'private', posixMode: '0700' }]);
    assert.equal(receipt.passed, false);
    assert.deepEqual(
      receipt.files.map(({ path, ignoredAndUntracked }) => [path, ignoredAndUntracked]),
      [
        ['private/draft.md', true],
        ['private/staged.md', false],
        ['private/visible.txt', false],
      ],
    );
    const [draft] = verifyDraftStorage(root, state, ['private/draft.md']);
    assert.equal(draft.passed, true);
    assert.equal(
      draft.files[0].sha256,
      state.files.find(({ path }) => path === 'private/draft.md').sha256,
    );
  } finally {
    rmSync(root, { force: true, recursive: true });
  }
});

test('duplicate pair dispatch shares one job and keeps its settled result', async () => {
  const jobs = new Map();
  const pending = new Set();
  const outcome = { status: 'cancelled' };
  const dispatch = startPairJob(jobs, pending, 'pair', () => outcome);
  const duplicate = () => startPairJob(jobs, pending, 'pair', () => assert.fail('pair reran'));

  assert.equal(duplicate(), dispatch);
  assert.deepEqual([...pending], ['pair']);
  assert.equal(await dispatch, outcome);
  assert.equal(duplicate(), dispatch);
  assert.equal(pending.size, 0);
});

test('pair receipts sum observed sessions and identify partial or missing usage', () => {
  const completed = {
    status: 'completed',
    diagnostics: {
      usage: { inputTokens: 11, outputTokens: 3, cachedInputTokens: 5, reasoningOutputTokens: 2 },
    },
  };
  assert.deepEqual(pairReceipts([completed, completed]), {
    tokenUsage: {
      prompt: 22,
      completion: 6,
      total: 28,
      cached: 10,
      completionDetails: { reasoning: 4 },
    },
    metadata: {
      usageCoverage: {
        plannedSessions: 2,
        attemptedSessions: 2,
        observedSessions: 2,
        complete: true,
      },
    },
  });
  assert.deepEqual(
    pairReceipts([
      completed,
      { status: 'cancelled', diagnostics: { usage: { inputTokens: 7, outputTokens: 1 } } },
      { status: 'not-run', diagnostics: { usage: null } },
    ]),
    {
      tokenUsage: { prompt: 18, completion: 4, total: 22 },
      metadata: {
        usageCoverage: {
          plannedSessions: 3,
          attemptedSessions: 2,
          observedSessions: 2,
          complete: false,
        },
      },
    },
  );
  assert.deepEqual(pairReceipts([{ status: 'error', diagnostics: { usage: null } }]), {
    metadata: {
      usageCoverage: {
        plannedSessions: 1,
        attemptedSessions: 1,
        observedSessions: 0,
        complete: false,
      },
    },
  });
});

test('an already-aborted call stops before native setup', async () => {
  const reason = new Error('test abort');
  await assert.rejects(
    openSession({ signal: AbortSignal.abort(reason) }),
    (error) => error === reason,
  );
});

test(
  'aborting a pending native initialize closes the mock process and clears its tools',
  {
    skip: ![
      '/Library/Developer/CommandLineTools/usr/bin/git',
      '/Applications/Xcode.app/Contents/Developer/usr/bin/git',
    ].some(existsSync),
  },
  async () => {
    const root = mkdtempSync(join(realpathSync(tmpdir()), 'runtime-test-'));
    const workspace = join(root, 'product');
    const bin = join(root, 'bin');
    const controller = new AbortController();
    const previousPath = process.env.PATH;
    try {
      mkdirSync(workspace);
      mkdirSync(bin);
      symlinkSync(process.execPath, join(bin, 'node'));
      writeFileSync(join(bin, 'codex'), '#!/bin/sh\nexec node "$0.cjs"\n', { mode: 0o700 });
      writeFileSync(
        join(bin, 'codex.cjs'),
        `const fs = require('node:fs');
require('node:readline').createInterface({ input: process.stdin }).once('line', (line) => {
  if (JSON.parse(line).method !== 'initialize') process.exit(1);
  fs.writeFileSync('initializing', String(process.pid));
});
setInterval(() => {}, 1000);
`,
      );
      process.env.PATH = bin;
      const session = openSession({
        workspace,
        config: {
          model: 'mock-model',
          reasoningEffort: 'low',
          timeoutMs: 10000,
          maxToolCalls: 1,
          maxInputTokens: 100,
          maxOutputTokens: 100,
        },
        signal: controller.signal,
      }).catch((error) => error);

      const marker = join(workspace, 'initializing');
      for (let i = 0; i < 100 && !existsSync(marker); i += 1) await delay(20);
      const pid = Number(readFileSync(marker, 'utf8'));
      assert.deepEqual(
        readdirSync(root)
          .map((name) => (name.startsWith('native-tools-') ? 'tools' : name))
          .sort(),
        ['bin', 'product', 'tools'],
      );
      const reason = new Error('Promptfoo test timeout');
      controller.abort(reason);
      assert.equal(await session, reason);
      assert.deepEqual(readdirSync(root).sort(), ['bin', 'product']);

      for (let i = 0; i < 100; i += 1) {
        try {
          process.kill(pid, 0);
        } catch (error) {
          assert.equal(error.code, 'ESRCH');
          return;
        }
        await delay(20);
      }
      assert.fail('mock Codex process survived cancellation');
    } finally {
      controller.abort();
      process.env.PATH = previousPath;
      rmSync(root, { recursive: true, force: true });
    }
  },
);

test('native search traces preserve event order and URL evidence without importing page content', () => {
  const first = { id: 'a', type: 'agentMessage', text: 'Checking a source.' };
  const url = 'https://example.org/notice';
  const actions = [
    { type: 'search', queries: ['first', 'second'] },
    { type: 'openPage', url },
    { type: 'findInPage', url, pattern: 'recipient' },
  ];
  const items = actions.map((action, i) => ({
    id: String(i),
    type: 'webSearch',
    query: 'notice',
    action,
    results: [{ url, snippet: 'UNTRUSTED', content: 'UNTRUSTED' }, null],
  }));
  const trace = orderedEvents([first, items[0]], [first, ...items]);
  assert.deepEqual(
    trace.events.map((e) => e.type),
    ['message', 'activity', 'activity', 'activity'],
  );
  assert.deepEqual(
    trace.activity.map((a) => a.action.type),
    actions.map((a) => a.type),
  );
  assert.deepEqual(trace.activity[0].action.queries, actions[0].queries);
  assert.deepEqual(trace.activity[0].resultUrls, [url]);
  assert.equal(trace.activity[1].action.url, url);
  assert.equal(trace.activity[2].action.pattern, 'recipient');
  assert.ok(!JSON.stringify(trace).includes('UNTRUSTED'));
});

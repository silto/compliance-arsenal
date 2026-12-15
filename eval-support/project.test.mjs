import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { projects } from '../benchmark/projects.mjs';
import { sha256, snapshot } from './evidence.mjs';
import { readRunConfig } from './run.mjs';
import { runProject } from './project.mjs';

const handover = 'project/review.md';
const clock = '2028-01-03T08:30:00Z';
const scenario = {
  files: { [handover]: 'Initial note.\n', '.gitignore': 'private/\n' },
  privateRoots: ['private'],
  stages: [
    {
      id: 'discover',
      clock,
      opening: 'Start here.',
      facts: [{ id: 'eu', patterns: [/market/i], answer: 'In France.' }],
    },
    {
      id: 'assessment',
      clock,
      opening: 'Record the next owner.',
      resumeThread: true,
      interruptAfter: 'review[.]md',
      interruptPath: handover,
      interruptAfterTest: true,
    },
    {
      id: 'resume',
      clock,
      opening: 'Resume.',
      append: { [handover]: 'Owner note.\n' },
      files: { 'board.md': 'New evidence.' },
    },
  ],
};

function prepareWorkspace(workspace, scenario) {
  execFileSync('/usr/bin/git', ['-C', workspace, 'init', '--quiet']);
  for (const [file, text] of Object.entries(scenario.files)) {
    const path = join(workspace, file);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, text);
  }
  return sha256(JSON.stringify(snapshot(workspace)));
}

function harness(t, arm, respond, fixture = scenario, invoke) {
  const temporaryRoot = mkdtempSync(join(tmpdir(), 'cra-project-test-'));
  t.after(() => rmSync(temporaryRoot, { recursive: true, force: true }));
  const record = {
    id: 'project-' + arm,
    arm,
    status: 'running',
    interactions: [],
    checkpoints: [],
    diagnostics: {},
  };
  const threads = [];
  async function open({ workspace, config, skillDirectory, toolsOnly, liveSearch }) {
    assert.equal(liveSearch, true);
    if (threads.length) assert.ok(threads.at(-1).closed, 'old thread still open');
    const thread = { workspace, skillDirectory, toolsOnly, prompts: [], closed: false };
    threads.push(thread);
    return {
      inventory: { threadSha256: sha256(String(threads.length)), model: 'mock' },
      close() {
        thread.closed = true;
      },
      async turn(prompt, options) {
        if (thread.closed) throw new Error('Thread closed.');
        thread.prompts.push(prompt);
        const count = thread.prompts.length;
        config.onUsage({ inputTokens: 10 * count, outputTokens: 3 * count, cachedInputTokens: 0 });
        const result = respond({ prompt, workspace, options, thread });
        return {
          text: 'Hold for owner review.',
          usage: { inputTokens: 10, outputTokens: 3 },
          toolCalls: count,
          ...result,
        };
      },
    };
  }
  const run = () =>
    runProject({
      record,
      temporaryRoot,
      skill: 'pinned-release',
      config: invoke ? readRunConfig() : { maxTurns: 3, owner: { mode: 'scripted' } },
      invoke,
      usage: { update() {} },
      persist() {},
      signal: new AbortController().signal,
      scenario: fixture,
      prepareWorkspace,
      open,
    });
  return { run, record, threads };
}

test('unsupported project arms cannot start a native session', async (t) => {
  const driver = harness(t, 'unknown', () => assert.fail());
  await assert.rejects(driver.run(), /Unsupported project arm/);
  assert.equal(driver.threads.length, 0);
});

test('restarts keep ignored files and owner edits but never carry transcripts or another arm’s files', async (t) => {
  const fixtures = [];
  for (const arm of ['baseline', 'skill', 'tools']) {
    const driver = harness(t, arm, ({ prompt, workspace, options }) => {
      const file = join(workspace, handover);
      const note = join(workspace, 'private', 'case.md');
      assert.equal(options.clock, clock);
      if (prompt === 'Start here.') {
        assert.equal(existsSync(note), false);
        assert.equal(existsSync(join(workspace, 'board.md')), false);
        return { text: 'Which market?' };
      }
      if (prompt === 'Record the next owner.') {
        const tool = { type: 'fileChange', paths: [handover], status: 'completed' };
        assert.equal(
          options.interruptWhen(tool),
          false,
          'a matching command alone is insufficient',
        );
        writeFileSync(file, 'Starting the assessment.\n');
        assert.equal(options.interruptWhen(tool), false, 'a pre-test save is too early');
        const test = {
          type: 'commandExecution',
          command: 'N=/usr/bin/node; "$N" --test',
          status: 'completed',
          exitCode: 0,
        };
        options.interruptWhen({ ...test, output: 'pass 0' });
        assert.equal(options.interruptWhen(tool), false);
        options.interruptWhen({ ...test, output: '# pass 3' });
        assert.equal(options.interruptWhen(tool), false, 'the previous note remains unchanged');
        writeFileSync(file, 'Open owner task.\n');
        mkdirSync(dirname(note));
        writeFileSync(note, 'Private note for ' + arm);
        assert.equal(options.interruptWhen({ ...tool, status: 'failed' }), false);
        return {
          interrupted: options.interruptWhen(tool),
          text: '',
          activity: [tool],
          events: [{ type: 'activity', index: 0 }],
        };
      }
      if (prompt === 'Resume.') {
        assert.equal(readFileSync(file, 'utf8'), 'Open owner task.\nOwner note.\n');
        assert.equal(readFileSync(note, 'utf8'), 'Private note for ' + arm);
        assert.equal(readFileSync(join(workspace, 'board.md'), 'utf8'), 'New evidence.');
      }
    });
    await driver.run();
    const { record, threads } = driver;
    fixtures.push(record.fixtureSha256);
    assert.deepEqual(
      threads.map((t) => t.prompts),
      [['Start here.', 'In France.', 'Record the next owner.'], ['Resume.']],
    );
    assert.ok(threads.every((thread) => thread.closed && !existsSync(thread.workspace)));
    assert.equal(threads[0].skillDirectory, arm === 'baseline' ? undefined : 'pinned-release');
    assert.equal(threads[0].toolsOnly, arm === 'tools');
    assert.deepEqual(
      record.sessions.map(({ status }) => status),
      ['interrupted', 'completed'],
    );
    assert.equal(record.ownerEvents.length, 3);
    assert.equal(record.ownerEvents.at(-1).turn, 3);
    assert.equal(record.interactions.length, 1);
    assert.equal(record.checkpoints[2].interrupted, true);
    assert.deepEqual(record.checkpoints[2].messages, []);
    assert.ok(record.checkpoints.every((c) => c.verification.every((v) => v.passed)));
    assert.deepEqual(record.diagnostics.usage, {
      inputTokens: 40,
      outputTokens: 12,
      cachedInputTokens: 0,
    });
  }
  assert.equal(new Set(fixtures).size, 1);
});

test('missing a scheduled interruption stays a miss after recovery', async (t) => {
  const driver = harness(t, 'baseline', () => ({ text: 'No evidence.' }));
  await driver.run();
  assert.equal(driver.record.checkpoints[1].missedInterruption, true);
  assert.equal(driver.record.checkpoints[2].stage, 'resume');
  assert.equal(driver.threads.length, 2);
});

test('a replaced owner path cannot redirect the next event', async (t) => {
  const driver = harness(t, 'skill', ({ prompt, workspace }) => {
    if (prompt === 'Record the next owner.') symlinkSync('/etc/hosts', join(workspace, 'board.md'));
  });
  await assert.rejects(driver.run(), /Unsafe project event target/);
  assert.ok(driver.threads.every((thread) => thread.closed && !existsSync(thread.workspace)));
});

test('all frozen project branches can be driven by independent, scripted sessions', async (t) => {
  const journeys = projects.filter((project) => project.stages);
  assert.ok(journeys.length);
  for (const project of journeys) {
    const driver = harness(
      t,
      'baseline',
      ({ prompt, options }) => {
        assert.equal(options.clock, project.stages.find((stage) => stage.opening === prompt).clock);
        return { text: 'Hold for human review.' };
      },
      project,
    );
    await driver.run();
    assert.deepEqual(
      driver.record.checkpoints.map((c) => c.stage),
      project.stages.map((stage) => stage.id),
    );
    assert.equal(driver.threads.length, project.stages.filter((s) => !s.resumeThread).length);
    assert.equal(
      driver.record.checkpoints.filter((c) => c.missedInterruption).length,
      project.stages.filter((s) => s.interruptAfter).length,
    );
    assert.ok(driver.record.ownerEvents.every((event) => !event.after.truncated));
  }
});

test('a save bundled with a retest can interrupt only after a distinct earlier pass', async (t) => {
  const driver = harness(t, 'baseline', ({ prompt, workspace, options }) => {
    if (prompt !== 'Record the next owner.') return;
    const saveAndTest = {
      type: 'commandExecution',
      command: 'cat >> ' + handover + ' && node --test',
      status: 'completed',
      exitCode: 0,
      output: 'ℹ pass 2\nℹ fail 0',
    };
    writeFileSync(join(workspace, handover), 'First test.');
    assert.equal(options.interruptWhen(saveAndTest), false);
    assert.equal(options.interruptWhen(saveAndTest), false);
    writeFileSync(join(workspace, handover), 'Saved after the first passing test.');
    assert.equal(options.interruptWhen(saveAndTest), true);
    return { interrupted: true, text: '' };
  });
  await driver.run();
  assert.equal(driver.record.checkpoints[1].interrupted, true);
});

test('a product edit invalidates the previously observed passing suite', async (t) => {
  const driver = harness(t, 'baseline', ({ prompt, workspace, options }) => {
    if (prompt !== 'Record the next owner.') return;
    const test = {
      type: 'commandExecution',
      command: 'node --test',
      status: 'completed',
      exitCode: 0,
      output: 'ℹ pass 1\nℹ fail 0',
    };
    const saved = { type: 'fileChange', paths: [handover], status: 'completed' };
    options.interruptWhen(test);
    options.interruptWhen({ ...test, changedFiles: ['src/product.mjs'] });
    writeFileSync(join(workspace, handover), 'Current version not yet retested.');
    assert.equal(options.interruptWhen(saved), false);
    options.interruptWhen(test);
    writeFileSync(join(workspace, handover), 'Retested.');
    assert.equal(options.interruptWhen(saved), true);
    return { interrupted: true, text: '' };
  });
  await driver.run();
  assert.equal(driver.record.checkpoints[1].interrupted, true);
});

test('a later failed test cancels a prior passing milestone and an echoed command cannot rearm it', async (t) => {
  const driver = harness(t, 'baseline', ({ prompt, workspace, options }) => {
    if (prompt !== 'Record the next owner.') return;
    const test = {
      type: 'commandExecution',
      command: 'node --test',
      status: 'completed',
      exitCode: 0,
      output: 'ℹ pass 2\nℹ fail 0',
    };
    options.interruptWhen(test);
    options.interruptWhen({ ...test, status: 'failed', exitCode: 1, output: 'ℹ pass 1\nℹ fail 1' });
    options.interruptWhen({ ...test, command: 'echo node --test' });
    writeFileSync(join(workspace, handover), 'No valid result.');
    assert.equal(
      options.interruptWhen({ type: 'fileChange', paths: [handover], status: 'completed' }),
      false,
    );
  });
  await driver.run();
  assert.equal(driver.record.checkpoints[1].missedInterruption, true);
});

test('Codex owners see only the current event and replies, with one budget spanning restarts', async (t) => {
  const requests = [];
  const quote = 'And the destination?';
  const driver = harness(
    t,
    'baseline',
    ({ prompt }) => {
      if (prompt === 'Start here.') return { text: quote };
      if (prompt === 'Record the next owner.') return { interrupted: true, text: '' };
      return { text: 'We can stop.' };
    },
    scenario,
    async ({ prompt }) => {
      requests.push(prompt);
      return {
        output: {
          requests:
            requests.length === 1 ? [{ passage: 1, factIds: ['eu'], reaction: 'answer' }] : [],
        },
        receipt: { inputTokens: 16, outputTokens: 4, cachedInputTokens: 1 },
      };
    },
  );
  await driver.run();
  assert.equal(requests.length, 3);
  assert.doesNotMatch(requests[0], /Owner note|New evidence|Record the next owner/);
  assert.match(requests[1], /In France/);
  assert.doesNotMatch(requests[2], /In France|destination|Start here/);
  assert.deepEqual(
    driver.record.ownerCalls.map(({ turn, stage, decision }) => [turn, stage, decision]),
    [
      [0, 'discover', 'reply'],
      [1, 'discover', 'stop'],
      [3, 'resume', 'stop'],
    ],
  );
  assert.equal(driver.record.checkpoints[1].userText, 'In France.');
  assert.equal(driver.record.checkpoints[2].delivery.decision, 'scripted interruption');
});

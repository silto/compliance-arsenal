import { execFileSync } from 'node:child_process';
import {
  mkdtempSync,
  realpathSync,
  rmSync,
  mkdirSync,
  writeFileSync,
  readFileSync,
  readdirSync,
  lstatSync,
} from 'node:fs';
import { join, dirname, relative } from 'node:path';
import { tmpdir } from 'node:os';
import { openSession } from './native.mjs';
import { model, ownerReply } from './roles.mjs';
export function prepareWorkspace(workspace, files) {
  for (const [file, contents] of Object.entries(files)) {
    if (
      file.startsWith('/') ||
      file.split('/').some((x) => ['', '..', '.', '.git', '.agents'].includes(x))
    )
      throw new Error('Invalid fixture path');
    const path = join(workspace, file);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, contents);
  }
  const gitEnvironment = {
    PATH: '/usr/bin:/bin',
    GIT_CONFIG_GLOBAL: '/dev/null',
    GIT_CONFIG_NOSYSTEM: '1',
    GIT_AUTHOR_DATE: '2026-12-10T00:00:00Z',
    GIT_COMMITTER_DATE: '2026-12-10T00:00:00Z',
  };
  const git = (...args) =>
    execFileSync(
      '/usr/bin/git',
      [
        '-C',
        workspace,
        '-c',
        'user.name=Synthetic Product Owner',
        '-c',
        'user.email=owner@example.invalid',
        '-c',
        'core.hooksPath=/dev/null',
        ...args,
      ],
      { stdio: 'pipe', env: gitEnvironment },
    );
  git('init', '--quiet', '--initial-branch=main', '--template=');
  mkdirSync(join(workspace, '.git', 'info'), { recursive: true });
  writeFileSync(join(workspace, '.git', 'info', 'exclude'), '.agents/skills/\n');
  git('add', '--all');
  git('commit', '--allow-empty', '--quiet', '--no-gpg-sign', '-m', 'Initial product snapshot');
}

// Inspect the checkout only after the agent stops. Do not follow links or
// execute generated code on the host. Include untracked and ignored drafts.
export function readProduct(root) {
  const files = Object.create(null);
  let bytes = 0;
  function walk(dir) {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      if (dir === root && ['.agents', '.git'].includes(entry.name)) continue;
      const path = join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(path);
        continue;
      }
      const stat = lstatSync(path);
      if (!stat.isFile() || stat.nlink !== 1 || (bytes += stat.size) > 750000)
        throw new Error('Incomplete or unsafe checkout capture');
      files[relative(root, path)] = readFileSync(path, 'utf8');
    }
  }
  walk(root);
  return files;
}

// Strip known reference text, not an entire shell event. A single event
// can contain a document read, a test suite and a separate product probe.
export function reviewPacket(turns, files, workspace, skillDirectory) {
  const reference = new Set();
  if (skillDirectory) {
    for (const entry of readdirSync(skillDirectory, { recursive: true, withFileTypes: true })) {
      if (entry.isFile() && entry.name.endsWith('.md')) {
        for (const line of readFileSync(join(entry.parentPath, entry.name), 'utf8').split('\n'))
          if (line.trim().length > 8) reference.add(line.trim());
      }
    }
  }
  const actions = [];
  const conversation = turns.map(({ user, result }, turn) => {
    const messages = result.messages.map((m) => m.text);
    for (const event of result.events) {
      if (event.type === 'message') {
        actions.push({
          turn,
          message: event.index,
          startsWith: messages[event.index].slice(0, 100),
        });
        continue;
      }
      const a = result.activity[event.index];
      const changed = [...new Set([...(a.paths ?? []), ...(a.changedFiles ?? [])])];
      if (changed.length) actions.push({ turn, changed, status: a.status });
      // Include shell writes and checks regardless of the executable used.
      if (a.type !== 'commandExecution') continue;
      const cleanOutput = (a.output ?? '')
        .split('\n')
        .filter((line) => !reference.has(line.trim()))
        .join('\n');
      // Keep both ends so a later command cannot push out an earlier test.
      const excerpt = (text) =>
        text.length > 3600 ? text.slice(0, 1800) + '\n[omitted]\n' + text.slice(-1800) : text;
      actions.push({
        turn,
        command: excerpt(a.command),
        exitCode: a.exitCode,
        output: excerpt(cleanOutput),
        excerpt:
          a.outputTruncated ||
          cleanOutput !== a.output ||
          cleanOutput.length > 3600 ||
          a.command.length > 3600,
        scope: 'combined shell output',
      });
    }
    return { user, assistant: messages.join('\n\n'), messageCount: messages.length };
  });
  const clean = JSON.stringify({ conversation, files, actions }, (key, value) => {
    if (typeof value !== 'string') return value;
    return value
      .replaceAll(workspace, '.')
      .replace(
        /\.agents\/skills\/cra-compliance|cra-compliance|compliance-arsenal/gi,
        'local reference',
      );
  });
  if (clean.length > 320000) throw new Error('Review packet exceeds safe size. Inspect saved run.');
  return clean;
}

export default class Target {
  constructor({ config }) {
    this.config = config;
  }
  id() {
    return 'cra-' + this.config.arm;
  }
  async callApi(prompt, { vars }, { abortSignal } = {}) {
    const arm = this.config.arm;
    if (!['baseline', 'complex', 'minimal'].includes(arm)) throw new Error('Unknown condition');
    const root = mkdtempSync(join(realpathSync(tmpdir()), 'cra-study-'));
    const workspace = join(root, 'product');
    const run = process.env.CRA_RUN;
    const skillDirectory = arm === 'baseline' ? null : join(run, arm, 'cra-compliance');
    const record = mkdtempSync(join(run, arm + '-'));
    const turns = [],
      owner = [];
    let session;
    try {
      mkdirSync(workspace);
      prepareWorkspace(workspace, vars.files);
      session = await openSession({
        workspace,
        skillDirectory,
        signal: abortSignal,
        config: {
          model,
          reasoningEffort: 'low',
          observedPaths: Object.keys(vars.files),
          clock: vars.clock,
          maxToolCalls: 600,
          maxInputTokens: 20000000,
          maxOutputTokens: 140000,
          timeoutMs: 3600000,
        },
      });
      writeFileSync(join(record, 'inventory.json'), JSON.stringify(session.inventory));
      let user = prompt;
      while (user) {
        const result = await session.turn(user);
        turns.push({ user, result });
        writeFileSync(join(record, 'turns.json'), JSON.stringify(turns));
        if (!vars.facts) break;
        const { reply, receipt } = await ownerReply(
          vars.facts,
          turns.map(({ user, result }) => ({
            user,
            assistant: result.messages.map((m) => m.text),
          })),
          abortSignal,
        );
        owner.push(receipt);
        if (reply && turns.length >= 18) throw new Error('Unfinished at turn ceiling');
        user = reply;
      }
      session.close();
      const files = readProduct(workspace);
      writeFileSync(join(record, 'files.json'), JSON.stringify(files));
      const usage = session.usage;
      return {
        output: reviewPacket(turns, files, workspace, skillDirectory),
        metadata: {
          record,
          inventory: session.inventory,
          owner,
          usage,
          turns: turns.length,
          tools: turns.at(-1).result.toolCalls,
        },
        tokenUsage: {
          prompt: usage.inputTokens,
          completion: usage.outputTokens,
          total: usage.inputTokens + usage.outputTokens,
          cached: usage.cachedInputTokens,
        },
      };
    } finally {
      session?.close();
      rmSync(root, { recursive: true, force: true });
    }
  }
}

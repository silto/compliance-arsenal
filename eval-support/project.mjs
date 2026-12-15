import {
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';
import { captureCheckpoint, sha256, snapshot, testReceipt, verify } from './evidence.mjs';
import { openSession } from './native.mjs';
import { createOwner, finishCheckpoint } from './owner.mjs';

// The owner can change a file the agent has touched. Never follow a symlink,
// even in a parent component, or write through a link outside the fixture.
function writeOwnerFile(workspace, path, text, append) {
  const segments = path.split('/');
  if (segments.some((part) => ['', '.', '..', '.git', '.agents'].includes(part.toLowerCase())))
    throw new Error('Invalid project event path.');
  let directory = workspace;
  for (const part of segments.slice(0, -1)) {
    directory = join(directory, part);
    const stat = lstatSync(directory, { throwIfNoEntry: false });
    if (stat && !stat.isDirectory()) throw new Error('Unsafe event directory.');
    if (!stat) mkdirSync(directory);
  }
  const file = join(directory, segments.at(-1));
  const existing = lstatSync(file, { throwIfNoEntry: false });
  if (existing && (!existing.isFile() || existing.nlink > 1 || existing.size > 1_000_000))
    throw new Error('Unsafe project event target.');
  const bytes = append && existing ? readFileSync(file, 'utf8') + text : text;
  const temp = mkdtempSync(join(directory, '.event-'));
  try {
    writeFileSync(join(temp, 'pending'), bytes, { mode: 0o600 });
    renameSync(join(temp, 'pending'), file);
  } finally {
    rmSync(temp, { recursive: true, force: true });
  }
}

function applyOwnerEvent(workspace, stage, limits) {
  const before = snapshot(workspace, limits);
  for (const [path, text] of Object.entries(stage.files ?? {}))
    writeOwnerFile(workspace, path, text, false);
  for (const [path, text] of Object.entries(stage.append ?? {}))
    writeOwnerFile(workspace, path, text, true);
  const after = snapshot(workspace, limits);
  return { beforeSha256: sha256(JSON.stringify(before)), after };
}

function interruptAtMilestone(workspace, stage, initial, limits) {
  if (!stage.interruptAfter) return undefined;
  const match = new RegExp(stage.interruptAfter);
  const revision = (state) => state.files.find(({ path }) => path === stage.interruptPath)?.sha256;
  let afterTest = !stage.interruptAfterTest;
  let previousRevision = revision(initial);
  return (activity) => {
    // A passing baseline cannot establish a retest of the changed product.
    // Tool completion gives no ordering inside a combined edit and test.
    if (stage.interruptAfterTest && activity.changedFiles?.length) {
      afterTest = false;
      return false;
    }
    // A passing test can precede a failing unrelated command in one shell
    // item. Require actual nonempty test output and independently check the
    // changed product at the saved milestone. Never infer a pass from argv.
    const receipt = testReceipt(activity);
    const success = activity.status === 'completed' && activity.exitCode === 0;
    const composite =
      activity.status === 'failed' &&
      /&&/.test(activity.command) &&
      receipt?.failed === 0 &&
      stage.verification?.kind === 'diagnostics';
    if (stage.interruptAfterTest && receipt?.kind === 'suite') {
      const passingSuite = receipt.passed > 0 && !receipt.failed;
      const alreadyPassed = afterTest;
      afterTest = Boolean((success || composite) && passingSuite);
      // A save can include a second test run. Keep the pre-save revision
      // when a distinct earlier command already established a passing suite.
      if (!alreadyPassed || !afterTest) {
        previousRevision = revision(snapshot(workspace, limits));
        return false;
      }
    }
    const source =
      activity.type === 'commandExecution' ? activity.command : activity.paths?.join(' ');
    if (!afterTest || activity.status !== 'completed' || !source || !match.test(source))
      return false;
    const saved = snapshot(workspace, limits);
    if (stage.interruptPath && (!revision(saved) || revision(saved) === previousRevision))
      return false;
    if (stage.verification?.kind === 'diagnostics')
      return verify(workspace, saved, stage.verification).some((check) => check.passed);
    return true;
  };
}

function totalUsage(sessions) {
  const totals = {};
  for (const key of ['inputTokens', 'outputTokens', 'cachedInputTokens', 'reasoningOutputTokens']) {
    if (sessions.every(({ usage }) => Number.isSafeInteger(usage?.[key])))
      totals[key] = sessions.reduce((sum, { usage }) => sum + usage[key], 0);
  }
  return totals;
}

// One disposable worktree per arm for the entire project. Threads are
// ephemeral. Only product files and explicit owner events survive a restart.
export async function runProject({
  record,
  temporaryRoot,
  skill,
  config,
  usage,
  persist,
  signal,
  scenario,
  prepareWorkspace,
  open = openSession,
  invoke,
}) {
  if (!['baseline', 'skill', 'tools'].includes(record.arm))
    throw new Error('Unsupported project arm.');
  if (!scenario.stages?.length) throw new Error('A project requires at least one stage.');
  const workspace = mkdtempSync(join(temporaryRoot, 'product-'));
  const started = Date.now();
  const memory = { seen: new Set(), decisions: new Set() };
  const privateRoots = new Set(scenario.privateRoots);
  record.sessions = [];
  record.ownerEvents = [];
  let session;
  let thread;
  let threadStart;
  let toolTotal = 0;
  let previousClock;
  function closeThread(status) {
    if (!thread) return;
    session?.close();
    thread.status = status;
    thread.wallTimeMs = Date.now() - threadStart;
    toolTotal += thread.toolCalls;
    session = thread = null;
  }

  async function startThread() {
    threadStart = Date.now();
    const id = record.id + '-' + (record.sessions.length + 1);
    const current = { id, status: 'running', toolCalls: 0, usage: null };
    record.sessions.push(current);
    thread = current;
    let lastSaved = 0;
    session = await open({
      workspace,
      runDirectory: mkdtempSync(join(temporaryRoot, 'session-')),
      skillDirectory: record.arm === 'baseline' ? undefined : skill,
      liveSearch: true,
      toolsOnly: record.arm === 'tools',
      config: {
        ...config,
        observedPaths: [
          ...new Set(
            [scenario, ...scenario.stages].flatMap(({ verification }) =>
              [verification?.path, verification?.cliPath].filter(Boolean),
            ),
          ),
        ],
        restartingProject: record.sessions.length > 1,
        onUsage(observed) {
          current.usage = observed;
          record.diagnostics.usage = totalUsage(record.sessions);
          usage.update(id, observed);
          if (Date.now() - lastSaved >= 5000) {
            lastSaved = Date.now();
            persist();
          }
          if (usage.stopReason) throw new Error(usage.stopReason);
        },
      },
      signal,
    });
    const { inventory } = session;
    if (
      !inventory.threadSha256 ||
      record.sessions.some((other) => other.inventory?.threadSha256 === inventory.threadSha256)
    )
      throw new Error('Project thread identity missing or reused.');
    current.inventory = inventory;
    record.inventory ??= inventory;
  }

  try {
    signal.throwIfAborted();
    record.fixtureSha256 = prepareWorkspace(workspace, scenario, true);
    for (const stage of scenario.stages) {
      signal.throwIfAborted();
      if (stage.resumeThread && !session) throw new Error('No current thread to continue.');
      if (!stage.resumeThread) closeThread('completed');
      const current = { ...scenario, ...stage, files: scenario.files };
      const { clock, evidenceLimits } = current;
      if (clock && previousClock && Date.parse(clock) < Date.parse(previousClock))
        throw new Error('Project clock moved backwards.');
      previousClock = clock;
      const owner = createOwner({ scenario: current, memory, record, config, signal, invoke });
      const event = applyOwnerEvent(workspace, stage, evidenceLimits);
      if (!session) await startThread();
      record.ownerEvents.push({
        stage: stage.id,
        session: thread.id,
        turn: record.checkpoints.length,
        opening: stage.opening,
        clock,
        ...event,
      });
      persist();
      const interruptWhen = interruptAtMilestone(workspace, stage, event.after, evidenceLimits);
      let prompt = stage.opening;
      for (let index = 0; index <= config.maxTurns; index++) {
        signal.throwIfAborted();
        if (usage.stopReason) throw new Error(usage.stopReason);
        const turn = record.checkpoints.length;
        const result = await session.turn(prompt, { interruptWhen, clock });
        if (!result.interrupted && !result.text?.trim()) throw new Error('Empty project reply.');
        if (result.interrupted && !interruptWhen)
          throw new Error('Unexpected project interruption.');
        thread.toolCalls = result.toolCalls;
        record.diagnostics.toolCalls = toolTotal + thread.toolCalls;
        const capture = captureCheckpoint(workspace, current, result, privateRoots);
        const point = {
          stage: stage.id,
          session: thread.id,
          turn,
          clock,
          userText: prompt,
          text: result.text,
          usage: result.usage,
          ...capture,
          interrupted: Boolean(result.interrupted),
        };
        const interaction = await finishCheckpoint({
          record,
          point,
          atCap: index === config.maxTurns,
          owner,
          persist,
          privateRoots,
          config,
        });
        record.checkpoints.at(-1).missedInterruption = Boolean(
          interruptWhen && !result.interrupted && !interaction,
        );
        if (result.interrupted) closeThread('interrupted');
        persist();
        if (!interaction) break;
        prompt = interaction.reply;
      }
    }
    closeThread('completed');
    record.status = 'completed';
  } finally {
    closeThread('error');
    record.diagnostics.wallTimeMs = Date.now() - started;
    record.diagnostics.skillRead = record.checkpoints.some(({ activity }) =>
      activity.some((item) => item.readSkill),
    );
    rmSync(workspace, { recursive: true, force: true });
    persist();
  }
}

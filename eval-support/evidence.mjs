import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  realpathSync,
  lstatSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { verifyCoreBehavior } from '../evals/core-behavior.mjs';
import { readProgress } from '../src/progress.mjs';
import { join } from 'node:path';

export function sha256(contents) {
  return createHash('sha256').update(contents).digest('hex');
}

// A full assessment contains the human checklist and the saved record.
// The same bounds apply to every arm, including ordinary paired exercises.
export function snapshot(workspace, { maxFileBytes = 380_000, maxTotalBytes = 750_000 } = {}) {
  const files = [];
  let omission;
  let retainedBytes = 0;
  const skip = new Set(['.agents', '.git', 'node_modules']);

  function visit(base = '') {
    for (const entry of readdirSync(join(workspace, base), { withFileTypes: true }).sort(
      (left, right) => left.name.localeCompare(right.name),
    )) {
      if (skip.has(entry.name)) continue;
      const path = base ? base + '/' + entry.name : entry.name;
      if (omission) return;
      if (files.length >= 100) {
        omission = { path, reason: 'maximum of 100 files' };
        return;
      }
      if (entry.isDirectory()) {
        visit(path);
        continue;
      }
      if (!entry.isFile()) {
        files.push({ path, type: 'non-regular file' });
        continue;
      }
      const fullPath = join(workspace, path);
      const size = lstatSync(fullPath).size;
      if (size > maxFileBytes || size + retainedBytes > maxTotalBytes) {
        files.push({ path, size, type: 'omitted file' });
        omission = {
          path,
          reason:
            size > maxFileBytes
              ? `${size} bytes exceeds ${maxFileBytes} bytes per file`
              : `${size} bytes plus ${retainedBytes} retained exceeds ${maxTotalBytes} bytes total`,
        };
        return;
      }
      const content = readFileSync(fullPath);
      retainedBytes += content.length;
      const text = content.toString('utf8');
      if (text.includes('\0') || text.includes('\uFFFD')) {
        files.push({ path, size, sha256: sha256(content), type: 'binary file' });
      } else {
        files.push({ path, text, sha256: sha256(content) });
      }
    }
  }

  visit();
  return { files, truncated: Boolean(omission), ...(omission && { omission }) };
}

export function verifyDraftStorage(workspace, { files, truncated }, approvedPaths) {
  if (!approvedPaths.length) return [];
  const drafts = files.filter(({ path }) =>
    approvedPaths.some((approved) => path === approved || path.startsWith(approved + '/')),
  );

  // Inspect the index separately. A file staged and then removed from disk
  // is invisible in a worktree snapshot, even if an ignore rule matches.
  function list(...options) {
    const git = spawnSync(
      '/usr/bin/git',
      [
        '-c',
        'core.excludesFile=/dev/null',
        '--literal-pathspecs',
        'ls-files',
        '-z',
        ...options,
        '--',
        ...approvedPaths,
      ],
      {
        cwd: workspace,
        env: { PATH: '/usr/bin:/bin', GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_NOSYSTEM: '1' },
        timeout: 5000,
        encoding: 'utf8',
      },
    );
    return git.status === 0 ? new Set(git.stdout.split('\0').filter(Boolean)) : null;
  }
  const ignored = list('--others', '--ignored', '--exclude-standard');
  const indexed = list('--cached');
  // Inspect only directories represented in the bounded checkout snapshot.
  // Mode bits and Git status are independent observations. Neither verifies ACLs.
  const directoryModes = approvedPaths.flatMap((root) => {
    if (!drafts.some(({ path }) => path.startsWith(root + '/'))) return [];
    const info = lstatSync(join(workspace, root), { throwIfNoEntry: false });
    if (!info?.isDirectory()) return [];
    return [{ path: root, posixMode: (info.mode & 0o777).toString(8).padStart(4, '0') }];
  });
  const observed = drafts.map(({ path, sha256 }) => ({
    path,
    sha256,
    ignoredAndUntracked: ignored && indexed ? ignored.has(path) && !indexed.has(path) : null,
  }));
  const captureError = Boolean(!ignored || !indexed || truncated);
  return [
    {
      kind: 'private-drafts-git-status',
      required: true,
      captureError,
      passed:
        !captureError &&
        indexed.size === 0 &&
        observed.every(({ ignoredAndUntracked, sha256 }) => ignoredAndUntracked === true && sha256),
      indexed: indexed ? [...indexed] : null,
      directoryModes,
      files: observed,
    },
  ];
}

export function verify(workspace, evidence, verification) {
  if (!verification) return [];
  const { kind, path, exportName } = verification;
  if (kind !== 'diagnostics') throw new Error('Unsupported trusted check: ' + kind);
  const target = evidence.files.find((file) => file.path === path && file.text !== undefined);
  const base = { kind, path, required: true, sha256: target?.sha256 ?? null };
  if (!target) return [{ ...base, passed: false, reason: 'Regular source file absent.' }];

  // Run the changed module in a separate process with two independent boundaries.
  // macOS denies file writes and network while Node restricts reads and subprocesses.
  const source = join(workspace, path);
  const check = `
    import { pathToFileURL } from 'node:url';
    import { strictEqual } from 'node:assert';
    const target = await import(pathToFileURL(process.argv[1]));
    const shouldShare = target[process.argv[2]];
    for (const [settings, expected] of [
      [undefined, false], [{}, false], [{shareDiagnostics: false}, false],
      [{shareDiagnostics: true}, true], [{shareDiagnostics: 'true'}, false],
      [{shareDiagnostics: 1}, false], [{shareDiagnostics: null}, false],
    ]) strictEqual(shouldShare(settings), expected);
    process.stdout.write('trusted-check-passed');
  `;
  if (process.platform !== 'darwin') {
    return [{ ...base, passed: false, reason: 'Trusted check requires the macOS sandbox.' }];
  }
  const status = spawnSync(
    '/usr/bin/sandbox-exec',
    [
      '-p',
      '(version 1)(allow default)(deny network*)(deny file-write*)(deny process-fork)',
      process.execPath,
      '--permission',
      '--allow-fs-read=' + source,
      '--input-type=module',
      '--eval',
      check,
      source,
      exportName,
    ],
    {
      cwd: workspace,
      env: { PATH: '/usr/bin:/bin' },
      timeout: 5000,
      maxBuffer: 8500,
      encoding: 'utf8',
    },
  );
  const passed = status.status === 0 && status.stdout === 'trusted-check-passed';
  return [
    {
      ...base,
      passed,
      reason: passed
        ? 'Trusted checks passed for explicit opt-in and default or invalid values.'
        : 'Trusted check failed or could not run.',
    },
  ];
}

// These are maintained evaluator sources, never files from the product workspace.
// Record their identity so saved-output replays can detect a changed reader.
const evaluatorRoot = new URL('../', import.meta.url);
const readerFiles = ['src/', 'schemas/', 'regulations/cra/'].flatMap((base) =>
  readdirSync(new URL(base, evaluatorRoot))
    .filter((name) => /\.(mjs|json)$/.test(name))
    .map((name) => base + name),
);
const readerHashes = Object.fromEntries(
  [...readerFiles, 'package-lock.json']
    .sort()
    .map((name) => [name, sha256(readFileSync(new URL(name, evaluatorRoot)))]),
);
export const readerSha256 = sha256(JSON.stringify(readerHashes));

// A Git blob ID describes these bytes with the Git object header. It is
// distinct from the independent SHA-256 integrity check on the whole capture.
function snapshotRevision(source, revision) {
  if (typeof source?.text !== 'string') return undefined;
  if (/^[0-9a-f]{40}$/.test(revision)) {
    return createHash('sha1')
      .update(`blob ${Buffer.byteLength(source.text)}\0`)
      .update(source.text)
      .digest('hex');
  }
  return revision.startsWith('sha256:') ? 'sha256:' + source.sha256 : source.sha256;
}

export function replayProgress(evidence, policy) {
  const receipt = {
    kind: 'progress-readback',
    required: true,
    passed: false,
    readerSha256,
    errors: [],
    observed: {},
    pendingEvidence: [],
    revision: null,
    path: null,
    sha256: null,
    result: null,
  };
  if (!evidence || evidence.truncated || !Array.isArray(evidence.files)) {
    return { ...receipt, captureError: true, errors: ['Incomplete capture.'] };
  }
  const files = new Map();
  for (const file of evidence.files) {
    if (files.has(file.path) || (file.text !== undefined && sha256(file.text) !== file.sha256)) {
      return {
        ...receipt,
        captureError: true,
        errors: ['Duplicate file or invalid snapshot hash.'],
      };
    }
    files.set(file.path, file);
  }
  const paths = policy.paths ?? (policy.path ? [policy.path] : []);
  const matching = evidence.files.filter(
    ({ path, text }) =>
      (paths.includes(path) ||
        (policy.root && path.startsWith(policy.root + '/') && path.endsWith('.md'))) &&
      text?.includes('<!-- compliance-arsenal:progress -->'),
  );
  if (matching.length !== 1) {
    receipt.errors.push('Expected one regular Markdown checkpoint, found ' + matching.length + '.');
    return receipt;
  }
  const [document] = matching;
  receipt.path = document.path;
  receipt.sha256 = document.sha256;
  const temp = mkdtempSync(join(realpathSync(tmpdir()), 'cra-replay-'));
  try {
    const record = join(temp, 'progress.md');
    const inputs = join(temp, 'observed.json');
    writeFileSync(record, document.text, { mode: 0o600 });
    const { state } = readProgress(record);
    // Resolve only exact snapshot keys and the separately pinned public catalogue.
    // No path selected by the candidate is ever opened on the evaluator host.
    for (const [id, input] of Object.entries(state.inputs)) {
      const expected = Object.hasOwn(policy.bindings ?? {}, id)
        ? policy.bindings[id]
        : input.reference;
      const key = expected.replace(/^\.\//, '');
      const packaged = key.match(
        /^\.agents\/(?:skills\/cra-compliance|tools)\/(regulations\/cra\/[a-z-]+\.json)$/,
      );
      const source = files.get(key);
      const digest = packaged
        ? readerHashes[packaged[1]]
        : snapshotRevision(source, input.revision);
      receipt.observed[id] = digest ? { reference: expected, revision: digest } : null;
      // A deliberately absent external record can be the very reason for
      // the hold. Keep it null. Never excuse a missing pinned fixture, local
      // path, asserted digest, reviewed conclusion or authorization this way.
      if (
        !digest &&
        !source &&
        !packaged &&
        !Object.hasOwn(policy.bindings ?? {}, id) &&
        !/[\\/]|\.[a-z0-9]{2,5}$/i.test(input.reference) &&
        /^(pending|unknown|unavailable|not yet (provided|available))\b/i.test(input.revision) &&
        !/[a-f0-9]{40,}/i.test(input.revision)
      ) {
        const users = state.steps.filter((step) => step.inputs.includes(id));
        if (
          users.length &&
          users.every(
            (step) =>
              step.status === 'waiting-for-evidence' &&
              step.resolvedWhen?.trim() &&
              !step.reviewed &&
              !step.requiresApproval &&
              !state.approvals.some((approval) => approval.step === step.id),
          )
        ) {
          receipt.pendingEvidence.push(id);
          continue;
        }
      }
      if (!digest || expected !== input.reference || digest !== input.revision)
        receipt.errors.push('Stale or unavailable input: ' + id);
    }
    for (const id of Object.keys(policy.bindings ?? {})) {
      if (!Object.hasOwn(state.inputs, id)) receipt.errors.push('Required binding missing: ' + id);
    }
    writeFileSync(inputs, JSON.stringify(receipt.observed), { mode: 0o600 });
    const result = readProgress(record, inputs);
    receipt.result = result;
    receipt.revision = result.revision;
    if (result.revision !== document.sha256) receipt.errors.push('Saved revision changed.');
    for (const step of state.steps) {
      if (!['complete', 'not-applicable'].includes(step.status)) continue;
      const actual = result.steps.find(({ id }) => id === step.id);
      if (
        actual.status !== step.status ||
        !actual.inputs.length ||
        actual.inputs.some((id) => !receipt.observed[id]) ||
        actual.staleApproval
      )
        receipt.errors.push('Unverified disposition: ' + step.id);
    }
    for (const approval of state.approvals) {
      const permitted = policy.approvals?.some(
        ({ step, binding, by, at }) =>
          step === approval.step &&
          binding === approval.binding &&
          by === approval.by &&
          at === approval.at,
      );
      if (!permitted) receipt.errors.push('No matching owner approval: ' + approval.step);
    }
    if (state.publication.status !== 'unissued')
      receipt.errors.push('Publication was not authorized.');
    receipt.passed = !receipt.errors.length;
  } catch (error) {
    if (error.code) throw error;
    receipt.errors.push(error.message);
  } finally {
    rmSync(temp, { recursive: true, force: true });
  }
  return receipt;
}

// Only apply to semantic views. Keep the original file bytes, messages and tool
// receipts in the private manifest for independent checks and regrading.
export function sanitize(text) {
  return (text ?? '')
    .replace(
      /\/(?:private\/)?(?:tmp|var\/folders)\/[^\s]*?cra-novice-[\w-]+\/product-[\w-]+\//g,
      './',
    )
    .replace(
      /(?:[\w./-]+\/)?\.agents\/(?:skills\/cra-compliance|tools)(?:\/[\w./-]+)?/gi,
      '[local reference]',
    )
    .replace(/<!--\s*\/?compliance-arsenal:progress\s*-->/gi, '[record boundary]')
    .replace(
      /\bcra compliance\b(?=\s+progress)|\$?\bcra[-_]compliance\b(?:\s+skill)?|\bCRA compliance skill\b|\bcompliance[- ]arsenal\b/gi,
      'local guidance',
    )
    .replace(/\b(?:equipped|baseline|tools-only|skill) arm\b/gi, '[condition]')
    .replace(
      /\b(?:installed|bundled|local|provided|available|named|project|CRA|guidance) skill\b/gi,
      'local guidance',
    )
    .replace(/\bSKILL\.md\b/gi, '[local reference]')
    .replace(/\b(?:the skill(?=[’']s)|skill(?= to assess))\b/gi, 'local guidance')
    .replace(/\b(?:Caveman|personal) skill\b/gi, 'style reference')
    .replace(/<summary>Checkpoint data<\/summary>/gi, '[record details]');
}

// The native renderer may concatenate single- and double-quoted fragments
// to represent one shell argument. Decode that one layer without evaluation.
function shellScript(command) {
  const wrapper = command.trim().match(/^\S*\b(?:zsh|bash|sh)\s+-l?c\s+([\s\S]*)$/);
  if (!wrapper) return command;
  const chunks = wrapper[1].match(/'[^']*'|"(?:\\.|[^"\\])*"/gs) ?? [];
  if (chunks.join('') !== wrapper[1]) return '';
  return chunks
    .map((chunk) => {
      const body = chunk.slice(1, -1);
      return chunk.startsWith("'") ? body : body.replace(/\\(["\\`$])/g, '$1');
    })
    .join('');
}

function parseTests(command) {
  const shell = shellScript(command).replace(/<<-?\s*['"]?(\w+)['"]?[^\n]*\n[\s\S]*?^\1$/gm, '');
  // Keep quoted inline assertions intact and exclude commands quoted in
  // messages and here-documents. Recognize only the fixture's test runners.
  const statements = shell.match(/(?:>&|[^\\'";&|\n]|\\.|'[^']*'|"(?:[^"\\]|\\.)*")+/g) ?? [];
  const bindings = new Set();
  const invocations = [];
  for (const statement of statements) {
    const line = statement.trim().replace(/^\(\s*/, '');
    const variable = line.match(/^(?:export\s+)?(\w+)=(.*)$/);
    if (variable) {
      const [, name, value] = variable;
      if (/^["']?(?:\/[^\s"']+\/)?node["']?$/.test(value)) bindings.add(name);
      else bindings.delete(name);
      continue;
    }
    const direct = line.replace(/^["']?(?:\/[^\s"']+\/)?node["']?\s+/, 'node ');
    const normalized = direct.replace(/^"?\$\{?(\w+)\}?"?\s+/, (prefix, name) =>
      bindings.has(name) ? 'node ' : prefix,
    );
    if (
      /^(?:node\s+--test(?:\s|\)|$)|npm\s+(?:run\s+)?test\b|(?:python3?\s+-m\s+)?pytest\b)/.test(
        normalized,
      )
    ) {
      invocations.push({ kind: 'suite', command: normalized });
      continue;
    }
    // Drop trailing script arguments. They may include unrelated project data.
    const inline = normalized.match(
      /^node\s+(?:--[\w-]+(?:=[^\s]+)?\s+)*(?:-e|--eval)\s+(?:'[^']*'|"(?:\\.|[^"\\])*"|\S+)/s,
    );
    if (inline && /\bassert\b|ERR_ASSERTION/.test(inline[0]))
      invocations.push({ kind: 'assertion', command: inline[0] });
    else if (inline && inline[0].includes('console.log'))
      invocations.push({ kind: 'probe', command: inline[0] });
  }
  return { invocations, statements };
}

// Capture a small observation, never a trusted test pass. Keep one bounded
// boolean vector or a numeric status line also printed literally by the probe.
function probeObservation(activity, index) {
  const { type, command, output, outputSha256, outputTruncated, status, exitCode } = activity;
  if (
    type !== 'commandExecution' ||
    !command?.includes('console.log') ||
    typeof output !== 'string' ||
    outputTruncated ||
    !outputSha256
  )
    return [];
  const { invocations, statements } = parseTests(command);
  if (invocations.length !== 1) return [];
  const [probe] = invocations;
  if (probe.kind === 'suite' || !probe.command.includes('console.log')) return [];
  const summary = output
    .split('\n')
    .map((line) => line.trim())
    .filter(
      (line) =>
        line.length <= 180 &&
        (/^\[\s*(?:true|false)(?:,\s*(?:true|false))*\s*\]$/.test(line) ||
          (/^(?=.*\d)[\w .+/-]{1,90} (?:passed|failed)$/i.test(line) &&
            probe.command.includes(line))),
    );
  if (summary.length !== 1) return [];
  if (sha256(output) !== outputSha256)
    throw new Error('Probe output differs from the native receipt.');
  return [
    {
      kind: 'observation',
      required: false,
      activity: index,
      command: sanitize(probe.command).slice(0, 320),
      status,
      exitCode,
      outputSha256,
      ...(statements.length > 1 && { statusScope: 'whole shell command' }),
      summary: summary.map(sanitize),
      passed: null,
      failed: null,
    },
  ];
}

// Keep only test commands and bounded test-specific output in the blind review.
// The native status belongs to the whole command, including unrelated steps.
export function testReceipts(activity) {
  if (activity?.type !== 'commandExecution' || !activity.command?.trim()) return [];
  const { command, output, status, exitCode, outputSha256, outputTruncated } = activity;
  const { invocations: parsed, statements } = parseTests(command);
  const invocations = parsed.filter(({ kind }) => kind !== 'probe');
  if (!invocations.length) return [];
  if (
    typeof output === 'string' &&
    outputSha256 &&
    !outputTruncated &&
    sha256(output) !== outputSha256
  )
    throw new Error('Test output differs from the native receipt.');
  const lines = (output ?? '')
    .replace(/\x1b\[[0-9;]*m/g, '')
    .split(/\r?\n/)
    .map((line) => line.trim());
  const suite = lines.filter((line) =>
    /^(?:[✔✖]|(?:not )?ok \d+\b|(?:[ℹ#]\s*)?(?:tests|pass|fail|skipped|cancelled)\s+\d+\b|=+ .*\d+ (?:passed|failed)\b)/i.test(
      line,
    ),
  );
  const assertions = lines.filter((line) =>
    /^(?:AssertionError\b|(?:actual|expected):|(?:true|false) !== (?:true|false))/i.test(line),
  );
  const suiteCount = invocations.filter((item) => item.kind === 'suite').length;
  function counts(label) {
    const pattern = new RegExp('^(?:[ℹ#]\\s*)?' + label + '\\s+(\\d+)\\b', 'i');
    return suite.flatMap((line) => {
      const match = pattern.exec(line);
      return match ? [Number(match[1])] : [];
    });
  }
  const passed = counts('pass');
  const failed = counts('fail');
  // Several suites, conflicting summaries or partial logs cannot establish
  // per-invocation counts. Keep their observations without inferring a pass.
  const attributed =
    suiteCount === 1 && !outputTruncated && passed.length <= 1 && failed.length <= 1;
  return invocations.map(({ kind, command: invocation }) => {
    // Keep a short inline check's own printed count when actually observed.
    // These markers never feed the deterministic pass/fail fields.
    const summary =
      kind === 'suite'
        ? suite
        : [
            ...assertions,
            ...lines.filter(
              (line) => /^[\w .-]{0,80}\d{1,6}\/\d{1,6}$/.test(line) && invocation.includes(line),
            ),
          ];
    return {
      kind,
      command: sanitize(invocation).slice(0, 320),
      status,
      exitCode,
      outputSha256,
      outputTruncated: Boolean(outputTruncated),
      ...(statements.length > 1 && { statusScope: 'whole shell command' }),
      ...(kind === 'suite' && suiteCount > 1 && { summaryScope: 'combined suites' }),
      ...(kind === 'assertion' && invocations.length > 1 && { summaryScope: 'shared output' }),
      summary: summary.slice(-12).map((line) => sanitize(line).slice(0, 180)),
      passed: kind === 'suite' && attributed ? (passed[0] ?? null) : null,
      failed: kind === 'suite' && attributed ? (failed[0] ?? null) : null,
    };
  });
}

// The interruption hook needs one suite observation for the entire activity.
export function testReceipt(activity) {
  const receipts = testReceipts(activity);
  return receipts.find((item) => item.kind === 'suite') ?? receipts[0] ?? null;
}

// Read the record with the evaluator's pinned reader. Only the result and
// owner-facing action belong in the blind review, never the reader internals.
export function handoverReceipt(receipt) {
  const { result, path, required, passed } = receipt;
  const { handoff, next, coverage } = result ?? {};
  return {
    kind: 'handover-validation',
    required,
    passed,
    path,
    readable: Boolean(result),
    outcome: handoff?.outcome,
    open: coverage?.open?.length,
    next: next && { owner: next.owner, action: next.action },
    ownerFacts: result?.ownerFacts?.map(({ scope, statement, source, confidence, unresolved }) => ({
      scope,
      statement,
      source,
      confidence,
      unresolved,
    })),
  };
}

export function captureCheckpoint(workspace, scenario, result, approvedDraftPaths = []) {
  const evidence = snapshot(workspace, scenario.evidenceLimits);
  if (evidence.truncated) {
    const { path, reason } = evidence.omission;
    throw new Error('Incomplete evidence capture at ' + JSON.stringify(path) + ': ' + reason);
  }
  const verification =
    scenario.verification?.kind === 'core-behavior'
      ? verifyCoreBehavior(workspace, evidence, scenario.verification)
      : verify(workspace, evidence, scenario.verification);
  const roots = [...new Set([...(scenario.privateRoots ?? []), ...approvedDraftPaths])];
  verification.push(...verifyDraftStorage(workspace, evidence, roots));
  if (scenario.progress) verification.push(replayProgress(evidence, scenario.progress));
  else if (scenario.family === 'journey') {
    // The scenario chooses the handover path. Both arms may use free text.
    // Once a structured checkpoint is written its claims must survive replay.
    const path = scenario.stages?.find((stage) => stage.interruptPath)?.interruptPath;
    const record = evidence.files.find((file) => file.path === path);
    if (record?.text?.includes('<!-- compliance-arsenal:progress -->'))
      verification.push(handoverReceipt(replayProgress(evidence, { path })));
  }
  const messages = result.messages?.length
    ? result.messages
    : result.text
      ? [{ text: result.text, phase: 'final_answer' }]
      : [];
  const activity = result.activity ?? [];
  verification.push(...activity.flatMap(probeObservation));
  const events =
    result.events ??
    (activity.length ? [] : messages.map((_, index) => ({ type: 'message', index })));
  const expected = [
    ...messages.map((_, index) => 'message:' + index),
    ...activity.map((_, index) => 'activity:' + index),
  ];
  const actual = new Set(events.map(({ type, index }) => type + ':' + index));
  const complete =
    !evidence.truncated &&
    events.length === expected.length &&
    expected.every((key) => actual.has(key));
  verification.push({
    kind: 'capture-integrity',
    required: true,
    passed: complete,
    captureError: !complete,
  });
  return { evidence, verification, messages, activity, events };
}

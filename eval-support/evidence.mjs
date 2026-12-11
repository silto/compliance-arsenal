import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { lstatSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

export function sha256(contents) {
  return createHash('sha256').update(contents).digest('hex');
}

export function snapshot(workspace, { maxFileBytes = 48_000, maxTotalBytes = 250_000 } = {}) {
  const files = [];
  let truncated = false;
  let retainedBytes = 0;
  const skip = new Set(['.agents', '.git', 'node_modules']);

  function visit(base = '') {
    for (const entry of readdirSync(join(workspace, base), { withFileTypes: true }).sort(
      (left, right) => left.name.localeCompare(right.name),
    )) {
      if (skip.has(entry.name)) continue;
      const path = base ? base + '/' + entry.name : entry.name;
      if (files.length >= 100) {
        truncated = true;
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
        truncated = true;
        continue;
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
  return { files, truncated };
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

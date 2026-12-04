import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import {
  chmodSync,
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  readlinkSync,
  realpathSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { devNull, tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const toolkit = realpathSync(fileURLToPath(new URL('../', import.meta.url)));
const cli = join(toolkit, 'src', 'cli.mjs');
const guide = 'docs/CRA-REPORTING.md';
const preparationGuide = 'docs/CRA-GETTING-STARTED.md';
const profile = 'compliance/cra/reporting-profile.json';
const template = 'compliance/cra/reporting-profile.template.json';
const ignoreRules = 'compliance/cra/.gitignore';
const cases = 'compliance/cra/cases';
const storagePolicy = 'compliance/cra/case-storage.json';
const privateDestination = 'compliance/cra/case-destination.json';
const toolkitPath = 'compliance/cra/toolkit-path';
const localStorage = ['--case-storage', 'local'];
const externalStorage = ['--case-storage', 'external'];
const startMarker = '<!-- compliance-arsenal:incident-intake:start -->';
const endMarker = '<!-- compliance-arsenal:incident-intake:end -->';
const commandEnvironment = {
  ...process.env,
  GIT_CONFIG_GLOBAL: devNull,
  GIT_CONFIG_NOSYSTEM: '1',
  GIT_CONFIG_COUNT: '0',
};
for (const name of ['GIT_DIR', 'GIT_WORK_TREE', 'GIT_INDEX_FILE', 'CRA_TOOLKIT_DIR']) {
  delete commandEnvironment[name];
}

function run(command, args) {
  const result = spawnSync(command, args, {
    encoding: 'utf8',
    env: commandEnvironment,
    timeout: 5000,
  });
  assert.ifError(result.error);
  return result;
}

function localGit(repo, ...args) {
  return run('git', ['-C', repo, ...args]);
}

function testRepo(t) {
  const workspace = mkdtempSync(join(tmpdir(), 'cra-init-test-'));
  t.after(() => rmSync(workspace, { recursive: true, force: true }));
  const repo = join(workspace, 'product');
  mkdirSync(repo);
  const git = localGit(repo, 'init', '--quiet', '--template=');
  assert.equal(git.status, 0, git.stderr);
  return { workspace, repo };
}

function write(repo, relativePath, bytes) {
  const target = join(repo, relativePath);
  mkdirSync(dirname(target), { recursive: true });
  writeFileSync(target, bytes);
}

function read(repo, relativePath) {
  return readFileSync(join(repo, relativePath), 'utf8');
}

function mode(repo, relativePath) {
  return lstatSync(join(repo, relativePath)).mode & 0o777;
}

function snapshot(root) {
  const result = new Map();
  function walk(directory, relativeDirectory) {
    for (const name of readdirSync(directory).sort()) {
      if (relativeDirectory === '' && name === '.git') continue;
      const path = join(directory, name);
      const relativePath = join(relativeDirectory, name);
      const metadata = lstatSync(path);
      const permission = metadata.mode & 0o777;
      if (metadata.isSymbolicLink()) {
        result.set(relativePath, ['symlink', readlinkSync(path)]);
      } else if (metadata.isDirectory()) {
        result.set(relativePath, ['directory', permission]);
        walk(path, relativePath);
      } else {
        result.set(relativePath, ['file', permission, readFileSync(path)]);
      }
    }
  }
  walk(root, '');
  return result;
}

function runInit(repo, ...flags) {
  return run(process.execPath, [cli, 'init', '--repo', repo, ...flags]);
}

function succeeds(repo, ...flags) {
  const result = runInit(repo, ...flags);
  assert.equal(result.status, 0, result.stderr);
  const receipt = JSON.parse(result.stdout);
  assert.ok(Array.isArray(receipt.changes));
  assert.ok(
    receipt.changes.every(
      ({ action, path }) => ['create', 'update'].includes(action) && typeof path === 'string',
    ),
  );
  assert.ok(Array.isArray(receipt.reused));
  assert.ok(Array.isArray(receipt.nextSteps));
  return receipt;
}

function assertConflict(repo, diagnostic, ...flags) {
  const before = snapshot(repo);
  const result = runInit(repo, '--apply', ...flags);
  assert.notEqual(result.status, 0);
  assert.equal(result.stdout, '');
  assert.match(result.stderr, diagnostic);
  assert.deepEqual(snapshot(repo), before);
}

function assertIgnored(repo, relativePath) {
  const result = localGit(repo, 'check-ignore', '--quiet', '--', relativePath);
  assert.equal(result.status, 0, result.stderr || relativePath);
}

test('fresh initialization previews the repository changes and requests a storage choice before applying', (t) => {
  const { repo } = testRepo(t);
  const before = snapshot(repo);
  const preview = succeeds(repo);

  assert.equal(preview.mode, 'preview');
  assert.equal(preview.caseStorage, null);
  const previewPaths = preview.changes.map(({ path }) => path);
  for (const expected of ['AGENTS.md', guide, template, toolkitPath]) {
    assert.ok(previewPaths.includes(expected), `missing preview path: ${expected}`);
  }
  assert.ok(preview.nextSteps.some((step) => /local/i.test(step) && /external/i.test(step)));
  assert.deepEqual(snapshot(repo), before);
  assertConflict(repo, /case-storage|storage choice|local.*external/i);
});

test('local storage initialization previews without writing, applies once, and reruns idempotently', (t) => {
  const { repo } = testRepo(t);
  const before = snapshot(repo);
  const preview = succeeds(repo, ...localStorage);

  assert.equal(preview.mode, 'preview');
  assert.equal(preview.caseStorage, 'local');
  assert.ok(
    preview.changes.some(({ path, action }) => path === storagePolicy && action === 'create'),
  );
  assert.deepEqual(snapshot(repo), before);

  const applied = succeeds(repo, '--apply', ...localStorage);
  assert.equal(applied.mode, 'apply');
  assert.equal(applied.caseStorage, 'local');
  assert.deepEqual(applied.changes, preview.changes);
  const agents = read(repo, 'AGENTS.md');
  assert.equal(agents.split(startMarker).length, 2);
  assert.equal(agents.split(endMarker).length, 2);
  assert.match(agents, /docs\/CRA-REPORTING\.md/);
  assert.ok(agents.includes(preparationGuide));
  assert.ok(existsSync(join(read(repo, toolkitPath).trimEnd(), preparationGuide)));
  assert.match(read(repo, guide), /CRA_TOOLKIT_DIR/);
  assert.match(read(repo, guide), /compliance\/cra\/toolkit-path/);
  assert.equal(read(repo, toolkitPath), toolkit + '\n');
  if (process.platform !== 'win32') {
    assert.equal(mode(repo, toolkitPath), 0o600);
    assert.equal(mode(repo, cases), 0o700);
  }
  assertIgnored(repo, toolkitPath);
  assertIgnored(repo, `${cases}/illustration.json`);
  assert.deepEqual(JSON.parse(read(repo, storagePolicy)), { mode: 'local' });
  assert.equal(existsSync(join(repo, privateDestination)), false);

  const profileTemplate = JSON.parse(read(repo, template));
  assert.equal(profileTemplate.schemaVersion, 1);
  assert.deepEqual(profileTemplate.product.manufacturer, {
    name: null,
    reportingCountry: null,
    coordinator: null,
  });
  assert.equal(profileTemplate.reporting.primaryRole, null);
  assert.deepEqual(profileTemplate.product.releases, []);
  assert.equal(existsSync(join(repo, profile)), false);

  const after = snapshot(repo);
  const rerun = succeeds(repo, '--apply');
  assert.equal(rerun.caseStorage, 'local');
  assert.deepEqual(rerun.changes, []);
  assert.deepEqual(snapshot(repo), after);
  assertConflict(
    repo,
    /mode|storage|migration|already/i,
    ...externalStorage,
    '--case-destination',
    'https://cases.example.invalid/private/fiction',
  );
});

test('external storage requires a destination before applying', (t) => {
  const { repo } = testRepo(t);
  const before = snapshot(repo);
  const preview = succeeds(repo, ...externalStorage);
  assert.equal(preview.mode, 'preview');
  assert.equal(preview.caseStorage, 'external');
  assert.ok(preview.nextSteps.some((step) => /destination|reference/i.test(step)));
  assert.deepEqual(snapshot(repo), before);
  assertConflict(repo, /destination|reference/i, ...externalStorage);
});

test('a confirmed external destination change updates only its private configuration', (t) => {
  const { repo, workspace } = testRepo(t);
  const previous = 'https://cases.example.invalid/private/first';
  const next = 'https://cases.example.invalid/private/second';
  write(workspace, 'previous-case/draft.md', 'Prior fictional draft.\n');
  succeeds(
    repo,
    '--apply',
    ...externalStorage,
    '--case-destination',
    previous,
    '--case-connector',
    'synthetic-connector',
  );
  const before = snapshot(workspace);
  const proposed = ['--case-destination', next];

  const preview = succeeds(repo, ...proposed);
  assert.deepEqual(preview.changes, [{ path: privateDestination, action: 'update' }]);
  assert.deepEqual(snapshot(workspace), before);
  assert.deepEqual(succeeds(repo, '--apply', ...proposed).changes, preview.changes);
  assert.deepEqual(JSON.parse(read(repo, privateDestination)), {
    reference: next,
    connector: 'synthetic-connector',
  });
  const after = snapshot(workspace);
  const updatedPath = join('product', privateDestination);
  before.delete(updatedPath);
  after.delete(updatedPath);
  assert.deepEqual(after, before);
});

test('external storage keeps the destination and connector private and skips the local case directory', (t) => {
  const { repo } = testRepo(t);
  const reference = 'https://cases.example.invalid/private/synthetic-destination';
  const connector = 'synthetic-connector';
  const flags = [
    ...externalStorage,
    '--case-destination',
    reference,
    '--case-connector',
    connector,
  ];
  const before = snapshot(repo);
  const preview = runInit(repo, ...flags);
  assert.equal(preview.status, 0, preview.stderr);
  assert.equal(JSON.parse(preview.stdout).caseStorage, 'external');
  assert.deepEqual(snapshot(repo), before);

  const applied = runInit(repo, '--apply', ...flags);
  assert.equal(applied.status, 0, applied.stderr);
  assert.equal(JSON.parse(applied.stdout).caseStorage, 'external');
  assert.deepEqual(JSON.parse(applied.stdout).changes, JSON.parse(preview.stdout).changes);
  for (const result of [preview, applied]) {
    const output = result.stdout + result.stderr;
    assert.ok(!output.includes(reference), 'the destination reference appeared in CLI output');
    assert.ok(!output.includes(connector), 'the connector name appeared in CLI output');
  }
  assert.deepEqual(JSON.parse(read(repo, storagePolicy)), { mode: 'external' });
  assert.deepEqual(JSON.parse(read(repo, privateDestination)), { reference, connector });
  assertIgnored(repo, privateDestination);
  if (process.platform !== 'win32') assert.equal(mode(repo, privateDestination), 0o600);
  assert.equal(existsSync(join(repo, cases)), false);
  assert.doesNotMatch(read(repo, ignoreRules), /(^|\n)\/?cases\//);
  assert.doesNotMatch(read(repo, guide), /synthetic-destination|synthetic-connector/);

  const after = snapshot(repo);
  const rerun = succeeds(repo, '--apply');
  assert.equal(rerun.caseStorage, 'external');
  assert.deepEqual(rerun.changes, []);
  assert.deepEqual(snapshot(repo), after);
  assertConflict(repo, /mode|storage|migration|already/i, ...localStorage);

  // A new checkout retains the shared mode and needs its own ignored local settings.
  rmSync(join(repo, privateDestination));
  rmSync(join(repo, toolkitPath));
  const checkout = snapshot(repo);
  const newPreview = succeeds(repo);
  assert.equal(newPreview.caseStorage, 'external');
  assert.ok(newPreview.nextSteps.some((step) => /destination|reference/i.test(step)));
  assert.deepEqual(snapshot(repo), checkout);
  assertConflict(repo, /destination|reference/i);
  assert.equal(existsSync(join(repo, cases)), false);
});

test('local storage rejects destination and connector flags before writing', (t) => {
  const { repo } = testRepo(t);
  assertConflict(
    repo,
    /external|destination/i,
    ...localStorage,
    '--case-destination',
    'https://cases.example.invalid/private/fiction',
  );
  assertConflict(
    repo,
    /external|connector/i,
    ...localStorage,
    '--case-connector',
    'synthetic-connector',
  );
});

test('setup preserves existing instruction and ignore bytes including CRLF and no trailing newline', (t) => {
  const { repo } = testRepo(t);
  const instructions = '# Local instructions\r\n\r\nPreserve café deployment notes.\r\n';
  const existingIgnore = '# Product-specific rules\n/local-draft.json';
  const unrelated = 'Arbitrary repository data.';
  write(repo, 'AGENTS.md', instructions);
  write(repo, ignoreRules, existingIgnore);
  write(repo, 'product-notes.txt', unrelated);

  succeeds(repo, '--apply', ...localStorage);
  const agents = read(repo, 'AGENTS.md');
  const ignore = read(repo, ignoreRules);
  assert.ok(agents.startsWith(instructions));
  assert.ok(agents.includes(startMarker));
  assert.ok(ignore.startsWith(existingIgnore));
  assert.match(ignore, /local-draft\.json\r?\n/);
  assert.equal(read(repo, 'product-notes.txt'), unrelated);
  assertIgnored(repo, 'compliance/cra/local-draft.json');
  assertIgnored(repo, `${cases}/illustration.json`);
  const after = snapshot(repo);
  assert.deepEqual(succeeds(repo, '--apply').changes, []);
  assert.deepEqual(snapshot(repo), after);
});

test('setup keeps existing rules and verifies effective ignores when local rules negate them', (t) => {
  const { repo } = testRepo(t);
  const existingIgnore = '/cases/\n!/cases/\n/toolkit-path\n!/toolkit-path\n';
  write(repo, ignoreRules, existingIgnore);

  succeeds(repo, '--apply', ...localStorage);
  assert.ok(read(repo, ignoreRules).startsWith(existingIgnore));
  assertIgnored(repo, `${cases}/illustration.json`);
  assertIgnored(repo, toolkitPath);
  assert.deepEqual(succeeds(repo, '--apply').changes, []);
});

test('rerunning older managed setup adds the preparation route to the active instructions only', (t) => {
  const { repo } = testRepo(t);
  const activeInstructions = 'AGENTS.override.md';
  write(repo, activeInstructions, '# Private instructions\r\n');
  succeeds(repo, '--apply', ...localStorage);

  const beforeBlock = [
    '# Private instructions',
    '',
    startMarker,
    'Use the [incident guide](docs/CRA-REPORTING.md) to review concerns.',
    'Keep this project-specific escalation note.',
    '',
  ].join('\r\n');
  const afterBlock = `${endMarker}\r\n\r\nKeep this unrelated paragraph.`;
  write(repo, activeInstructions, beforeBlock + afterBlock);
  const before = snapshot(repo);

  const preview = succeeds(repo);
  assert.deepEqual(
    preview.changes.map(({ path, action }) => ({ path, action })),
    [{ path: activeInstructions, action: 'update' }],
  );
  assert.deepEqual(snapshot(repo), before);

  const applied = succeeds(repo, '--apply');
  assert.deepEqual(applied.changes, preview.changes);
  const after = snapshot(repo);
  const instructions = read(repo, activeInstructions);
  assert.ok(instructions.startsWith(beforeBlock));
  assert.ok(instructions.endsWith(afterBlock));
  assert.ok(instructions.includes(preparationGuide));
  assert.equal(instructions.replaceAll('\r\n', '').includes('\n'), false);
  before.delete(activeInstructions);
  after.delete(activeInstructions);
  assert.deepEqual(after, before);
  assert.deepEqual(succeeds(repo, '--apply').changes, []);
});

test('a non-empty AGENTS.override.md receives the active routing block', (t) => {
  const { repo } = testRepo(t);
  const base = '# Base\n\nAlways keep these project instructions.\n';
  const override = '# Private active instructions\r\n\r\nImportant local note';
  write(repo, 'AGENTS.md', base);
  write(repo, 'AGENTS.override.md', override);

  const applied = succeeds(repo, '--apply', ...localStorage);
  assert.ok(
    applied.changes.some(
      ({ path, action }) => path === 'AGENTS.override.md' && action === 'update',
    ),
  );
  assert.equal(read(repo, 'AGENTS.md'), base);
  const active = read(repo, 'AGENTS.override.md');
  assert.ok(active.startsWith(override));
  assert.equal(active.split(startMarker).length, 2);
  assert.match(active, /docs\/CRA-REPORTING\.md/);
});

test('explicit adoption retains the existing guide, agent route and valid profile without a toolkit pointer', (t) => {
  const { repo } = testRepo(t);
  const instructions = '# Existing project\n\nSee [this incident guide](docs/CRA-REPORTING.md).';
  const existingGuide = [
    '# Existing product reporting',
    '',
    'Follow `skills/cra-incident-intake/SKILL.md` in the selected shared checkout.',
    'Use the [local profile](../compliance/cra/reporting-profile.json).',
    'Keep case material in `compliance/cra/cases/`.',
  ].join('\r\n');
  const existingProfile = read(toolkit, 'examples/cra-reporting/product.json');
  write(repo, 'AGENTS.md', instructions);
  write(repo, guide, existingGuide);
  write(repo, profile, existingProfile);
  write(repo, ignoreRules, '/cases/\n');
  mkdirSync(join(repo, cases));
  chmodSync(join(repo, cases), 0o700);

  assertConflict(repo, /adopt|existing.*guide/i);
  const preview = succeeds(repo, '--adopt-guide');
  const applied = succeeds(repo, '--apply', '--adopt-guide');
  assert.equal(preview.mode, 'preview');
  assert.equal(applied.mode, 'apply');
  assert.equal(applied.caseStorage, 'local');
  assert.deepEqual(applied.changes, preview.changes);
  assert.deepEqual(applied.changes, []);
  for (const retained of ['AGENTS.md', guide, profile]) {
    assert.ok(applied.reused.includes(retained), `missing reused path: ${retained}`);
  }
  assert.equal(read(repo, 'AGENTS.md'), instructions);
  assert.equal(read(repo, guide), existingGuide);
  assert.equal(read(repo, profile), existingProfile);
  assert.equal(existsSync(join(repo, toolkitPath)), false);
  assertIgnored(repo, `${cases}/illustration.json`);
  const after = snapshot(repo);
  assert.deepEqual(succeeds(repo, '--apply', '--adopt-guide').changes, []);
  assert.deepEqual(snapshot(repo), after);
});

test('adoption rejects an existing guide with no active agent route', (t) => {
  const { repo } = testRepo(t);
  write(
    repo,
    guide,
    'Use `skills/cra-incident-intake/SKILL.md` and `compliance/cra/reporting-profile.json`.\n',
  );
  write(repo, 'AGENTS.md', '# Product instructions\n');
  assertConflict(repo, /agent|route|guide|CRA-REPORTING/i, '--adopt-guide', ...localStorage);
});

test(
  'preflight rejects symbolic paths and leaves the linked destination alone',
  {
    skip:
      process.platform === 'win32' && 'Creating symbolic links can require elevation on Windows',
  },
  (t) => {
    const { repo, workspace } = testRepo(t);
    const outside = join(workspace, 'outside');
    mkdirSync(outside);
    write(outside, 'unrelated.txt', 'Keep this unchanged.');
    mkdirSync(join(repo, 'compliance', 'cra'), { recursive: true });
    symlinkSync(outside, join(repo, cases));
    const outsideBefore = snapshot(outside);

    assertConflict(repo, /symbolic|symlink|unsafe/i, ...localStorage);
    assert.deepEqual(snapshot(outside), outsideBefore);
  },
);

test('preflight rejects an invalid canonical profile', (t) => {
  const { repo } = testRepo(t);
  write(repo, profile, '{"schemaVersion":1,"product":{}}\n');
  assertConflict(repo, /profile/i, ...localStorage);
});

test('preflight rejects tracked private case data', (t) => {
  const { repo } = testRepo(t);
  write(repo, ignoreRules, '/cases/\n');
  const trackedCase = `${cases}/fictional-case.json`;
  write(repo, trackedCase, '{}\n');
  chmodSync(join(repo, cases), 0o700);
  const added = localGit(repo, 'add', '--force', '--', trackedCase);
  assert.equal(added.status, 0, added.stderr);
  assertConflict(repo, /tracked|index/i, ...localStorage);
});

test('preflight rejects a tracked external case destination', (t) => {
  const { repo } = testRepo(t);
  write(repo, storagePolicy, '{"mode":"external"}\n');
  write(
    repo,
    privateDestination,
    '{"reference":"https://cases.example.invalid/private/fiction"}\n',
  );
  const added = localGit(repo, 'add', '--force', '--', privateDestination);
  assert.equal(added.status, 0, added.stderr);
  assertConflict(repo, /tracked|index/i);
});

test(
  'preflight rejects a case directory with broader access',
  {
    skip: process.platform === 'win32' && 'POSIX mode checks do not apply on Windows',
  },
  (t) => {
    const { repo } = testRepo(t);
    mkdirSync(join(repo, cases), { recursive: true });
    chmodSync(join(repo, cases), 0o755);
    assertConflict(repo, /0700|permission|privacy|access/i, ...localStorage);
  },
);

test('preflight rejects an unpaired managed routing marker', (t) => {
  const { repo } = testRepo(t);
  write(repo, 'AGENTS.md', `# Instructions\n\n${startMarker}\nAn unfinished block.\n`);
  assertConflict(repo, /mark|block|conflict/i, ...localStorage);
});

test('preflight rejects a Git subdirectory without writing there or at the root', (t) => {
  const { repo } = testRepo(t);
  const target = join(repo, 'subdirectory');
  mkdirSync(target);
  const before = snapshot(repo);
  assertConflict(target, /root|top.level/i, ...localStorage);
  assert.deepEqual(snapshot(repo), before);
});

test('a post-write Git ignore check failure rolls back created files and restores original bytes', (t) => {
  const { repo, workspace } = testRepo(t);
  write(repo, 'AGENTS.md', '# Existing instructions\r\n\r\nKeep this exact.\r\n');
  write(repo, ignoreRules, '/private-existing.json');
  const before = snapshot(repo);
  const inject = 'fail-final-ignore-check.mjs';
  write(
    workspace,
    inject,
    `
import childProcess from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { syncBuiltinESMExports } from "node:module";
import { join } from "node:path";

const original = childProcess.execFileSync;
childProcess.execFileSync = function (command, args, options) {
  if (command === "git" && args[0] === "check-ignore" &&
      existsSync(join(options.cwd, "docs/CRA-REPORTING.md")) &&
      existsSync(join(options.cwd, "compliance/cra/cases")) &&
      readFileSync(join(options.cwd, "compliance/cra/.gitignore"), "utf8").includes("/cases/")) {
    writeFileSync(new URL("./post-write-check-fired", import.meta.url), "injected");
    const error = new Error("Injected Git failure during post-write verification");
    error.status = 128;
    throw error;
  }
  return original(command, args, options);
};
syncBuiltinESMExports();
`,
  );

  const result = run(process.execPath, [
    '--import',
    join(workspace, inject),
    cli,
    'init',
    '--repo',
    repo,
    '--apply',
    ...localStorage,
  ]);
  assert.equal(read(workspace, 'post-write-check-fired'), 'injected');
  assert.notEqual(result.status, 0);
  assert.equal(result.stdout, '');
  assert.match(result.stderr, /check-ignore|ignore rules/i);
  assert.deepEqual(snapshot(repo), before);
});

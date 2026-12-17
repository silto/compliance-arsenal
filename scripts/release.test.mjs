import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { cpSync, mkdtempSync, writeFileSync, readFileSync, rmSync, mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';

test('build, publish to a disposable remote and verify the skill-only release', (t) => {
  const root = mkdtempSync(join(tmpdir(), 'cra-release-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const cwd = join(root, 'source');
  mkdirSync(cwd);
  const env = {
    PATH: root + ':' + process.env.PATH,
    HOME: root,
    GIT_CONFIG_GLOBAL: '/dev/null',
    GIT_CONFIG_NOSYSTEM: '1',
    GIT_ALLOW_PROTOCOL: 'file',
    TEST_ROOT: root,
    REAL_GIT: execFileSync('which', ['git'], { encoding: 'utf8' }).trim(),
  };
  const exec = (command, ...args) =>
    execFileSync(command, args, { cwd, env, encoding: 'utf8', stdio: 'pipe' }).trim();
  const git = (...args) => exec('git', ...args);
  const release = (action, version = '1.3.0') =>
    exec('bash', join(import.meta.dirname, 'release.sh'), action, version);
  const fake = (name, script) =>
    writeFileSync(join(root, name), '#!/bin/sh\nset -eu\n' + script, { mode: 0o755 });

  // Real Git plumbing and transport. Only the identity of the file remote is simulated.
  fake(
    'git',
    `if [ "$1" = remote ] && [ "$2" = get-url ]; then
    echo git@github.com:silto/compliance-arsenal.git
  else
    exec "$REAL_GIT" "$@"
  fi`,
  );
  fake(
    'gh',
    `case "$2" in
    view) cat "$TEST_ROOT/latest" ;;
    create) cp "$4" "$5" "$TEST_ROOT/"; echo "$3" > "$TEST_ROOT/latest" ;;
    download) cp "$TEST_ROOT"/*.tar.gz* . ;;
    *) exit 1 ;;
  esac`,
  );
  fake(
    'npx',
    `mkdir -p .agents
    git --git-dir="$TEST_ROOT/remote" archive v1.3.0 skills | tar -xf - -C .agents
    sha=$(git --git-dir="$TEST_ROOT/remote" rev-parse v1.3.0)
    echo "{\\"skills\\":{\\"cra-compliance\\":{\\"commit\\":\\"$sha\\",\\"ref\\":\\"v1.3.0\\"}}}" > skills-lock.json`,
  );
  writeFileSync(join(root, 'latest'), 'v1.2.0');
  git('init', '-q', '--initial-branch=main');
  git('config', 'user.email', 'release@example.invalid');
  git('config', 'user.name', 'Release test');
  git('init', '--bare', join(root, 'remote'));
  git('remote', 'add', 'origin', join(root, 'remote'));
  for (const file of ['skills', 'LICENSE', '.gitignore', 'README.md']) {
    cpSync(resolve(import.meta.dirname, '..', file), join(cwd, file), { recursive: true });
  }
  git('add', '.');
  git('commit', '-qm', 'Fixture');
  git('push', 'origin', 'main');

  assert.throws(() => release('build', '../broken'), /Usage/);
  const skill = join(cwd, 'skills/cra-compliance');
  writeFileSync(join(skill, 'unexpected.md'), 'private');
  assert.throws(() => release('build'), /local changes/);
  git('add', '.');
  git('commit', '-qm', 'Unexpected file');
  assert.throws(() => release('build'), /Unexpected skill files/);
  git('checkout', '-q', '--detach', 'HEAD~1');

  release('build');
  assert.throws(() => release('build'), /before rebuilding/);
  assert.equal(git('tag'), '');
  assert.equal(git('status', '--porcelain'), '');
  const out = join(cwd, 'docs/discovery/releases/v1.3.0');
  const archive = join(out, 'cra-compliance-1.3.0.tar.gz');
  const bytes = readFileSync(archive);
  writeFileSync(archive, 'tampered');
  assert.throws(() => release('publish'), /Rebuild/);
  assert.equal(git('tag'), '');
  writeFileSync(archive, bytes);
  assert.match(release('publish'), /Verified v1.3.0/);
  assert.equal(git('rev-list', '--count', 'v1.3.0'), '1');
  assert.equal(git('ls-tree', '--name-only', 'v1.3.0'), '.gitattributes\nLICENSE\nskills');
  assert.equal(git('show', 'v1.3.0:skills/cra-compliance/LICENSE'), git('show', 'HEAD:LICENSE'));
  assert.throws(() => release('publish'), /newer version/);
  assert.equal(git('status', '--porcelain'), '');
});

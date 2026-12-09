import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import {
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const cli = fileURLToPath(new URL('../src/cli.mjs', import.meta.url));
const collector = fileURLToPath(new URL('../scripts/collect-sbom.mjs', import.meta.url));
const npm = process.env.npm_execpath || realpathSync(join(dirname(process.execPath), 'npm'));
const npmVersion = execFileSync(process.execPath, [npm, '--version'], { encoding: 'utf8' }).trim();

function writePackage(directory, value) {
  writeFileSync(join(directory, 'package.json'), JSON.stringify(value, null, 2) + '\n');
}

function readJson(path) {
  return JSON.parse(readFileSync(path, 'utf8'));
}

function syntheticBuild(t) {
  const root = mkdtempSync(join(tmpdir(), 'arsenal inventory rehearsal-'));
  t.after(() => rmSync(root, { force: true, recursive: true }));
  const project = join(root, 'fictional app');
  const evidence = join(root, 'durable evidence');
  const script = join(root, 'collect-sbom.mjs');
  const artifact = join(project, 'build-output.txt');
  const env = { ...process.env, npm_config_cache: join(root, 'npm-cache') };
  mkdirSync(project);
  mkdirSync(evidence);
  // A product CI checkout only needs the copied collector and its build tools.
  copyFileSync(collector, script);
  writeFileSync(
    join(project, 'build.mjs'),
    [
      "import { writeFileSync } from 'node:fs';",
      "import { createRequire } from 'node:module';",
      'const require = createRequire(import.meta.url);',
      "const runtime = require('fern-runtime/package.json');",
      "writeFileSync('build-output.txt', 'Fictional Paper Fern build ' + process.argv[2] + ' · ' + runtime.version + '\\n');",
    ].join('\n'),
  );

  function localPackage(name, version) {
    const path = join(root, name + '-' + version);
    mkdirSync(path, { recursive: true });
    writePackage(path, { name, version });
    const tarball = execFileSync(
      process.execPath,
      [npm, 'pack', '--offline', '--ignore-scripts', '--pack-destination', root, '--quiet'],
      { cwd: path, env, encoding: 'utf8' },
    ).trim();
    return 'file:../' + tarball;
  }

  function build({ runtime = '1.0.0', tooling = '1.0.0', number = '28' } = {}) {
    writePackage(project, {
      name: 'paper-fern',
      version: '2.4.0',
      private: true,
      scripts: { build: 'node build.mjs' },
      dependencies: { 'fern-runtime': localPackage('fern-runtime', runtime) },
      devDependencies: { 'fern-tooling': localPackage('fern-tooling', tooling) },
    });
    execFileSync(
      process.execPath,
      [npm, 'install', '--ignore-scripts', '--no-audit', '--no-fund', '--offline'],
      { cwd: project, env, stdio: 'pipe' },
    );
    execFileSync(process.execPath, [npm, 'run', 'build', '--', number], {
      cwd: project,
      env,
      stdio: 'pipe',
    });
  }

  function collect({ number = '28', revision = 'a'.repeat(40), toolVersion = npmVersion } = {}) {
    return spawnSync(
      process.execPath,
      [
        script,
        '--project',
        project,
        '--artifact',
        artifact,
        '--evidence-dir',
        evidence,
        '--npm-cli',
        npm,
        '--npm-version',
        toolVersion,
        '--product',
        'paper-fern',
        '--platform',
        'web',
        '--channel',
        'production',
        '--application-id',
        'com.example.paper-fern',
        '--version',
        '2.4.0',
        '--build-number',
        number,
        '--source-revision',
        revision,
        '--scope',
        'the fictional web service',
      ],
      { cwd: root, env, encoding: 'utf8' },
    );
  }

  return { artifact, build, collect, evidence, project };
}

function successful(result) {
  assert.equal(result.status, 0, result.stderr);
  return JSON.parse(result.stdout);
}

function checkRelease(recordPath) {
  const output = execFileSync(process.execPath, [cli, 'release-check', '--record', recordPath], {
    encoding: 'utf8',
  });
  return JSON.parse(output);
}

test('reuses verified production inventory for routine and development-only builds', (t) => {
  const fixture = syntheticBuild(t);
  fixture.build();
  const first = successful(fixture.collect());
  assert.equal(first.status, 'collected');
  const verified = checkRelease(first.record);
  assert.equal(verified.status, 'passed');
  assert.equal(verified.source.revision, 'a'.repeat(40));
  assert.equal(verified.distribution.status, 'pending');

  const inventory = readJson(join(dirname(first.record), 'inventory.cdx.json'));
  assert.ok(inventory.components.some(({ name }) => name === 'fern-runtime'));
  assert.ok(inventory.components.every(({ name }) => name !== 'fern-tooling'));

  writeFileSync(fixture.artifact, 'Unrelated production deployment\n');
  const routine = successful(fixture.collect({ number: '29', revision: 'b'.repeat(40) }));
  assert.equal(routine.status, 'reused');
  const routineRecord = readJson(routine.record);
  assert.equal(routineRecord.source.revision, 'b'.repeat(40));
  assert.notEqual(routineRecord.artifact.sha256, verified.artifact.sha256);

  const firstLockfile = readFileSync(join(fixture.project, 'package-lock.json'), 'utf8');
  fixture.build({ tooling: '2.0.0', number: '30' });
  assert.notEqual(readFileSync(join(fixture.project, 'package-lock.json'), 'utf8'), firstLockfile);
  const devOnly = successful(fixture.collect({ number: '30', revision: 'c'.repeat(40) }));
  assert.equal(devOnly.status, 'reused');
  assert.equal(
    readJson(devOnly.record).inventories[0].file.sha256,
    verified.inventories[0].file.sha256,
  );
  assert.equal(readdirSync(join(fixture.evidence, 'inventories')).length, 1);

  fixture.build({ runtime: '2.0.0', tooling: '2.0.0', number: '31' });
  const changed = successful(fixture.collect({ number: '31', revision: 'd'.repeat(40) }));
  assert.equal(changed.status, 'collected');
  const changedRecord = checkRelease(changed.record);
  assert.notEqual(changedRecord.inventories[0].file.sha256, verified.inventories[0].file.sha256);
  const newInventory = readJson(join(dirname(changed.record), 'inventory.cdx.json'));
  assert.ok(
    newInventory.components.some(
      ({ name, version }) => name === 'fern-runtime' && version === '2.0.0',
    ),
  );
  assert.equal(readdirSync(join(fixture.evidence, 'inventories')).length, 2);
});

test('rejects incomplete production evidence and an npm version that differs from the pin', (t) => {
  const fixture = syntheticBuild(t);
  fixture.build();
  const wrongVersion = fixture.collect({ toolVersion: '0.0.0' });
  assert.equal(wrongVersion.status, 1);
  assert.match(wrongVersion.stderr, /Expected npm 0\.0\.0/);
  assert.equal(wrongVersion.stdout, '');
  assert.deepEqual(readdirSync(fixture.evidence), []);

  rmSync(join(fixture.project, 'node_modules', 'fern-runtime'), { recursive: true });
  const missingDependency = fixture.collect();
  assert.equal(missingDependency.status, 1);
  assert.match(missingDependency.stderr, /npm sbom failed/);
  assert.equal(missingDependency.stdout, '');
  assert.deepEqual(readdirSync(fixture.evidence), []);
});

test('retries an identical release and preserves it when the same build identity changes', (t) => {
  const fixture = syntheticBuild(t);
  fixture.build();
  const first = successful(fixture.collect());
  const retry = successful(fixture.collect());
  assert.equal(retry.status, 'already-recorded');
  assert.equal(retry.record, first.record);

  const before = readFileSync(first.record);
  writeFileSync(fixture.artifact, 'Different build bytes for the same identity\n');
  const conflict = fixture.collect();
  assert.equal(conflict.status, 1);
  assert.match(conflict.stderr, /build identity already has different retained evidence/);
  assert.deepEqual(readFileSync(first.record), before);
  assert.equal(checkRelease(first.record).status, 'passed');
  assert.equal(readdirSync(join(fixture.evidence, 'releases')).length, 1);
});

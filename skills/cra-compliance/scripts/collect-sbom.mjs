import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  copyFileSync,
  createReadStream,
  linkSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  renameSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { basename, join } from 'node:path';
import { parseArgs } from 'node:util';

const argumentsByName = {
  project: 'npm project directory',
  artifact: 'build file',
  'evidence-dir': 'approved persistent evidence directory',
  'npm-cli': 'npm-cli.js path',
  'npm-version': 'exact npm version',
  product: 'product ID',
  platform: 'platform',
  channel: 'release channel',
  'application-id': 'application ID',
  version: 'product version',
  'build-number': 'build number',
  'source-revision': 'full Git revision from the build',
  scope: 'coverage of the installed npm tree',
};
const usage = [
  'Usage: node collect-sbom.mjs',
  ...Object.entries(argumentsByName).map(([name, value]) => '  --' + name + ' <' + value + '>'),
].join('\n');

function hash(value) {
  return createHash('sha256').update(value).digest('hex');
}

async function hashFile(path) {
  const digest = createHash('sha256');
  for await (const chunk of createReadStream(path)) digest.update(chunk);
  return digest.digest('hex');
}

function existing(path) {
  try {
    return lstatSync(path);
  } catch (error) {
    if (error.code === 'ENOENT') return null;
    throw error;
  }
}

function evidenceDirectory(path) {
  try {
    mkdirSync(path, { mode: 0o700 });
  } catch (error) {
    if (error.code !== 'EEXIST') throw error;
  }
  if (!lstatSync(path).isDirectory())
    throw new Error('Evidence folders must be regular directories.');
  return path;
}

function readEvidence(path) {
  if (!existing(path)?.isFile()) throw new Error('A retained evidence file is missing or invalid.');
  return readFileSync(path, 'utf8');
}

function runNpm(cli, cwd, args) {
  try {
    return execFileSync(process.execPath, [cli, ...args], {
      cwd,
      encoding: 'utf8',
      maxBuffer: 32 * 1024 * 1024,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
  } catch (error) {
    // npm may include private URLs or paths in its output. Report only its first
    // machine-readable error code and leave detailed inspection in the build environment.
    const code = error.stderr?.match(/\bcode ([A-Z][A-Z0-9_]+)\b/)?.[1] ?? error.code;
    const hint = code ? ' (' + code + ')' : '';
    throw new Error(
      'npm ' + args[0] + ' failed' + hint + '. Inspect the installed build dependencies.',
    );
  }
}

function sortObjectKeys(value) {
  if (Array.isArray(value)) return value.map(sortObjectKeys);
  if (!value || typeof value !== 'object') return value;
  return Object.fromEntries(
    Object.keys(value)
      .sort()
      .map((key) => [key, sortObjectKeys(value[key])]),
  );
}

function inventoryKey(text, coverage) {
  let inventory;
  try {
    inventory = JSON.parse(text);
  } catch {
    throw new Error('npm did not produce readable CycloneDX evidence.');
  }
  if (
    inventory?.bomFormat !== 'CycloneDX' ||
    !inventory.specVersion ||
    !inventory.metadata?.component ||
    !Array.isArray(inventory.components) ||
    !Array.isArray(inventory.dependencies)
  ) {
    throw new Error('npm did not produce a CycloneDX inventory with a dependency graph.');
  }
  // npm generates a timestamp and UUID on every execution. Everything else,
  // including root package identity and graph properties, constrains reuse.
  delete inventory.serialNumber;
  delete inventory.metadata.timestamp;
  return hash(JSON.stringify(sortObjectKeys({ coverage, inventory })));
}

function reuseInventory(path, key, coverage) {
  const contents = readEvidence(path);
  if (inventoryKey(contents, coverage) !== key)
    throw new Error(
      'The retained inventory differs from the verified coverage. Restore its evidence.',
    );
  return { contents, status: 'reused' };
}

function inventoryForBuild(directory, candidate, coverage) {
  const key = inventoryKey(candidate, coverage);
  const target = join(directory, key + '.cdx.json');
  if (existing(target)) return reuseInventory(target, key, coverage);

  // Publish a complete cache file exclusively. A competing release may have
  // captured the same inventory while this build was reading its npm tree.
  const scratch = mkdtempSync(join(directory, '.inventory-'));
  try {
    const file = join(scratch, 'inventory.cdx.json');
    writeFileSync(file, candidate, { flag: 'wx', mode: 0o600 });
    try {
      linkSync(file, target);
      return { contents: candidate, status: 'collected' };
    } catch (error) {
      if (error.code !== 'EEXIST') throw error;
      return reuseInventory(target, key, coverage);
    }
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
}

async function checkExistingRelease(directory, record) {
  const conflict =
    'The build identity already has different retained evidence. Verify the build or select its correct number.';
  if (!lstatSync(directory).isDirectory() || !existing(join(directory, 'artifact'))?.isDirectory())
    throw new Error(conflict);
  const retained = JSON.parse(readEvidence(join(directory, 'release.json')));
  if (JSON.stringify(sortObjectKeys(retained)) !== JSON.stringify(sortObjectKeys(record)))
    throw new Error(conflict);
  for (const file of [record.artifact, record.inventories[0].file]) {
    const path = join(directory, file.path);
    if (!existing(path)?.isFile() || (await hashFile(path)) !== file.sha256)
      throw new Error(
        'A retained build file differs from its fingerprint. Restore the original evidence.',
      );
  }
}

async function collect(options) {
  const project = realpathSync(options.project);
  const npm = realpathSync(options['npm-cli']);
  const evidence = realpathSync(options['evidence-dir']);
  const artifact = realpathSync(options.artifact);
  const artifactName = basename(artifact);
  const revision = options['source-revision'];
  if (!/^[a-f0-9]{40}(?:[a-f0-9]{24})?$/i.test(revision))
    throw new Error('Supply the full Git SHA shown in the build record.');
  if (!lstatSync(join(project, 'package.json')).isFile())
    throw new Error('The npm project needs its package.json.');
  if (!lstatSync(artifact).isFile() || /[:\\\u0000-\u001f]/.test(artifactName))
    throw new Error('The build artifact must be a regular file with a portable name.');

  const npmVersion = runNpm(npm, project, ['--version']).trim();
  if (npmVersion !== options['npm-version'])
    throw new Error(
      'Expected npm ' +
        options['npm-version'] +
        ' but found ' +
        npmVersion +
        '. Use the build job’s pinned npm CLI.',
    );

  const candidate = runNpm(npm, project, [
    'sbom',
    '--offline',
    '--ignore-scripts',
    '--global=false',
    '--package-lock-only=false',
    '--omit=dev',
    '--include=optional',
    '--include=peer',
    '--sbom-format=cyclonedx',
    '--sbom-type=application',
  ]);

  const scope =
    'Installed npm production dependencies for ' +
    options.scope +
    '. Includes installed optional and peer dependencies. Match this scope to the actual build; native and external components need separate evidence.';
  const identity = {
    productId: options.product,
    platform: options.platform,
    channel: options.channel,
    build: {
      applicationId: options['application-id'],
      version: options.version,
      number: options['build-number'],
    },
  };
  const inventories = evidenceDirectory(join(evidence, 'inventories'));
  const releases = evidenceDirectory(join(evidence, 'releases'));
  const destination = join(releases, hash(JSON.stringify(identity)));
  const scratch = mkdtempSync(join(releases, '.release-'));
  try {
    mkdirSync(join(scratch, 'artifact'), { mode: 0o700 });
    copyFileSync(artifact, join(scratch, 'artifact', artifactName));
    const inventory = inventoryForBuild(inventories, candidate, scope);
    const record = {
      schemaVersion: 1,
      ...identity,
      source: { status: 'recorded', revision: revision.toLowerCase() },
      artifact: {
        path: 'artifact/' + artifactName,
        sha256: await hashFile(join(scratch, 'artifact', artifactName)),
      },
      inventories: [
        {
          label: 'npm production dependencies',
          scope,
          tool: 'npm sbom (CycloneDX)',
          toolVersion: npmVersion,
          file: { path: 'inventory.cdx.json', sha256: hash(inventory.contents) },
        },
      ],
    };

    let status = inventory.status;
    if (existing(destination)) {
      await checkExistingRelease(destination, record);
      status = 'already-recorded';
    } else {
      writeFileSync(join(scratch, 'inventory.cdx.json'), inventory.contents, { mode: 0o600 });
      writeFileSync(join(scratch, 'release.json'), JSON.stringify(record, null, 2) + '\n', {
        mode: 0o600,
      });
      try {
        renameSync(scratch, destination);
      } catch (error) {
        if (error.code !== 'ENOTEMPTY' && error.code !== 'EEXIST') throw error;
        await checkExistingRelease(destination, record);
        status = 'already-recorded';
      }
    }
    return { status, record: join(destination, 'release.json') };
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
}

try {
  const { values, tokens } = parseArgs({
    options: {
      ...Object.fromEntries(Object.keys(argumentsByName).map((name) => [name, { type: 'string' }])),
      help: { type: 'boolean' },
    },
    tokens: true,
  });
  if (values.help && tokens.length === 1) {
    process.stdout.write(usage + '\n');
  } else {
    if (
      Object.keys(argumentsByName).some((name) => !values[name]?.trim()) ||
      tokens.length !== Object.keys(argumentsByName).length
    ) {
      throw new Error(usage);
    }
    const result = await collect(values);
    process.stdout.write(JSON.stringify(result, null, 2) + '\n');
  }
} catch (error) {
  process.stderr.write('SBOM evidence: ' + error.message + '\n');
  process.exitCode = 1;
}

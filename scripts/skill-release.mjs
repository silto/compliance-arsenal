import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  copyFileSync,
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  renameSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { basename, dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const sourceRoot = fileURLToPath(new URL('../', import.meta.url));
const skillName = 'cra-compliance';
const skillSource = `skills/${skillName}`;
const manifestName = 'release-manifest.json';
const skillFiles = [
  'SKILL.md',
  'references/operating-rules.md',
  'references/runtime.md',
  'references/shared/cleanup.md',
  'references/shared/destinations.md',
  'references/shared/resume.md',
  'references/cra/workflows.md',
  'references/cra/applicability.md',
  'references/cra/catalogue.md',
  'references/cra/documents.md',
  'references/cra/preparation.md',
  'references/cra/incident-intake.md',
  'references/cra/enisa-reporting-portal.md',
  'references/cra/practice-case.md',
  'references/cra/review-update.md',
  'references/cra/reporting-setup.md',
  'references/cra/reporting-resume.md',
  'references/cra/maintenance.md',
  'references/cra/release-gate.md',
  'references/cra/release-evidence.md',
  'references/cra/reporting-records.md',
  'references/cra/regulatory-sources.md',
  'references/cra/risk.md',
  'references/cra/signing-and-publication.md',
  'references/cra/vulnerability-handling.md',
  'references/utilities/erasure.md',
];
const sharedFiles = [
  'LICENSE',
  'examples/cra-applicability/workshop-ledger.json',
  'examples/cra-conformity/inventory.cdx.json',
  'examples/cra-conformity/record.json',
  'examples/cra-conformity/technical-file.md',
  'examples/cra-conformity/user-information.md',
  'examples/cra-release/build.txt',
  'examples/cra-release/inventory.json',
  'examples/cra-release/record.json',
  'examples/cra-reporting/actively-exploited-vulnerability.json',
  'examples/cra-reporting/product.json',
  'examples/cra-reporting/scanner-alert.json',
  'examples/cra-reporting/severe-incident.json',
  'regulations/cra/conformity.json',
  'regulations/cra/manifest.json',
  'regulations/cra/manufacturer.json',
  'regulations/cra/transition-and-oversight.json',
  'schemas/article-14-case.json',
  'schemas/article-14-profile.json',
  'schemas/cra-applicability.json',
  'schemas/cra-catalogue.json',
  'schemas/cra-conformity.json',
  'schemas/project-progress.json',
  'schemas/release-record.json',
  'scripts/collect-sbom.mjs',
  'src/catalogue.mjs',
  'src/check.mjs',
  'src/checkpoint-facts.mjs',
  'src/cli.mjs',
  'src/conformity.mjs',
  'src/coverage.mjs',
  'src/handoff.mjs',
  'src/initialization.mjs',
  'src/progress.mjs',
  'src/release.mjs',
  'src/report.mjs',
  'src/validation.mjs',
  'templates/initialization/agent-instructions.md',
  'templates/initialization/project-guide.md',
  'templates/initialization/reporting-profile.template.json',
];

function readJson(path) {
  return JSON.parse(readFileSync(path, 'utf8'));
}

function writeJson(path, data) {
  writeFileSync(path, `${JSON.stringify(data, null, 2)}\n`);
}

function sha256(path) {
  return createHash('sha256').update(readFileSync(path)).digest('hex');
}

function listFiles(root, directory = root) {
  const files = [];
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) files.push(...listFiles(root, path));
    else if (entry.isFile()) files.push(relative(root, path).split(sep).join('/'));
    else throw new Error(`Release files must be regular files. Found ${path}`);
  }
  return files.sort();
}

function copyResources(root) {
  for (const [destination, source] of [
    ...skillFiles.map((file) => [file, join(skillSource, file)]),
    ...sharedFiles.map((file) => [file, file]),
  ]) {
    const output = join(root, destination);
    mkdirSync(dirname(output), { recursive: true });
    copyFileSync(join(sourceRoot, source), output);
  }
}

function bundleDependencies(root, scratch) {
  const npm = process.env.npm_execpath;
  if (!npm) throw new Error('Run the build through npm run skill:build.');
  const pkg = readJson(join(sourceRoot, 'package.json'));
  const lock = readJson(join(sourceRoot, 'package-lock.json'));
  const lockPackage = lock.packages[''];
  if ([pkg, lock, lockPackage].some(({ name }) => name !== skillName)) {
    throw new Error(`The package and lockfile must use the ${skillName} name.`);
  }
  if (lock.version !== pkg.version || lockPackage.version !== pkg.version) {
    throw new Error('The package version and lockfile version must agree.');
  }
  for (const file of ['package.json', 'package-lock.json']) {
    copyFileSync(join(sourceRoot, file), join(scratch, file));
  }
  execFileSync(
    process.execPath,
    [npm, 'ci', '--omit=dev', '--ignore-scripts', '--no-audit', '--no-fund'],
    { cwd: scratch, stdio: 'inherit' },
  );
  const dependencies = [];
  for (const [path, dependency] of Object.entries(lock.packages)) {
    if (!path || dependency.dev) continue;
    cpSync(join(scratch, path), join(root, path), { recursive: true });
    dependencies.push({ path, version: dependency.version, license: dependency.license });
  }
  const { name, version, license, private: privatePackage, type, engines } = pkg;
  writeJson(join(root, 'package.json'), {
    name,
    version,
    license,
    private: privatePackage,
    type,
    engines,
    dependencies: pkg.dependencies,
  });
  return { version, nodeRuntime: engines.node, dependencies };
}

function checkLinks(root, files) {
  const installedFiles = new Set(files);
  for (const file of files) {
    if (!file.endsWith('.md') || file.startsWith('node_modules/')) continue;
    const markdown = readFileSync(join(root, file), 'utf8');
    for (const [, target] of markdown.matchAll(/\]\(([^\s)]+)\)/g)) {
      if (/^(?:[a-z][a-z\d+.-]*:|#)/i.test(target)) continue;
      const path = decodeURIComponent(target.split('#')[0]);
      // Initialization writes this template to the product path referenced by its AGENTS.md.
      const generatedGuide =
        file === 'templates/initialization/agent-instructions.md' && path === '{{guidePath}}';
      const resolved = generatedGuide
        ? 'templates/initialization/project-guide.md'
        : relative(root, resolve(root, dirname(file), path))
            .split(sep)
            .join('/');
      if (!installedFiles.has(resolved))
        throw new Error(`${file} has an unresolved link: ${target}`);
    }
  }
}

function verify(root) {
  const manifest = readJson(join(root, manifestName));
  const files = listFiles(root);
  const expected = Object.keys(manifest.files).sort();
  if (manifest.manifestVersion !== 1 || manifest.name !== skillName) {
    throw new Error('Unsupported skill release manifest.');
  }
  const entries = files.filter((file) => file.split('/').at(-1).toLowerCase() === 'skill.md');
  if (entries.length !== 1 || entries[0] !== 'SKILL.md') {
    throw new Error('The release must contain one root SKILL.md.');
  }
  const skill = readFileSync(join(root, 'SKILL.md'), 'utf8');
  const frontmatter = skill.match(/^---\r?\n([\s\S]*?)^---\s*$/m)?.[1];
  const name = frontmatter?.match(/^name: *(\S+) *\r?$/m)?.[1];
  if (basename(root) !== skillName || name !== skillName) {
    throw new Error(`The skill directory and SKILL.md name must both be ${skillName}.`);
  }
  if (JSON.stringify(files.filter((file) => file !== manifestName)) !== JSON.stringify(expected)) {
    throw new Error('The installed file list differs from the release manifest.');
  }
  for (const file of expected) {
    if (sha256(join(root, file)) !== manifest.files[file]) {
      throw new Error(`File checksum differs from the release manifest: ${file}`);
    }
  }
  checkLinks(root, files);
  return manifest;
}

function build(output) {
  if (existsSync(output)) throw new Error('Choose a new release output directory.');
  const parent = dirname(output);
  mkdirSync(parent, { recursive: true });
  const scratch = mkdtempSync(join(parent, `.${skillName}-build-`));
  try {
    const staging = join(scratch, 'release');
    const gitSource = join(staging, 'git-source');
    const skill = join(gitSource, 'skills', skillName);
    const npmWork = join(scratch, 'dependencies');
    mkdirSync(npmWork, { recursive: true });
    copyResources(skill);
    const runtime = bundleDependencies(skill, npmWork);
    const catalogue = readJson(join(skill, 'regulations/cra/manifest.json'));
    const files = Object.fromEntries(
      listFiles(skill).map((file) => [file, sha256(join(skill, file))]),
    );
    writeJson(join(skill, manifestName), {
      manifestVersion: 1,
      name: skillName,
      version: runtime.version,
      nodeRuntime: runtime.nodeRuntime,
      skillsCli: { version: '1.10.1', nodeRuntime: '>=22.20.0' },
      regulations: {
        cra: {
          catalogueSchemaVersion: catalogue.schemaVersion,
          reviewedOn: catalogue.reviewedOn,
          sources: catalogue.sources,
        },
      },
      dependencies: runtime.dependencies,
      files,
    });
    verify(skill);
    copyFileSync(join(skill, 'LICENSE'), join(gitSource, 'LICENSE'));
    // Keep byte-level checksums valid across Git checkouts with different line-ending settings.
    writeFileSync(join(gitSource, '.gitattributes'), '* -text\n');
    const archiveName = `${skillName}-${runtime.version}.tar.gz`;
    const archive = join(staging, archiveName);
    execFileSync('tar', ['-czf', archive, '-C', dirname(skill), skillName], {
      stdio: 'inherit',
      env: { ...process.env, COPYFILE_DISABLE: '1' },
    });
    writeFileSync(join(staging, `${archiveName}.sha256`), `${sha256(archive)}  ${archiveName}\n`);
    renameSync(staging, output);
    return runtime.version;
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
}

try {
  const [command, path, ...extra] = process.argv.slice(2);
  if (!path || extra.length || !['build', 'verify'].includes(command)) {
    throw new Error(
      'Usage: npm run skill:build -- <new-output> or npm run skill:verify -- <skill>',
    );
  }
  const fullPath = resolve(path);
  if (command === 'build') {
    const version = build(fullPath);
    console.log(`Built ${skillName} ${version} in ${fullPath}`);
  } else {
    const { version, files } = verify(fullPath);
    console.log(`Verified ${skillName} ${version} (${Object.keys(files).length} file checksums).`);
  }
} catch (error) {
  console.error(`Skill release: ${error.message}`);
  process.exitCode = 1;
}

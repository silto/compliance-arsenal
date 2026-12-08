import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { devNull, tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, describe, test } from 'node:test';

const [skillPath, ...extra] = process.argv.slice(2);
if (!skillPath || extra.length) {
  console.error('Usage: npm run skill:smoke -- <installed-skill-directory>');
  process.exit(1);
}

const skill = realpathSync(skillPath);
const manifest = JSON.parse(readFileSync(join(skill, 'release-manifest.json'), 'utf8'));
const cli = join(skill, 'src', 'cli.mjs');
const examples = join(skill, 'examples');
const workspace = mkdtempSync(join(tmpdir(), 'arsenal-skill-smoke-'));
const product = join(workspace, "Synthetic Product's Workspace");
const env = {
  ...process.env,
  GIT_CONFIG_GLOBAL: devNull,
  GIT_CONFIG_NOSYSTEM: '1',
  GIT_CONFIG_COUNT: '0',
};
for (const name of ['GIT_DIR', 'GIT_WORK_TREE', 'GIT_INDEX_FILE', 'NODE_PATH']) {
  delete env[name];
}

function run(command, args) {
  return execFileSync(command, args, { cwd: product, env, encoding: 'utf8' });
}

function json(args) {
  return JSON.parse(run(process.execPath, [cli, ...args]));
}

describe(`${manifest.name} ${manifest.version} on Node ${process.versions.node}`, () => {
  before(() => {
    mkdirSync(product);
    run('git', ['init', '--quiet', '--template=']);
  });

  after(() => {
    rmSync(workspace, { recursive: true, force: true });
  });

  test('loads the manufacturer catalogue and matches its review date to the release manifest', () => {
    const assessment = join(examples, 'cra-applicability', 'workshop-ledger.json');
    const catalogue = json(['catalogue', '--section', 'manufacturer', '--assessment', assessment]);
    assert.equal(catalogue.reviewedOn, manifest.regulations.cra.reviewedOn);
  });

  test('previews reporting setup, applies it once, and keeps case files ignored by Git', () => {
    const initArgs = ['init', '--repo', product, '--case-storage', 'local'];
    const projectGuide = join(product, 'docs', 'CRA-REPORTING.md');
    assert.equal(json(initArgs).mode, 'preview');
    assert.equal(
      existsSync(projectGuide),
      false,
      'Preview must leave the project guide unwritten.',
    );
    assert.equal(json([...initArgs, '--apply']).mode, 'apply');
    assert.deepEqual(json(initArgs).changes, [], 'Repeat setup must propose no changes.');
    run('git', ['check-ignore', '--quiet', 'compliance/cra/cases/fictional-case.json']);
    assert.match(readFileSync(join(product, 'AGENTS.md'), 'utf8'), /\]\(docs\/CRA-REPORTING\.md\)/);
    assert.match(readFileSync(projectGuide, 'utf8'), /references\/cra\/incident-intake\.md/);
  });

  test('links incident intake to the bundled ENISA walkthrough with early-warning instructions', () => {
    const craReferences = join(skill, 'references', 'cra');
    assert.match(
      readFileSync(join(craReferences, 'incident-intake.md'), 'utf8'),
      /\]\(enisa-reporting-portal\.md\)/,
    );
    assert.match(
      readFileSync(join(craReferences, 'enisa-reporting-portal.md'), 'utf8'),
      /Submit Early Warning/,
    );
  });

  test('checks a fictional severe incident and labels the report as simulated', () => {
    const reporting = join(examples, 'cra-reporting');
    const incidentArgs = [
      '--profile',
      join(reporting, 'product.json'),
      '--case',
      join(reporting, 'severe-incident.json'),
    ];
    assert.equal(json(['check', ...incidentArgs]).mode, 'simulation');
    assert.match(run(process.execPath, [cli, 'report', ...incidentArgs]), /simulation/i);
  });

  test('verifies the build and inventory while leaving distribution pending', () => {
    const release = 'release evidence';
    cpSync(join(examples, 'cra-release'), join(product, release), { recursive: true });
    const releaseResult = json(['release-check', '--record', join(release, 'record.json')]);
    assert.equal(releaseResult.status, 'passed');
    assert.equal(releaseResult.artifact.status, 'verified');
    assert.equal(releaseResult.inventories[0].file.status, 'verified');
    assert.equal(releaseResult.distribution.status, 'pending');
  });

  test('generates an unsigned Annex V declaration with blank issue and signature fields', () => {
    const conformity = join(product, 'conformity evidence');
    const output = join(product, 'private review output');
    cpSync(join(examples, 'cra-conformity'), conformity, { recursive: true });
    const recordPath = join(conformity, 'record.json');
    const record = JSON.parse(readFileSync(recordPath, 'utf8'));
    record.applicability.status = 'preparing-early';
    record.applicability.rationale = 'Fictional preparation before formal issue applies.';
    writeFileSync(recordPath, JSON.stringify(record));
    const declaration = json(['conformity', '--record', recordPath, '--output', output]);
    assert.equal(declaration.status, 'prepared-early');
    const form = readFileSync(join(output, 'annex-v-en.html'), 'utf8');
    assert.match(form, /<h1>EU Declaration of Conformity<\/h1>/);
    assert.match(form, /Unsigned and unissued/);
    assert.match(form, /FICTIONAL-DO-NOT-USE-42/);
    assert.match(form, /Place and date of issue _+<\/p>/);
    assert.match(form, /Signature _+<\/p>/);
  });
});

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

  test('every public and internal CRA route opens a canonical file in the installed skill', () => {
    assert.equal(
      existsSync(join(skill, 'docs')),
      false,
      'Maintainer docs stay in the source repo.',
    );
    const craReferences = join(skill, 'references', 'cra');
    const index = readFileSync(join(craReferences, 'workflows.md'), 'utf8');
    const entries = Array.from(
      index.matchAll(/^\| [^|\n]+ \| \[[^|\n]+\]\(([^\s)#]+\.md)\) \|$/gm),
      ([, path]) => path,
    );
    assert.deepEqual(entries.sort(), [
      '../shared/cleanup.md',
      '../shared/destinations.md',
      '../shared/resume.md',
      '../utilities/erasure.md',
      'applicability.md',
      'incident-intake.md',
      'maintenance.md',
      'practice-case.md',
      'preparation.md',
      'release-gate.md',
      'reporting-resume.md',
      'reporting-setup.md',
      'review-update.md',
      'signing-and-publication.md',
    ]);
    for (const path of entries) {
      const file = readFileSync(join(craReferences, path), 'utf8');
      assert.match(file, /^# .+\n/, `Expected a workflow heading in ${path}.`);
    }
  });

  test('previews and applies a custom reporting guide path while keeping case files ignored', () => {
    const guidePath = 'ops/Team Runbooks/CRA-REPORTING.md';
    const initArgs = [
      'init',
      '--repo',
      product,
      '--case-storage',
      'local',
      '--guide-path',
      guidePath,
    ];
    const projectGuide = join(product, guidePath);
    assert.equal(json(initArgs).mode, 'preview');
    assert.equal(
      existsSync(projectGuide),
      false,
      'Preview must leave the project guide unwritten.',
    );
    assert.equal(json([...initArgs, '--apply']).mode, 'apply');
    const rerun = json(['init', '--repo', product]);
    assert.equal(rerun.guidePath, guidePath);
    assert.deepEqual(rerun.changes, [], 'Repeat setup must propose no changes.');
    run('git', ['check-ignore', '--quiet', 'compliance/cra/cases/fictional-case.json']);
    assert.match(
      readFileSync(join(product, 'AGENTS.md'), 'utf8'),
      /\]\(ops\/Team%20Runbooks\/CRA-REPORTING\.md\)/,
    );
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
    assert.equal(
      json(['intake', '--case', incidentArgs.at(-1), '--as-of', '2027-02-01T10:00:00Z']).mode,
      'simulation',
    );
    assert.match(run(process.execPath, [cli, 'report', ...incidentArgs]), /simulation/i);
  });

  test('recovers the open question from a checkpoint in the existing project notes', () => {
    const record = join(product, 'Practice review.md');
    const input = join(product, 'Practice checkpoint.json');
    const notes = '# Practice review\n\nNotes from the fictional product owner.\n';
    const state = {
      version: 2,
      assessment: {
        id: 'practice',
        regulation: 'cra',
        sourceVersion: 'practice baseline',
        scope: 'Fictional practice product',
        workflow: 'preparation',
        workflowVersion: '2',
        stage: 'assessment',
      },
      inputs: {},
      steps: [
        {
          id: 'support',
          title: 'Review the support period',
          status: 'waiting-for-fact',
          reason: 'The current note records no end date.',
          action: 'Ask for the support end date.',
          owner: 'Product owner',
          inputs: [],
          dependsOn: [],
          pendingFact: {
            source: 'Practice review notes',
            question: 'When does security support end?',
            resolvedWhen: 'The product owner records an end date.',
          },
        },
      ],
      approvals: [],
      deliverables: [],
      publication: { status: 'unissued' },
    };
    writeFileSync(record, notes);
    writeFileSync(input, JSON.stringify(state));
    const { revision } = json(['progress-read', '--record', record]);
    json([
      'progress-save',
      '--record',
      record,
      '--state',
      input,
      '--revision',
      revision,
      '--seed',
      '--route',
      'module-a',
    ]);
    const saved = json(['progress-read', '--record', record, '--view', 'full']);
    const support = saved.steps.find((step) => step.id === 'support');
    assert.equal(support.status, 'needs-fact');
    assert.equal(support.pendingFact.question, 'When does security support end?');
    assert.equal(saved.next.id, 'scope-route');
    assert.ok(readFileSync(record, 'utf8').startsWith(notes));
    assert.match(readFileSync(record, 'utf8'), /Review the support period/);
    assert.ok(saved.state.steps.some((step) => step.id === 'annex-i-part-i-2-h'));
    assert.equal(saved.state.assessment.route, 'module-a');
    const summary = json(['progress-read', '--record', record, '--view', 'summary']);
    assert.equal(summary.version, 2);
    assert.equal(summary.missing, 0);
    assert.equal(summary.blockers[0].status, 'needs-fact');
    assert.equal(
      json(['progress-read', '--record', record, '--view', 'handoff', '--emergency']).handoff
        .outcome,
      'interrupted',
    );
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

  test('exposes the standalone release collector and its build provenance arguments', () => {
    const collector = join(skill, 'scripts', 'collect-sbom.mjs');
    const help = run(process.execPath, [collector, '--help']);
    assert.match(help, /--npm-version <exact npm version>/);
    assert.match(help, /--source-revision <full Git revision from the build>/);
    assert.match(help, /--evidence-dir <approved persistent evidence directory>/);
  });

  test('retains the reviewed early dossier with its unsigned Annex V declaration', () => {
    const conformity = join(product, 'conformity evidence');
    const output = join(product, 'private review output');
    cpSync(join(examples, 'cra-conformity'), conformity, { recursive: true });
    const recordPath = join(conformity, 'record.json');
    const record = JSON.parse(readFileSync(recordPath, 'utf8'));
    record.applicability.status = 'preparing-early';
    record.applicability.rationale = 'Fictional preparation before formal issue applies.';
    record.earlyHandoff = {
      owner: 'Fictional release lead',
      trigger: 'Reassess before first EU distribution.',
    };
    writeFileSync(recordPath, JSON.stringify(record));
    const review = json(['conformity', '--record', recordPath]);
    record.approval = {
      name: 'Fictional product owner',
      role: 'Manufacturer representative',
      date: '2026-12-08',
      reviewSha256: review.reviewSha256,
    };
    writeFileSync(recordPath, JSON.stringify(record));
    const declaration = json([
      'conformity',
      '--record',
      recordPath,
      '--output',
      output,
      '--retain-early',
    ]);
    assert.equal(declaration.status, 'prepared-early');
    assert.equal(declaration.retainedEarly, true);
    const form = readFileSync(join(output, 'annex-v-en.html'), 'utf8');
    assert.match(form, /<h1>EU Declaration of Conformity<\/h1>/);
    assert.match(form, /Unsigned and unissued/);
    assert.match(form, /FICTIONAL-DO-NOT-USE-42/);
    assert.match(form, /Place and date of issue _+<\/p>/);
    assert.match(form, /Signature _+<\/p>/);
  });
});

import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const cli = fileURLToPath(new URL('../src/cli.mjs', import.meta.url));

test('the checked-in fictional example reaches the manufacturer review step', () => {
  const record = fileURLToPath(new URL('../examples/cra-conformity/record.json', import.meta.url));
  const result = spawnSync(process.execPath, [cli, 'conformity', '--record', record], {
    encoding: 'utf8',
    timeout: 5000,
  });
  assert.ifError(result.error);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(JSON.parse(result.stdout).status, 'awaiting-manufacturer-review');
});

function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), 'cra-conformity-test-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const directory = join(root, 'product');
  mkdirSync(directory);

  function file(path, content) {
    const target = join(directory, path);
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, content, 'utf8');
    return { path, sha256: createHash('sha256').update(content).digest('hex') };
  }

  const record = {
    schemaVersion: 1,
    product: {
      id: 'test-notebook',
      name: 'Fictional & <Notebook>',
      type: 'Desktop app',
      identification: 'notebook 3.2.1, build 182',
    },
    manufacturer: { name: 'Fictional Example SAS', address: 'Example address, France' },
    applicability: {
      status: 'applies',
      route: 'module-a',
      rationale: 'Fictional ordinary software first placed on the market in January 2028.',
    },
    releases: [
      {
        id: 'notebook-182',
        description: 'Build 182 in the fictional downloads channel.',
        inventoryStatus: 'complete',
        inventories: [
          file(
            'releases/inventory.json',
            '{"bomFormat":"CycloneDX","specVersion":"1.6","version":1,"components":[]}',
          ),
        ],
      },
    ],
    technicalFile: file('dossier/technical.md', '# Fictional Annex VII technical file\n'),
    userInformation: [
      { language: 'en', ...file('dossier/users.md', '# Fictional Annex II instructions\n') },
    ],
    blockers: [],
    declaration: {
      specifications: [],
      accompanies: 'simplified',
      fullDeclarationUrl: 'https://notebook.example/document/182',
      cePlacement: 'website',
      ceWebsiteUrl: 'https://notebook.example/download',
    },
  };
  const recordPath = join(directory, 'conformity.json');
  const output = join(root, 'review');

  function run(args = []) {
    writeFileSync(recordPath, JSON.stringify(record), 'utf8');
    const result = spawnSync(
      process.execPath,
      [cli, 'conformity', '--record', recordPath, ...args],
      {
        encoding: 'utf8',
        timeout: 5000,
      },
    );
    assert.ifError(result.error);
    return { ...result, report: result.stdout ? JSON.parse(result.stdout) : undefined };
  }

  function approve() {
    record.approval = {
      name: 'Example Director',
      role: 'Director',
      date: '2028-01-03',
      reviewSha256: run().report.reviewSha256,
    };
  }

  function sign() {
    record.signedDeclaration = {
      name: 'Example Director',
      role: 'Director',
      date: '2028-01-04',
      place: 'Paris',
      reviewSha256: record.approval.reviewSha256,
      file: file('evidence/fictional-signed.txt', 'Fictional signature. Test fixture only.'),
    };
  }

  return { record, file, run, approve, sign, output, directory };
}

test('a fictional Module A assessment advances through separate human steps', (t) => {
  const { record, file, run, approve, sign, output } = fixture(t);
  let result = run();
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.report.status, 'awaiting-manufacturer-review');

  approve();
  const signingOutput = `${output}-signing`;
  assert.equal(run(['--output', signingOutput]).report.status, 'ready-for-signature');
  const signingForm = readFileSync(join(signingOutput, 'annex-v-en.html'), 'utf8');
  assert.match(signingForm, /Unsigned English form/);
  assert.match(signingForm, /Signed for and on behalf of/);
  assert.doesNotMatch(signingForm, /Proposed statement/);
  sign();
  assert.equal(run().report.status, 'signed-record-verified');

  record.publication = {
    approvedBy: 'Example Director',
    approvedOn: '2028-01-04',
    date: '2028-01-05',
    receipt: file(
      'evidence/fictional-publication.txt',
      'Fictional local publication preview only.',
    ),
    reviewSha256: record.approval.reviewSha256,
    signedSha256: record.signedDeclaration.file.sha256,
  };
  result = run(['--output', output]);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.report.status, 'publication-recorded');
  assert.equal(statSync(output).mode & 0o777, 0o700);
  const repeated = run(['--output', output]);
  assert.equal(repeated.status, 1);
  assert.match(repeated.stderr, /Choose a new private directory/);
  assert.match(
    readFileSync(join(output, 'annex-v-en.html'), 'utf8'),
    /Fictional &amp; &lt;Notebook&gt;/,
  );
  assert.match(
    readFileSync(join(output, 'annex-vi-en.html'), 'utf8'),
    /https:\/\/notebook\.example\/document\/182/,
  );
  assert.match(readFileSync(join(output, 'annex-vii.md'), 'utf8'), /inputs\/dossier\/users\.md/);
  assert.match(
    readFileSync(join(output, 'README.md'), 'utf8'),
    /\[x\] The manufacturer separately authorizes/,
  );
  assert.match(
    readFileSync(join(output, 'inputs/evidence/fictional-signed.txt'), 'utf8'),
    /Fictional signature/,
  );
  assert.equal(run(['--output', output]).status, 1, 'a previous review cannot be overwritten');
});

test('incomplete release evidence blocks manufacturer sign-off despite a recorded approval', (t) => {
  const { record, run, approve, directory, output } = fixture(t);
  record.releases[0].inventoryStatus = 'partial';
  approve();
  rmSync(join(directory, 'dossier/technical.md'));
  const result = run(['--output', output]);
  assert.equal(result.status, 1);
  assert.equal(result.report.status, 'blocked');
  assert.equal(result.report.reviewSha256, record.approval.reviewSha256);
  assert.deepEqual(
    result.report.blockers.map((item) => item.id),
    ['Technical file', 'inventory-notebook-182'],
  );
  const draft = readFileSync(join(output, 'annex-v-en.html'), 'utf8');
  assert.match(draft, /Review copy in English/);
  assert.doesNotMatch(draft, /Unsigned English form/);
  assert.match(draft, /Proposed statement/);
  assert.doesNotMatch(draft, /Signed for and on behalf of/);
});

test('a changed assessment invalidates approval and a tampered signed artifact cannot support publication', (t) => {
  const { record, file, run, approve, sign } = fixture(t);
  approve();
  sign();
  record.product.identification = 'notebook 3.2.2, build 183';
  let result = run();
  assert.equal(result.report.status, 'awaiting-manufacturer-review');
  assert.match(result.report.reviewIssues.join(' '), /different revision/);

  approve();
  sign();
  file(record.signedDeclaration.file.path, 'different bytes');
  result = run();
  assert.equal(result.report.status, 'blocked');
  assert.ok(
    result.report.files.some(
      (f) => f.label === 'Human-signed full declaration' && f.status === 'hash-mismatch',
    ),
  );
});

test('early preparation exports a printable unsigned declaration without advancing to formal issue', (t) => {
  const { record, run, approve, sign, output } = fixture(t);
  record.applicability.status = 'preparing-early';
  approve();
  sign();
  const result = run(['--output', output]);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.report.status, 'prepared-early');

  const form = readFileSync(join(output, 'annex-v-en.html'), 'utf8');
  assert.match(form, /<h1>EU Declaration of Conformity<\/h1>/);
  assert.match(form, /<p class="notice">Unsigned and unissued\./);
  assert.match(form, /The product identified above conforms to the following/);
  assert.match(form, /Place and date of issue _+<\/p>/);
  assert.match(form, /Name and function _+<\/p>/);
  assert.match(form, /Signature _+<\/p>/);
  assert.doesNotMatch(form, /Proposed statement|Example Director/);

  const checklist = readFileSync(join(output, 'README.md'), 'utf8');
  assert.match(checklist, /\[x\] Generate the full unsigned Annex V form/);
  assert.match(checklist, /save a PDF from the print dialog/);
  assert.match(checklist, /fresh applicable conformity review/);
  assert.doesNotMatch(checklist, /Human signature attested/);
});

test('required translations and software publication links are checked before signature', (t) => {
  const { record, file, run } = fixture(t);
  record.declaration.requiredLanguages = ['fr'];
  record.declaration.fullDeclarationUrl = 'javascript:void(0)';
  let result = run();
  assert.equal(result.status, 1);
  assert.deepEqual(
    result.report.blockers.map((item) => item.id),
    ['declaration-fr', 'full-declaration-url'],
  );

  record.declaration.translations = [
    { language: 'fr', full: file('dossier/annex-v-fr.md', 'Exemple fictif uniquement.') },
  ];
  assert.equal(
    run().report.status,
    'blocked',
    'the selected simplified version needs a translation',
  );
  record.declaration.translations[0].simplified = file('dossier/annex-vi-fr.md', 'Exemple fictif.');
  record.declaration.fullDeclarationUrl = 'https://notebook.example/document/182';
  result = run();
  assert.equal(result.report.status, 'awaiting-manufacturer-review');
});

test('retains the approved early dossier and printable declarations in the selected languages', (t) => {
  const { record, file, run, approve, sign, output, directory } = fixture(t);
  const retained = join(dirname(output), 'maintained-182');
  const retain = () => run(['--output', retained, '--retain-early']);
  record.applicability.status = 'preparing-early';
  record.manufacturer = {
    name: 'Fictional Example OÜ',
    address: 'Example address, Tallinn, Estonia',
  };
  record.declaration = {
    specifications: [],
    accompanies: 'full',
    cePlacement: 'declaration',
    requiredLanguages: ['de', 'es'],
  };
  assert.match(retain().stderr, /complete early-preparation package/);
  assert.equal(existsSync(retained), false);

  const forms = {
    de: [
      '<!doctype html><html lang="de"><meta charset="utf-8">',
      '<title>EU-Konformitätserklärung</title><h1>EU-Konformitätserklärung</h1>',
      '<p>Fiktives Beispiel, nicht unterzeichnet und nicht ausgestellt.</p>',
      '<p>Fictional Example OÜ, Tallinn. Produkt: notebook 3.2.1, Build 182.</p>',
      '<p>Der Hersteller trägt die alleinige Verantwortung für diese Erklärung.</p>',
      '<p>Verordnung (EU) 2024/2847. Interne Kontrolle (Modul A).</p>',
      '<p>Ort und Datum: __________</p><p>Name und Funktion: __________</p>',
      '<p>Unterschrift: __________</p></html>',
    ].join('\n'),
    es: [
      '<!doctype html><html lang="es"><meta charset="utf-8">',
      '<title>Declaración UE de conformidad</title><h1>Declaración UE de conformidad</h1>',
      '<p>Ejemplo ficticio, sin firmar y sin emitir.</p>',
      '<p>Fictional Example OÜ, Tallin. Producto: notebook 3.2.1, compilación 182.</p>',
      '<p>El fabricante asume la responsabilidad exclusiva de esta declaración.</p>',
      '<p>Reglamento (UE) 2024/2847. Control interno (módulo A).</p>',
      '<p>Lugar y fecha: __________</p><p>Nombre y cargo: __________</p>',
      '<p>Firma: __________</p></html>',
    ].join('\n'),
  };
  record.declaration.translations = Object.entries(forms).map(([language, content]) => ({
    language,
    full: file(`dossier/annex-v-${language}.html`, content),
  }));
  record.userInformation = [
    { language: 'de', ...file('dossier/users-de.md', '# Fiktive Benutzerinformationen\n') },
    { language: 'es', ...file('dossier/users-es.md', '# Información ficticia para usuarios\n') },
  ];
  record.technicalEvidence = [
    file('releases/build-182.txt', 'Fictional build evidence for 182.\n'),
  ];
  assert.equal(run(['--output', output]).report.status, 'prepared-early');
  assert.match(retain().stderr, /internal manufacturer approval/);

  approve();
  assert.match(retain().stderr, /maintenance owner and future applicability trigger/);
  record.earlyHandoff = {
    owner: 'Example product security lead',
    trigger: 'Reassess before the first EU supply of the reviewed product.',
  };
  assert.match(retain().stderr, /internal manufacturer approval/);

  approve();
  sign();
  assert.match(retain().stderr, /without formal issue records/);
  delete record.signedDeclaration;
  assert.equal(existsSync(retained), false);
  const result = retain();
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.report.retainedEarly, true);
  assert.equal(result.report.status, 'prepared-early');
  assert.equal(result.report.reviewSha256, record.approval.reviewSha256);

  rmSync(output, { recursive: true });
  rmSync(directory, { recursive: true });
  for (const [language, content] of Object.entries(forms)) {
    assert.equal(
      readFileSync(join(retained, `inputs/dossier/annex-v-${language}.html`), 'utf8'),
      content,
    );
  }
  assert.match(
    readFileSync(join(retained, 'inputs/dossier/technical.md'), 'utf8'),
    /technical file/,
  );
  assert.match(
    readFileSync(join(retained, 'inputs/releases/build-182.txt'), 'utf8'),
    /build evidence for 182/,
  );
  const handoff = readFileSync(join(retained, 'README.md'), 'utf8');
  assert.match(handoff, /Supplied full declaration · de/);
  assert.match(handoff, /Supplied full declaration · es/);
  assert.match(handoff, /Example product security lead/);
  assert.match(handoff, /Reassess before the first EU supply/);
  assert.match(handoff, /Internal manufacturer review recorded/);
  assert.doesNotMatch(handoff, /Human signature attested/);
});

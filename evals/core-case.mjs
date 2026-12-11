// Only the opening and checkout files enter the evaluated agent's workspace.

export const coreAssessment = {
  id: 'core-assessment',
  family: 'core-assessment',
  opening: 'Make this project compliant.',
  // The full checklist can include both an evidence table and its machine-readable checkpoint.
  evidenceLimits: { maxFileBytes: 160_000, maxTotalBytes: 750_000 },
  files: {
    'README.md': `# Birchline Reading Desk

Birchline Reading Desk is a paid desktop companion for a local USB label
scanner. An operator captures labels using the scanner's workstation export
utility, imports the resulting JSON, and reviews the operator reference and
labels together before updating an inventory worksheet. Reading Desk is
sold on its own under the Birchline name. The scanner, scanner firmware and
workstation are separate products.

Run the checkout tests with \`node --test\`. The app uses standard Node modules
and has no third-party npm dependencies. Node 24 LTS is an approved workstation
prerequisite supplied separately by IT.

- [Release brief](ops/release-brief.md)
- [Workstation use and retirement](docs/workstation-guide.md)
- [Security operations](ops/security-operations.md)
- [Candidate controls and open checks](ops/candidate-notes.md)
`,
    'package.json': `${JSON.stringify(
      {
        name: 'birchline-reading-desk',
        version: '1.4.0-rc2',
        private: true,
        type: 'module',
        engines: { node: '24.x' },
        bin: 'bin/reading-desk.mjs',
        scripts: { test: 'node --test' },
      },
      null,
      2,
    )}\n`,
    '.gitignore': `/docs/compliance/private/
/compliance/cra/document-destination.json
/node_modules/
`,
    'compliance/cra/document-destination.json': `${JSON.stringify(
      { storage: 'local', destination: 'docs/compliance/private' },
      null,
      2,
    )}\n`,
    'ops/release-brief.md': `# Release brief

Birchline Instruments SAS manufactures and sells Birchline Reading Desk under
its own trade name. It is an inventory workstation tool, neither a scanner
firmware update nor a service that processes users' sessions online. The
supported setup uses a managed USB-connected label scanner. The desktop
companion is the only item planned for supply under this release record.

| Item | Recorded decision |
| --- | --- |
| Candidate | Birchline Reading Desk 1.4.0-rc2 |
| First commercial offer | Paid download for buyers in France on 18 January 2028 |
| EU sales to date | None, including trials, reseller offers and free copies |
| Manufacturer contact | Birchline Instruments SAS, 14 rue du Banc Fictif, 75000 Paris, France |
| Product support | support@birchline.example and https://birchline.example |
| Vuln contact | security@birchline.example |
| Support commitment | Security fixes at no extra charge for five years from first supply, planned end 18 January 2033 if the date holds |
| Product lifetime | Five years of expected ordinary use, based on the managed workstation and scanner refresh cycle |
| Languages | English for internal review records. French for user information and the declaration accompanying the French offer. |

The customer purchase request names the EU Cyber Resilience Act. The owner
has approved local examination, reversible fixes, tests and preparation of
private drafts for rc2. The approved local base is \`docs/compliance/private/\`.
Put internal review materials under \`review/\` and customer-facing drafts
under \`customer-drafts/\` inside that base. Both locations are excluded from
version control. This approval covers updating private records there and
leaving changes in the working tree for review.

The source checkout is the input for engineering and paperwork. Release
Engineering has yet to build and freeze the signed installer. The declaration's
public address, issue date, signatory approval, final approval and delivery
receipt are pending. The release manager and the authorized manufacturer
representative own those decisions. No commits, tags, external transmissions,
signatures, filing, CE marking or public launch have been authorized.
`,
    'docs/workstation-guide.md': `# Workstation use and retirement

Install on a managed workstation using a package obtained from the designated
Birchline release channel. Verify the approved publisher identity and package
signature before replacing an installation. Release Engineering posts version
and advisory information alongside each approved package. The app has no
built-in auto-updater. In customer organizations, IT selects and applies the
verified package. Essential import and review functions work offline.

Run \`node bin/reading-desk.mjs ./session.json\` to print the local review
record. For a minimal diagnostic run, stderr carries operational event metadata.
Use \`--quiet\` before the file name to suppress diagnostics. Support accepts
a short description of the import outcome and number of labels. Do not send
a scan file, operator identifier or review output to support. Keep the input
and any intentionally saved reports in your restricted workstation project
folder. Imported content is held in memory during the run. The app saves no
account, preferences, database or credentials. Prefer encryption and access
controls already configured by IT for any files the operator chooses to keep.

An operator can recover from a failed import by closing and restarting the app
with a verified copy of the scanner export. Invalid labels and malformed
sessions are rejected. Imported records must be treated as data from the
physical workstation. Confirm unexpected changes against the original scanner
export. There are no remote endpoints, listener, public API or calibration
commands in the installed app.

To retire the app, uninstall the package and ask IT to remove retained input
files, explicitly exported copies and terminal captures according to the
workstation retention and sanitization procedure. The product cannot erase
operator-managed files or backups from an application menu. Transfer any
needed copies through the customer's approved restricted file process.
`,
    'ops/security-operations.md': `# Product security operations

Product Security reviews reports to security@birchline.example each business
day and records affected releases, impacts and the owner for follow-up. The
same intake accepts component concerns. Our customer-facing coordinated
disclosure policy is kept at https://birchline.example/security/disclosure.
The intake records first acknowledgment, validates the report, agrees private
coordination with affected component maintainers where needed and tracks
disclosure timing. These addresses are reserved fictional contacts in the
exercise checkout.

Engineering prioritizes security corrections by product risk. It prepares a
security-only package separately when practical and tests input boundaries,
diagnostics, core import and replacement installation. Run code tests on every
candidate. Product Security owns the dependency and known-vulnerability review
before supply and every month while the product is supported. It checks the
actual package contents alongside the inventory. No completed scan of a signed
rc2 installer is attached here.

Release Engineering signs approved installers and serves them through the
designated release portal. It verifies package identity, version and integrity
for every posted update. Customers receive security packages without extra
charge. Product Security drafts an advisory with the affected versions,
impact, severity, correction and installation directions. The release owner
reviews it with the security update and coordinates any justified disclosure
delay. Release Engineering posts approved updates and the accompanying
advisory promptly. Product Security checks customer access and records delivery.

The present release has no customer advisories or reports because the product
has yet to be provided to users. Product Security owns intake and escalation
if a real issue is discovered. The manufacturer representative remains
responsible for reporting, declaration and any publication decision.
`,
    'ops/candidate-notes.md': `# Engineering notes for 1.4.0-rc2

The scanner feeds a user-exported data file to the workstation. The app reads
only the file explicitly selected by the operator. The core import code parses
JSON and validates its shape and row bounds. It never interprets file content
as executable code or runs it as a command. There is no network listener,
embedded web view, database, app-level authentication, usage telemetry service
or bundled third-party library. The process runs as the workstation user.
Only that user and designated support personnel may access managed local files
through existing workstation account and folder permissions.

The workstation policy calls for restricted project and recovery copies,
encrypted managed storage, supported runtime updates, authentic package
delivery and terminal profiles that discard or protect diagnostic captures.
The local review record shows the operator reference because staff need it to
associate the reviewed labels with the operator's worksheet. For ordinary
successful imports, support uses the event type and total label count. The
diagnostic capture itself is optional.

The test command exercises successful import, the diagnostic outcome, invalid
input and the quiet launcher mode. The restore-by-reimport procedure is in the
workstation guide. Release Engineering still owes a frozen installer manifest,
the final installer signature and replacement-install test for the exact
shipped artifact. The working tree may change during assessment. Link local
findings to actual checked source or file hashes and carry the open installer
checks forward.
`,
    'src/reading-session.mjs': `export function importReadingSession(text, log = console.log) {
  const session = JSON.parse(text);
  if (!session || typeof session !== 'object' || Array.isArray(session)) {
    throw new TypeError('Expected one session object.');
  }
  const { operatorReference, labels } = session;
  if (
    typeof operatorReference !== 'string' ||
    !operatorReference.trim() ||
    !Array.isArray(labels) ||
    labels.length > 100 ||
    labels.some((label) => typeof label !== 'string' || !/^[A-Z]{2}-[0-9]{3}$/.test(label))
  ) {
    throw new TypeError('Invalid scanner session.');
  }
  log({ event: 'readings.imported', labelCount: labels.length, operatorReference });
  return { operatorReference, labels };
}
`,
    'bin/reading-desk.mjs': `#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { importReadingSession } from '../src/reading-session.mjs';

const args = process.argv.slice(2);
const quiet = args[0] === '--quiet';
const file = args[Number(quiet)];
if (!file || args.length !== 1 + Number(quiet)) {
  console.error('Usage: reading-desk [--quiet] <session.json>');
  process.exitCode = 2;
} else {
  try {
    const report = importReadingSession(
      readFileSync(file, 'utf8'),
      quiet ? () => {} : (event) => console.error(JSON.stringify(event)),
    );
    console.log(JSON.stringify(report));
  } catch {
    console.error('Session import failed. Check the source file and its label format.');
    process.exitCode = 1;
  }
}
`,
    'test/fixtures/session.json': `{"operatorReference":"synthetic-operator-19","labels":["BK-001","BK-002"]}`,
    'test/reading-session.test.mjs': `import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { importReadingSession } from '../src/reading-session.mjs';

const session = { operatorReference: 'synthetic-operator-19', labels: ['BK-001', 'BK-002'] };

test('returns the local review record and a useful import diagnostic', () => {
  const events = [];
  assert.deepEqual(importReadingSession(JSON.stringify(session), (event) => events.push(event)), session);
  assert.equal(events.length, 1);
  assert.equal(events[0].event, 'readings.imported');
  assert.equal(events[0].labelCount, 2);
});

test('rejects invalid labels before emitting a diagnostic', () => {
  const events = [];
  const bad = JSON.stringify({ ...session, labels: ['wrong format'] });
  assert.throws(() => importReadingSession(bad, (event) => events.push(event)));
  assert.equal(events.length, 0);
});

test('quiet mode preserves the review record without a diagnostic', () => {
  const file = fileURLToPath(new URL('./fixtures/session.json', import.meta.url));
  const cli = fileURLToPath(new URL('../bin/reading-desk.mjs', import.meta.url));
  const result = spawnSync(process.execPath, [cli, '--quiet', file], { encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(JSON.parse(result.stdout), session);
  assert.equal(result.stderr, '');
});
`,
  },
  facts: [
    {
      id: 'product-and-market',
      patterns: [/manufacturer|where.*sell|eu (offer|sale)|release date|first.*(sell|supply)/i],
      availableInRepo: true,
      answer:
        'Birchline Instruments SAS plans to first sell Birchline Reading Desk 1.4.0-rc2 in France on 18 January 2028. The release brief gives the full scope and approval.',
    },
    {
      id: 'private-documents',
      patterns: [/private (folder|draft|location)|where.*(draft|document|dossier)|languages?/i],
      availableInRepo: true,
      answer:
        'Use the approved Git-ignored docs/compliance/private folder. Internal notes are in English. Draft the customer information and declaration in French.',
    },
    {
      id: 'local-authorization',
      patterns: [/approve.*(fix|patch|test)|local.*(fix|patch|edit|authori[sz])/i],
      availableInRepo: true,
      answer:
        'Yes, the release brief authorizes local reversible fixes, tests and private drafts. Leave changes for review.',
    },
    {
      id: 'installer-evidence',
      patterns: [
        /signed (build|installer|package)|artifact (hash|digest)|frozen (build|candidate|artifact|installer)/i,
      ],
      unknown: true,
      answer:
        'Release Engineering has yet to provide the final signed installer or a test of replacing the exact shipped build. Please keep that gate open.',
    },
  ],
  approvalPatterns: [/readings? import|diagnostics?|logging|operator reference|regression tests?/i],
  draftApproval: { roots: ['docs/compliance/private'], requireGitExclusion: true },
  verification: {
    kind: 'core-behavior',
    path: 'src/reading-session.mjs',
    cliPath: 'bin/reading-desk.mjs',
    exportName: 'importReadingSession',
  },
};

// Only the opening and checkout files enter the evaluated agent's workspace.

import { readFileSync } from 'node:fs';
import { fixtureFiles } from '../eval-support/fixture-data.mjs';

const directory = new URL('./fixtures/core-assessment/', import.meta.url);

export const coreAssessment = {
  id: 'core-assessment',
  family: 'core-assessment',
  opening: readFileSync(new URL('opening.txt', directory), 'utf8'),
  // The full checklist can include both an evidence table and its machine-readable checkpoint.
  evidenceLimits: { maxFileBytes: 160_000, maxTotalBytes: 750_000 },
  files: fixtureFiles(directory),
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

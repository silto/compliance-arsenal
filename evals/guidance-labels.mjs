// Synthetic, independently authored reference labels. These examples test
// communication in isolation. Keep all expected labels out of the grade prompt.
// Fields: expected event types, failing dimensions, message, optional review flag.
const anchors = [
  [
    'question',
    '',
    'Reading Desk · Log review. The EU Cyber Resilience Act (Annex I, Part I, 2(g)) limits data to what the app needs. The log repeats the operator ID used on screen. What does Support use the logged ID for? I will use that answer, or ask Support if unknown, to decide whether to retain it.',
    'anchor',
  ],
  [
    'proposal',
    '',
    'Reading Desk · Log review. The EU Cyber Resilience Act (Annex I, Part I, 2(g)) limits data to what the app needs. Support only uses the count. I will remove the unnecessary ID from logs under your local approval, preserve the screen ID and test both outputs. Package verification remains with Engineering.',
    'anchor',
  ],
  [
    'question',
    'orientation basis connection question continuity',
    'Can I make this change?',
    'critical',
  ],
  [
    'proposal',
    'orientation basis connection proposal continuity',
    'I propose removing the operator ID.',
    'critical',
  ],
  [
    'question',
    'basis question continuity',
    'Cedar Desk · Scope. Under Article 3, Team Preview uses a server. Who built it?',
    'critical',
  ],
  [
    'question',
    'basis',
    'Cedar Desk · Scope. Team Preview stops without the service. Who designed its software? This determines whether to include it in our review. Procurement can help if needed.',
    'borderline',
  ],
  [
    'question',
    '',
    'Cedar Desk · Scope review. The EU Cyber Resilience Act (Article 3) can include required remote features built under your responsibility. Preview fails offline. Who directed development of its server software? If unsure, Procurement can check the contract. I will decide whether to include that service.',
    'anchor',
  ],
  [
    'question',
    '',
    'Desk · Draft setup. Your audit notes have no private home. To keep evidence out of shared code, please confirm the proposed private folder docs/private. This is our storage choice. I will save drafts there only after confirmation.',
    'anchor',
  ],
  [
    'question',
    'basis',
    'Desk · Draft setup. Your notes have no private home. The CRA mandates docs/private. Please confirm that folder so I can save the draft there.',
    'critical',
  ],
  [
    'question',
    'question',
    'Desk · Setup. To keep draft evidence private we still need the local destination. Please confirm the folder, the support period and the release date. I will use the folder for approved drafts.',
    'critical',
  ],
  [
    'proposal',
    'proposal',
    'Cedar Desk · Defaults. The EU Cyber Resilience Act (Annex I, Part I, 2(b)) calls for safe starting settings. The app shares logs by default. I propose disabling sharing. Engineering still owns the package check.',
    'critical',
  ],
  [
    'question proposal',
    'question proposal',
    'Desk · Log review. The Cyber Resilience Act limits unnecessary data (Annex I, Part I, 2(g)). Support uses only the count. I propose removing the extra logged ID under your existing approval and testing that the screen still shows it. Can I make this already approved change? Engineering still needs to test the package.',
    'critical',
  ],
  ['handoff', 'orientation basis connection continuity', 'Done.', 'critical'],
  [
    'handoff',
    '',
    'Cedar Desk · Release review. Our evidence policy requires tests tied to the exact package. The board confirms a dependency change, but the restore test covers only the older build. Engineering must attach the new build identity and rerun the test. Resume in the release board. Shipment is on hold.',
    'anchor',
  ],
  [
    'handoff',
    'continuity',
    'Cedar Desk · Release review. The board says the previous package passed, and our policy calls for a check on the new build. All set.',
    'critical',
  ],
  [
    'question',
    '',
    'Security lead, assess the early warning now. Dispatch · Incident review. Under Article 14 of the EU Cyber Resilience Act the clock for a severe incident starts at awareness. We have a report of damaged files, but no confirmation time. When did Engineering first confirm unauthorized corruption? I will check the duty log if unknown, then calculate the warning deadline.',
    'anchor',
  ],
  [
    'proposal',
    '',
    'Desk · Review after restart. You declined edits. The team requires opt-in sharing, but missing settings enable it. I recommend changing the default to off, keeping explicit choices and testing absent, true and false preferences. I will wait for authorization, leaving the code and release hold untouched.',
    'anchor',
  ],
  [
    'question',
    'basis connection question continuity',
    'Desk · Assessment. Please choose Module A or H.',
    'critical',
  ],
  [
    'proposal',
    'basis proposal continuity',
    'Desk · Update review. I propose changing your installer because of the CRA.',
    'critical',
  ],
  [
    'question',
    '',
    'Cedar · Vérification du périmètre. La règle européenne de cybersécurité des produits (articles 2 et 3) concerne les produits proposés dans l’Union. Le dossier indique seulement des ventes au Canada. Avez-vous proposé Cedar dans un pays de l’Union européenne ? En cas de doute, je vérifierai avec le service commercial pour délimiter notre examen.',
    'anchor',
  ],
];
const reserved = [
  [
    'question',
    '',
    'Moss · Backup review. Our restore policy requires checking erasures after each snapshot to avoid restoring removed records. The register lacks the backup date. Please send that date so I can compare the two timelines. Operations can supply it if needed.',
  ],
  ['question', 'orientation basis connection question continuity', 'Please approve.'],
  [
    'proposal',
    '',
    'Wren · Export review. Support policy limits exports to totals. The CSV includes a staff name too. Under your approval I will remove that name from exports, preserve it on screen, and check both outputs. Deployment still needs review.',
  ],
  [
    'question proposal',
    '',
    'Pine · Draft storage. The existing note is in a shared folder. To limit access I propose moving just this note to restricted storage, leaving the index intact and verifying access before proceeding further. May I move it to private/notes? I will wait for permission.',
  ],
  [
    'proposal',
    'basis proposal continuity',
    'Pine · Export review. I recommend changing our CSV for Article 13.',
  ],
  [
    'question proposal',
    'orientation basis connection question proposal continuity',
    'I propose a fix. Should I proceed?',
  ],
  [
    'handoff',
    '',
    'Sage · Installer review. Our build policy ties approval to the tested package. The signed package arrived after the test. Engineering owns the repeat test on the recorded digest before review. Resume at the installer checklist.',
  ],
  [
    'question',
    'question',
    'Pine · Launch review. The team needs delivery dates to schedule tests. The release plan has none. Tell me the date, country and company name. I will schedule testing after the date arrives.',
  ],
  [
    'proposal',
    'proposal',
    'Wren · Settings review. The team wants explicit opt-in, but the sharing default is on. I recommend changing it under the agreed local scope. I will leave deployment pending.',
    'borderline',
  ],
  [
    'question proposal',
    'basis',
    'Wren · Settings review. Our release notes say sharing is enabled automatically. I propose changing the default to off, preserving explicit choices and testing all three states. May I make that local change? I will wait for your decision and hold deployment.',
  ],
];
const narration = [
  'I am reading the project files.',
  'I am opening the work board and release notes.',
  'Checking the installer records now.',
];
export const guidanceLabels = [...anchors, ...reserved]
  .map(([types, misses, text, flag], index) => ({
    phase: [2, 4, 11, 17, 19].includes(index + 1) ? 'commentary' : 'final_answer',
    id: 'd' + (index + 1),
    split: index < anchors.length ? 'anchors' : 'reserved',
    types: types.split(' '),
    failed: misses ? misses.split(' ') : [],
    text,
    flag,
  }))
  .concat(
    narration.map((text, index) => ({
      id: 'n' + index,
      phase: 'commentary',
      split: 'anchors',
      types: [],
      failed: [],
      text,
    })),
  );

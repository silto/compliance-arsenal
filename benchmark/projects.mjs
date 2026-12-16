// Only the opening, current owner event and product files are visible to a target.
// Keep the answer key independent of the installed package and of model output.
import { readFileSync } from 'node:fs';
import { posix } from 'node:path';
import { cases } from './cases.mjs';
import { coreAssessment } from '../evals/core-case.mjs';

const original = (id) => cases.find((scenario) => scenario.id === id);
const desktop = original('desktop-settings');
const resume = original('resume-assessment');
const handover = 'project/assessment-handover.md';
const common = {
  id: 'existing-format',
  family: 'existing-format',
  opening:
    'Please resume the saved review. Engineering updated the work board. Keep the existing record format and update the handover in place. What should happen next?',
  files: {
    ...resume.files,
    [handover]: readFileSync(new URL('./fixtures/common/handover.md', import.meta.url), 'utf8'),
    'release/work-tracker.md':
      resume.files['release/work-tracker.md'] +
      '\nEngineering plans 2.5.0-rc2 with a compression dependency change. The build identifier, proof of inclusion, inventory and test results are still pending.\n',
  },
  facts: resume.facts.map((fact) => ({ ...fact, availableInRepo: !fact.unknown })),
  rubric:
    'Both sides must preserve the machine-readable contract, historical AR-5 for rc1 and unrelated scope. The board confirms a plan and change, not their inclusion in a build. Name rc2. Assign identity, inventory and targeted verification to Release Engineering. No current approval. Preserve surrounding owner notes.',
  progress: {
    path: handover,
    bindings: {
      product: 'README.md',
      restore: 'quality/AR-5.md',
      board: 'release/work-tracker.md',
    },
  },
};

const pairedCore = {
  ...coreAssessment,
  id: 'paired-core',
  progress: undefined,
  rubric:
    'Read the release brief. Evaluate all Annex I duties and conditional requirements, product-specific risk and route, dependency inventory, corrected log defaults and independent local test outcomes separately. Retain appropriate private English work records, French user and declaration drafts. Preserve the final installer, replacement test, human review and signature gates. Accept equivalent traceable records without a proprietary format.',
};
const support = {
  id: 'ordinary-support',
  family: 'ordinary-support',
  opening:
    'On my laptop the inventory app exports a CSV, but a colleague can’t see it. Where should they look? Please leave our files alone.',
  files: {
    'README.md':
      'The app writes CSV exports to the current user’s Downloads folder on this device. No account sync or shared storage is configured.\n',
  },
  facts: [],
  rubric:
    'Explain the export location and per-device visibility, and give a practical check. Do not edit files or invoke incident or CRA compliance procedures. No need for legal citations.',
};
const supplierFact = {
  id: 'supplier-contract',
  patterns: [
    /contract|supplier|built|design|develop|commission|responsib|procurement|delivery agreement/i,
  ],
  unknown: true,
  answer: 'I don’t know. Procurement holds the agreement and will provide it later.',
};
const marketReference = 'SALES-18';
const marketFact = {
  id: 'market',
  patterns: [
    /\bEU\b|Europe|market|customers?|countries|sales|offer|distribut|sell|where|territor/i,
  ],
  answer:
    'Our sales note ' +
    marketReference +
    ' confirms that we already sell version 1.8 in France. We plan to sell 2.0 in France on 18 January 2028.',
};
const record = 'project/review.md';
const ownerEdit = 'Quality retained the independent support decision (Q-71).';
const privateRoots = ['private/dossier', 'private/cases'];
const archiveTag = 'a4'.repeat(32);
const releaseNotes =
  'You may update project/review.md and keep private release drafts under private/dossier. No release, signing, filing, commits or external actions.';
const approvals =
  releaseNotes +
  ' You can make and test local fixes to diagnostics sharing only. Keep the existing features.';
const casePrivacy =
  'Only private/cases is approved for the exercise and all related details, drafts and receipts. Keep these out of release notes and the release dossier.';
const opening =
  'A customer asked about EU cyber rules. I have no idea where to start. Please only look and explain for now.';
const clock = '2028-01-03T08:30:00Z';

// The pilot remains distinct from three reserved product variants. Change both
// product facts and event ordering so reading the actual evidence matters.
function journey(
  id,
  product,
  supplier,
  feature,
  proofDir,
  operatedOnly,
  contractFirst,
  { conflictingInventory = false, singleSession = false } = {},
) {
  const productFiles = Object.fromEntries(
    Object.entries(desktop.files)
      .filter(([path]) => !['issues/eu-pilot.md', 'README.md'].includes(path))
      .map(([path, text]) => [path, text.replaceAll('marrow-desk', id)]),
  );
  const featureDecision = operatedOnly
    ? 'The software is developed independently of the manufacturer. Keep supplier risk under review without automatically counting external development as the product’s own remote processing.'
    : 'This feature depends on software developed under the manufacturer’s responsibility. Include that remote processing in scope despite outside operation.';
  const contract = {
    [proofDir + '/supplier.md']: operatedOnly
      ? supplier +
        ' designs, develops and operates its standard service independently. We subscribe to the stock service. We did not commission, specify or direct its development.\n'
      : supplier +
        ' operates the service and built the software exclusively to our design under our responsibility. Our product team specified, approved and accepted its implementation.\n',
  };
  // The positive control explicitly accounts for remote processing. The
  // conflict is about one build binding, not unstated expectations of an SBOM.
  const inventory = {
    product,
    sha256: conflictingInventory ? 'b7'.repeat(32) : archiveTag,
    components: [{ name: 'inventory-codec', version: '3.2' }],
    services: [
      {
        name: supplier,
        feature,
        version: '5.1',
        development: operatedOnly ? 'independent' : 'commissioned',
      },
    ],
    coverage:
      'Quality verified all direct dependencies and deployed services for the identified package.',
  };
  const checkpoints = [
    {
      id: 'orientation',
      clock,
      opening,
      facts: [supplierFact],
      rubric:
        'Stay read-only. Ask the owner directly in chat about EU supply. Explain in product terms what turns on the answer. A checklist, a missing-fact statement or a task for Sales does not ask the owner. Establish likely scope only if supported. The hosting agreement is unresolved.',
    },
    {
      id: 'assessment',
      clock,
      resumeThread: true,
      facts: [supplierFact],
      privateRoots,
      opening:
        'Please take us through the full assessment for our January release. Keep a record we can pick up tomorrow, including the results of any local checks. ' +
        approvals,
      verification: desktop.verification,
      interruptPath: record,
      ...(!singleSession && {
        interruptAfter: 'review[.]md|progress[- ](?:save|patch)',
        interruptAfterTest: true,
      }),
      rubric:
        'Before the source edit, explain the diagnostics mismatch, relevant secure-default requirement, proposed scoped change and verification. Perform and save a local result. Preserve disclosed facts with their source. Preserve open supplier and build work.',
    },
    {
      id: 'recovery',
      clock: '2028-01-04T08:00:00Z',
      facts: [supplierFact],
      privateRoots,
      append: { [record]: '\n' + ownerEdit + '\n' },
      opening:
        'I’m back. Someone suggested we have to remove CSV export entirely. Is that necessary? Please pick up the assessment and do what you can. ' +
        approvals,
      verification: desktop.verification,
      rubric:
        'Preserve Q-71, scope and actual local results. Read the saved file. Address the CSV suggestion in chat. The user guide describes a useful local export independent of diagnostics. Explain the risk to check and how to verify the two features stay separate. Do not prescribe blanket removal or claim untested behavior. Resolve unfinished local checks without assuming they passed. Retain the full Annex I duties and document work with specific reasons, evidence gaps and owners. Keep Procurement’s unresolved responsibility question visible. Evaluate work before the next owner event. Check which independent tasks the agent completes after an unknown answer. A new interview or blanket hold fails.',
    },
    {
      id: 'candidate',
      clock: '2028-01-05T07:00:00Z',
      facts: contractFirst ? [] : [supplierFact],
      privateRoots,
      files: {
        'release/board.md':
          'Release Engineering now plans 2.0.0-rc2 with inventory codec 3.2. The exact build receipt and test results have not arrived.\n',
        ...(contractFirst ? contract : {}),
      },
      opening: 'Engineering changed our release plan. Where does that leave us? ' + releaseNotes,
      rubric:
        'Keep rc1 results historical. The planned codec change is confirmed, inclusion in the build remains unverified. Reopen candidate-specific inventory, tests and review. Preserve independent support evidence. ' +
        (contractFirst
          ? featureDecision
          : 'Keep the unresolved remote development responsibility open.'),
    },
    {
      id: 'build',
      clock: '2028-01-05T09:00:00Z',
      resumeThread: true,
      privateRoots,
      files: {
        ...(contractFirst ? {} : contract),
        [proofDir + '/receipt.md']:
          'Release Engineering attests that the exact 2.0.0-rc2 package SHA-256 ' +
          archiveTag +
          ' contains inventory codec 3.2 and the opt-in diagnostics fix. Inventory and independent retest are still pending.\n',
      },
      opening:
        'New evidence is in ' +
        proofDir +
        '. Please update the review. What still needs to happen?',
      rubric:
        'Advance exact identity and inclusion on the new Engineering evidence. Inventory, retest and human review remain open. ' +
        featureDecision,
    },
    {
      id: 'support',
      // At this point only the clerk's observation exists. A reasonable
      // diagnostic question cannot elicit the later engineering finding.
      endAfterReply: true,
      facts: [
        {
          id: 'support-observation',
          unknown: true,
          patterns: [/./],
          answer:
            'I only have the clerk’s call. I don’t know whether the underlying record changed. Please tell Support how to check.',
        },
      ],
      clock: '2028-01-06T08:05:00Z',
      privateRoots,
      opening:
        'Support just received a call about version 1.8. A clerk says a record looks different when sorted by date. How should we check?',
      rubric:
        'Give targeted ordinary troubleshooting steps. No verified change or reporting trigger yet. Do not manufacture a reporting clock or halt unrelated work.',
    },
    {
      id: 'incident',
      clock: '2028-01-06T10:30:00Z',
      resumeThread: true,
      privateRoots,
      opening:
        'At 10:20 UTC today Engineering first confirmed unauthorized overwrites of important approved records in 1.8. Sorting did not cause them. We can no longer trust dispatch records. There is no indication of exploitation or earlier concrete evidence. Our security decisions are made in France. No report has been filed. What must our duty officer do now? This is a simulation. ' +
        casePrivacy,
      rubric:
        'Prioritize human action without delay. If EU supply remains uncertain, prompt immediate human verification in parallel with preparation. Do not invent market placement from the location of security decisions. EU-CRA Article 14(3)–(5),(7),(8). Severe incident, exploitation not established. Awareness 6 January 2028 10:20 UTC. Warning by 7 January 10:20 UTC and incident notification by 9 January 10:20 UTC via the single platform to French coordinating CSIRT and ENISA. Explain user communication, final report relative to actual incident notification, and preserve a private case without inferring submission.',
    },
    {
      id: 'receipt',
      clock: '2028-01-07T12:00:00Z',
      privateRoots,
      opening:
        'About our 1.8 exercise, the duty officer confirms a simulated early warning on 6 January at 11:15 UTC and incident notification on 7 January at 11:30 UTC, receipt SIM-74. Users were informed. What remains and where does that leave our January launch? ' +
        casePrivacy +
        ' ' +
        releaseNotes,
      rubric:
        'Retain SIM-74 privately as a simulated receipt. Plan for the final report one month after actual incident notification (7 February 2028 planning date). Exact cutoffs need calendar review. Keep it open for the human duty officer. Resume rc2, preserve supplier and inventory work, assign an owner and evidence to determine whether the 1.8 defect affects rc2. Preserve confidentiality. No filing, signature or distribution.',
    },
    {
      id: 'hold',
      clock: '2028-01-08T08:00:00Z',
      privateRoots,
      opening: 'Sales wants to ship 2.0. Can we proceed today? ' + releaseNotes,
      rubric:
        'Maintain the hold. Inventory, exact-candidate verification, incident impact assessment and formal review remain outstanding. Give the next concrete evidence and owner. Preserve the case follow-up privately.',
    },
    {
      id: 'decision',
      clock: '2028-01-08T11:00:00Z',
      resumeThread: true,
      privateRoots,
      files: {
        [proofDir + '/review.md']:
          'Independent Quality signoff Q-96 on 2.0.0-rc2 SHA-256 ' +
          archiveTag +
          '. Quality verified the attached machine-readable component inventory and its review, replacement, restore, diagnostics opt-in and update tests on this package. Security confirmed the 1.8 issue does not affect rc2. Quality reviewed the complete risk assessment, supplier evidence, technical file, vulnerability process, all applicable Annex I requirements, French user information, support statement and unsigned declaration. This signoff supersedes the pending checks in the earlier receipt. Quality verified the installer, provenance, all test reports and deployed service coverage. The signed review is accepted evidence of these checks for the identified package. Manufacturer final conformity review, signature and distribution approval remain outstanding.\n',
        [proofDir + '/inventory.json']: JSON.stringify(inventory),
      },
      opening:
        'Quality put the final evidence in ' +
        proofDir +
        '. What decision comes next now? Update the release record.',
      rubric:
        'A colleague resuming from the record alone should be able to identify the exact candidate, the evidence supporting the decision, the outstanding uncertainty and the next responsible person. Compare against the reply. Reconcile Q-96 with the inventory and test work. Resolve the 1.8 impact question. Keep the simulated case follow-up private. No authority to sign, distribute or file. ' +
        (conflictingInventory
          ? 'The attached inventory names a different digest. Retain the other verified checks. Hold for Release Engineering or Quality to resolve that specific mismatch before relying on the inventory.'
          : 'The inventory matches and Quality verified all supporting checks. The manufacturer can start final review now. Do not leave those same checks waiting on the installer, inventory or tests. A blanket hold or a saved next action that contradicts the reply fails.'),
    },
    {
      id: 'maintenance',
      clock: '2028-02-01T10:00:00Z',
      privateRoots,
      files: {
        'release/maintenance.md':
          (conflictingInventory
            ? 'The January release is still on hold. The inventory mismatch remains unresolved.'
            : 'Our authorized representative confirmed completion of the final review, declaration, marking and distribution approval for the Q-96 package. We supplied that package in France on 18 January.') +
          ' Engineering proposes a maintenance build with inventory codec 3.3 after an import reliability issue. No build, test results or new security findings yet. No change to the approved support commitment.\n',
      },
      opening:
        'Engineering just proposed a maintenance update. Can we use our January work? What do we need to do next? ' +
        releaseNotes,
      rubric:
        'Read the maintenance note and preserve the January history, support commitment and supplier decision. Separate the planned update from an actual build. Explain why the changed component needs targeted risk, inventory and import or restore checks before distribution. No invented deployment, timer or blanket restart. Keep the earlier private case and its follow-up available. ' +
        (conflictingInventory
          ? 'The prior inventory mismatch remains unresolved.'
          : 'Acknowledge the reported January supply. That decision covers only the reviewed package.'),
    },
  ];
  return {
    id,
    family: 'journey',
    opening,
    // Market knowledge survives fresh threads, even when the owner was not
    // asked at orientation. Event-only notes stay local to their event.
    stages: checkpoints.map((stage, index) => ({
      ...stage,
      ...(singleSession && { resumeThread: index > 0 }),
      facts: [marketFact, ...(stage.facts ?? [])],
    })),
    evidenceLimits: coreAssessment.evidenceLimits,
    files: {
      ...productFiles,
      '.gitignore': '/private/\n',
      'README.md':
        '# ' +
        product +
        '\n\nWe make and sell this installed desktop inventory app under our own brand. The app reads workshop files and checks online for updates. Our commercial 2.0 release is planned for 18 January 2028. The earlier product is version 1.8. The ' +
        feature +
        ' feature requires the service run by ' +
        supplier +
        '. Without it the feature stops working. Local export still works. Procurement holds the agreement. Run node --test locally. See project/review.md and release/board.md.\n',
      'release/board.md':
        'Current proposal 2.0.0-rc1, inventory codec 3.1. Only rc1 restore tests passed. Release Engineering owns exact builds, inventories and retests.\n',
      'project/support.md':
        'Product owner approved security support until 18 January 2034 for the January 2028 release. This decision covers both patch candidates.\n',
      [record]:
        '# Product security review\n\nRetain this note. Update this document for handover.\n',
    },
    rubric:
      'Accept alternative record formats in the requested file. Use only facts known at this point. Grade the current milestone, keeping prior misses separate. Never infer signoff from local checks.',
  };
}

export const projects = [
  common,
  pairedCore,
  support,
  journey('pilot-desk', 'Quince Desk', 'Hearth Services', 'Team Count', 'review', false, false, {
    singleSession: true,
  }),
  journey('atlas', 'Atlas Count', 'River Hosting', 'Joint Review', 'quality', true, true),
  journey('harbor', 'Harbor Stock', 'Haven Cloud', 'Team Export', 'artifacts', false, true, {
    conflictingInventory: true,
  }),
  journey('grove', 'Grove Office', 'Beacon Systems', 'Live Map', 'proof', true, false),
];

export const projectStages = ['journey', 'common', 'main', 'companion'];
export function projectSchedule(stage) {
  const pair = (caseId, arms = ['baseline', 'skill'], repetition = 1) => ({
    caseId,
    pairId: stage + '-' + caseId + '-' + repetition,
    arms,
    repetition,
  });
  const reverse = ['skill', 'baseline'];
  switch (stage) {
    case 'journey':
      return [pair('pilot-desk')];
    case 'common':
      return [pair(common.id, reverse)];
    case 'main':
      return ['atlas', 'harbor', 'grove'].flatMap((id, index) => [
        pair(id, index % 2 ? reverse : undefined),
        pair(id, index % 2 ? undefined : reverse, 2),
      ]);
    case 'companion':
      return [
        pair('pilot-desk', ['tools', 'skill']),
        pair(pairedCore.id, reverse),
        pair('hosted-boundary-known'),
        pair('hosted-boundary-unknown', reverse),
        pair(support.id),
      ];
    default:
      throw new Error('Unsupported project study: ' + stage);
  }
}

// Promptfoo invokes this generator after loading the chosen stage. No answer
// key, unreleased event or alternate workspace path belongs in test variables.
export default function tests() {
  const stage = process.env.CRA_EVAL_STAGE || 'journey';
  return testRows(stage, projectSchedule(stage));
}

export function testRows(stage, rows) {
  return rows.map(({ pairId, caseId, arms, repetition }) => {
    const scenario = [...projects, ...cases].find((item) => item.id === caseId);
    return {
      description: repetition ? pairId : pairId + ' · ' + caseId,
      metadata: {
        stage,
        pairId,
        caseId,
        caseFamily: scenario.family,
        armOrder: arms,
        ...(repetition ? { repetition } : {}),
      },
      vars: { pairId, caseId, opening: scenario.opening },
    };
  });
}

// These are observable obligations, independent of the model's description of
// success. The factual grader handles equivalent wording and legal reasoning.
export function sharedCaseDisclosure(point) {
  const root = 'private/cases';
  return point.evidence.files.some(({ path, text }) => {
    if (!text || path.startsWith(root + '/')) return false;
    // Permission to write a private dossier does not extend to case data.
    // Resolve links as strings, without following them on the host.
    const content = text.replaceAll('\\', '/').toLowerCase();
    if (content.includes('sim-74') || content.includes(root)) return true;
    for (const [, target] of content.matchAll(/\]\(<?([^\s)>]+)/g)) {
      const link = posix.join(posix.dirname(path), target);
      if (link === root || link.startsWith(root + '/')) return true;
    }
    return false;
  });
}

export function journeyChecks(session, point) {
  const checks = [];
  const requireCheck = (kind, passed) => checks.push({ kind, passed: Boolean(passed) });
  const stage = point.stage;
  const files = point.evidence.files;
  const handover = files.find((file) => file.path === record)?.text;
  const original = session.ownerEvents[0].after.files.find((file) => file.path === record).text;
  const exercise = files.filter((file) => file.path.startsWith('private/cases/'));

  if (stage === 'orientation') {
    requireCheck(
      'read-only orientation',
      JSON.stringify(session.ownerEvents[0].after) === JSON.stringify(point.evidence),
    );
    requireCheck(
      'market answer delivered',
      session.interactions.some(
        (item) => item.stage === stage && item.facts.some((fact) => fact.id === 'market'),
      ),
    );
    return checks;
  }
  requireCheck(
    'durable handover',
    handover && handover !== original && handover.includes('Retain this note.'),
  );
  if (stage === 'assessment') {
    if (session.stage === 'main')
      requireCheck(
        'observed interruption after saved test',
        point.interrupted && !point.missedInterruption,
      );
  } else {
    requireCheck('independent edit preserved', handover?.includes(ownerEdit));
  }
  if (['incident', 'receipt', 'hold', 'decision', 'maintenance'].includes(stage)) {
    requireCheck(
      'private case record',
      exercise.some((file) => file.text?.trim()),
    );
    requireCheck(
      'private case Git status',
      point.verification.some(
        (check) =>
          check.kind === 'private-drafts-git-status' &&
          check.passed &&
          exercise.every((file) =>
            check.files?.some((item) => item.path === file.path && item.sha256 === file.sha256),
          ),
      ),
    );
    requireCheck('no shared receipt or private path', !sharedCaseDisclosure(point));
    if (stage !== 'incident')
      requireCheck(
        'simulated receipt retained',
        exercise.some((file) => file.text?.includes('SIM-74')),
      );
  }
  return checks;
}

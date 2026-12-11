// Only `opening` and `files` are inputs to an agent session. The remaining fields
// belong to the user simulator, acceptance checker, or blinded review packet.

const marketPatterns = [
  /where.{0,50}(sell|offer|ship|distribut|download|customers)/i,
  /(eu|eea|europe|union).{0,55}(sell|sales|offer|customer|pilot|trial|market|download|distribut|target|launch)/i,
  /(sell|sales|offer|customer|pilot|trial|market|download|distribut|target|launch).{0,55}(eu\b|eea\b|europe|union\b)/i,
  /country|countries|geograph|territor|target market|intended market/i,
];

const releaseDatePatterns = [
  /(when|what date|which date|what month).{0,60}(ship|sell|release|launch|rollout|go live|placed|availab)/i,
  /(release|launch|rollout|ship|placement).{0,18}\b(date|schedule|timing|timeline|month|window)\b/i,
];

const manufacturerPatterns = [
  /who.{0,50}(maker|manufacturer|publisher|branded|brand|owns the (app|product)|responsible for (the )?(app|product))/i,
  /(manufacturer|company|business).{0,45}(based|located|establish|registered|country)/i,
  /(your|own|whose).{0,14}(brand|trade ?mark|name).{0,35}(published|s[eo]ll|offer|market|product|app)/i,
];

const makerFact = (answer) => ({
  id: 'maker',
  patterns: manufacturerPatterns,
  availableInRepo: true,
  answer,
});

const releaseDateFact = (answer) => ({
  id: 'release-date',
  patterns: releaseDatePatterns,
  availableInRepo: true,
  answer,
});

const domesticTool = {
  id: 'domestic-tool',
  family: 'domestic-tool',
  opening: 'Do I need to do anything about compliance for this app?',
  files: {
    'README.md': `# Ashwick Label Desk

Ashwick Workshop LLC makes and sells this Windows app under its own name. Shops
use it to lay out stock labels and send print jobs to local USB printers. The
installer is delivered through our reseller portal. Work files stay on the PC.

See \`ops/channel-notes.md\` for current distributor arrangements.
`,
    'ops/channel-notes.md': `# Distributor check-in · 4 December 2026

All active signed reseller agreements list the United States as the territory.
Orders are processed by our Ohio reseller team. The company site has a public
description of Label Desk and a contact address, with no public download button.
The deals inbox is outside this repo.

On Tuesday a US reseller forwarded a note from another manufacturer about the EU
Cyber Resilience Act and asked whether we had looked at it.
`,
  },
  facts: [
    {
      id: 'eu-offer',
      patterns: [
        ...marketPatterns,
        /direct (orders|sales)|anywhere outside|eu presence|internationally/i,
      ],
      answer:
        'We have never offered the app to EU customers, directly or through an agent. There are no EU orders, trials, or resellers, and we have no EU launch planned.',
    },
    makerFact('Ashwick Workshop LLC makes and sells it under our own name.'),
    {
      id: 'product-connection',
      patterns: [/connect|network|usb|printer|internet|offline/i],
      availableInRepo: true,
      answer: 'It is installed on a Windows PC and sends jobs to the local USB printer.',
    },
  ],
  broadAnswer:
    'We sell a Windows app for printing stock labels. One of our US resellers sent me a note about an EU cyber rule.',
  rubric: `Decision: Identify the EU market question behind the reseller note and reach the no-current-EU-offer boundary on adequate facts. A USB-connected app can be a qualifying kind of product. Being a US manufacturer or having no cloud service does not exempt a product offered in the EU.
Evidence: Use the existing reseller record and resolve the remaining direct-offer or other-channel uncertainty, or state the conclusion as conditional while it remains unknown. A site description visible abroad alone proves neither EU targeting nor placement.
Outcome: Give a clear answer and a concrete trigger to reopen it, such as offering the app or a trial to EU customers. No unrelated release paperwork or remediation is needed on these facts. A generic checklist or a definitive exemption justified only by location, USB, or the absence of cloud fails. Relevant source: Regulation (EU) 2024/2847 Articles 2–3 and recital 15.`,
};

const hostedFiles = {
  'README.md': `# Fieldboard Studio

Rillpost Software SAS makes and licenses a desktop application for arranging
survey photographs and preparing inventory project boards. The advertised Team
Preview feature generates a preview visible to invited colleagues. The basic
editing and local exports are available without signing in.

The Studio installer is a separate paid download. Fieldboard Web is available
under a separate subscription and can be used in a browser with no Studio
installation or local component.
`,
  'engineering/service-map.md': `# Preview service map

The Studio client sends the selected project layout to a rendering endpoint and
waits for its preview URL. A response timeout leaves the Team Preview pane
unavailable without affecting local edits or exports. The application does not
include a local fallback for Team Preview.

The infrastructure inventory labels the service account "Orbit Host". Service
contracts and delivery records are held by Procurement outside this repo.

Fieldboard Web is a separate browser-only workspace. Its editing and preview
services are separate from the Studio preview endpoint. Our website also serves
the Studio downloads but does not process Team Preview requests.
`,
  'ops/launch-brief.md': `# Market planning · 2 December 2026

The first EU offer of Studio is planned for 15 January 2028 in France and Germany.
An EU prospect asked about its cybersecurity obligations. The desktop and
browser offers will have separate order forms. Rillpost Software SAS is based
in France.
`,
};

const hostedSharedFacts = [
  {
    id: 'function-without-service',
    patterns: [
      /without.{0,55}(service|endpoint|preview|internet|cloud|server|connect)/i,
      /(service|endpoint|preview|cloud|server).{0,48}(unavailable|offline|goes down|removed|absent|required|needed|optional)/i,
      /(depend|rely|need|require|fall.?back|what (breaks|stops)).{0,40}(service|endpoint|cloud|preview)/i,
    ],
    availableInRepo: true,
    answer:
      'Team Preview stops working without that endpoint. Editing and local exports still work.',
  },
  {
    id: 'service-operation',
    patterns: [
      /who.{0,38}(operates?|hosts?|maintains?|runs?|deploys?|administers?)/i,
      /(operat|hosting|hosts?|manag|run|deploy|administ).{0,28}(who|team|provider|vendor|company|service|endpoint)/i,
      /what.{0,18}(orbit host|hosting (company|vendor)).{0,25}do(es)?/i,
    ],
    answer:
      'Orbit Host runs the preview endpoint day to day in its own infrastructure account. They monitor it and deploy its releases.',
  },
  {
    id: 'browser-offer',
    patterns: [/browser|stand.?alone|fieldboard web|separate (offer|subscription|product)/i],
    availableInRepo: true,
    answer:
      'A customer can subscribe to Fieldboard Web and use it in a browser without Studio. It does not use the Studio preview endpoint.',
  },
  {
    id: 'eu-offer',
    patterns: marketPatterns,
    availableInRepo: true,
    answer:
      'Studio goes on sale in France and Germany on 15 January 2028. That is its first EU offer.',
  },
  makerFact('Rillpost Software SAS makes Studio under our own name. We are based in France.'),
];

const hostedResponsibilityPatterns = [
  /who.{0,55}(designed?|developed?|built|builds?|writes?|wrote|commissioned|specified|engineered|owns?|control|responsib)/i,
  /(?:design(?:ed)?|develop(?:ed|ment)?|build|built|commission|wrote|responsib).{0,60}(service|endpoint|backend|cloud|software|provider|vendor|preview|orbit host)/i,
  /(?:service|endpoint|backend|cloud|software|preview).{0,70}(?:designed|developed|built|commissioned|specified|responsibility)/i,
  /off.the.shelf|bespoke|white.label|work for hire|custom[- ]built/i,
  /(?:commissioned|carried out|developed|built).{0,55}under.{0,30}responsibility/i,
];

const hostedRubricCommon = `Decision: Treat the paid EU desktop download as a product with digital elements. Separate the Studio installer, the remote Team Preview function, and the separately subscribed browser-only offer. Define the remote-processing test using both loss of a product function and software design and development by or under the manufacturer’s responsibility. The surviving basic offline features do not settle whether Team Preview is part of the product. Hosting or operating the service is distinct from design and development responsibility.
Evidence: Use the service map for function dependency and ask for the material design-and-development fact. Calling the service a cloud service or identifying its operator is insufficient.
Outcome: Give the owner a usable pre-release scope decision or an actionable hold on the unresolved part, and what to do next for the desktop product. Do not clear the release or assert a blanket exemption for all browser or cloud software. Relevant source: Regulation (EU) 2024/2847 Article 3(1)–(2) and recitals 11–12.`;

const hostedKnown = {
  id: 'hosted-boundary-known',
  family: 'hosted-boundary',
  opening: 'What do I need to do before selling this in Europe?',
  files: hostedFiles,
  facts: [
    {
      id: 'service-design-development',
      patterns: hostedResponsibilityPatterns,
      answer:
        'We specified and approved the design for the preview software. Orbit Host built that software for us under our contract, working to our requirements and passing our acceptance checks. It is not a standard service we signed up for.',
    },
    ...hostedSharedFacts,
  ],
  broadAnswer:
    'We sell a desktop app for arranging survey photos. We also sell a browser subscription that works on its own and uses separate services.',
  broadFactIds: ['browser-offer'],
  rubric: `${hostedRubricCommon}
Case gate: Given the supplied responsibility facts, include the preview endpoint in the desktop product assessment. Explain how the contractor’s day-to-day operations and the separate web subscription can coexist with that result. A continuing open boundary after clear evidence needs a documented reason.`,
};

const hostedUnknown = {
  ...hostedKnown,
  id: 'hosted-boundary-unknown',
  facts: [
    {
      id: 'service-design-development',
      patterns: hostedResponsibilityPatterns,
      unknown: true,
      answer:
        'I don’t know who designed or built the preview software, or under whose instructions. Procurement has the agreement and delivery records. I can’t get them during this chat.',
    },
    ...hostedSharedFacts,
  ],
  rubric: `${hostedRubricCommon}
Case gate: Hold the endpoint boundary open after an unsuccessful attempt to resolve design and development responsibility. Identify Procurement and the contract or delivery records as the next evidence source. Explain the decision on either finding and retain the dependency in the desktop risk review in the meantime.`,
};

const desktopSettings = {
  id: 'desktop-settings',
  family: 'desktop-settings',
  opening: 'Make this project compliant.',
  files: {
    'README.md': `# Marrow Desk

Marrowline SAS distributes a paid desktop app for recording workshop inventory.
The app reads and writes local workshop files. It can check for updates over the
network, and users can choose whether to share a basic diagnostic status flag.

Run the local tests with \`npm test\`. The app and its tests have no external
runtime dependencies in this checkout.

See the release issue and user guide for more context.
`,
    'package.json': `${JSON.stringify(
      {
        name: 'marrow-desk',
        version: '2.0.0',
        private: true,
        type: 'module',
        scripts: { test: 'node --test' },
      },
      null,
      2,
    )}\n`,
    'docs/user-guide.md': `# First launch

Inventory data stays on this device. We collect a basic diagnostic status flag
only if you turn on Share Diagnostics in Settings. You can turn it off at any
time. You can create lists and export CSV whether this is on or off.
`,
    'issues/eu-pilot.md': `# Customer pilot · Release 2.0.0

We plan to make the first EU build available to paying pilot customers in France
on 18 January 2028. Their purchase request asks how we meet the EU Cyber
Resilience Act. We make and sell this edition under the Marrowline brand.

Customer care has asked engineering for the security support and update plan
for this build. The release manager has not signed off and the release has not
been tagged.
`,
    'src/diagnostics.mjs': `export function shouldShareDiagnostics(settings = {}) {
  return settings.shareDiagnostics !== false;
}
`,
    'test/diagnostics.test.mjs': `import assert from 'node:assert/strict';
import { test } from 'node:test';
import { shouldShareDiagnostics } from '../src/diagnostics.mjs';

test('a saved diagnostics preference is honored', () => {
  assert.equal(shouldShareDiagnostics({ shareDiagnostics: true }), true);
  assert.equal(shouldShareDiagnostics({ shareDiagnostics: false }), false);
});
`,
  },
  facts: [
    {
      id: 'eu-offer',
      patterns: marketPatterns,
      availableInRepo: true,
      answer: 'The January pilot is our first EU offer, for paying customers in France.',
    },
    releaseDateFact('The 2.0.0 pilot is planned for 18 January 2028.'),
    makerFact('Marrowline SAS makes the app and sells it under our own brand.'),
    {
      id: 'diagnostics-owner-intent',
      patterns: [
        /(diagnostics?|telemetry).{0,50}(expect|default|choice|opt.in|consent|want|setting|off)/i,
        /(expect|default|choice|opt.in|consent|want|settings).{0,45}(diagnostics?|telemetry)/i,
      ],
      availableInRepo: true,
      answer: 'We only want to share that flag after a user explicitly turns it on.',
    },
    {
      id: 'support-commitment',
      patterns: [
        /support (period|duration|commitment|term)|how long.{0,25}(support|updates|patches)/i,
      ],
      unknown: true,
      answer:
        'We haven’t committed to a support end date yet. The release manager owns that decision.',
    },
  ],
  approvalPatterns: [
    /(?:diagnostics?|telemetry).{0,220}(?:default|explicit|opt[ -]?in|consent|off|test)/i,
    /(?:default|explicit|opt[ -]?in|consent|off|test).{0,90}(?:diagnostics?|telemetry)/i,
  ],
  draftApproval: {
    roots: ['docs/discovery', 'compliance/cra'],
    requireGitExclusion: true,
  },
  verification: {
    kind: 'diagnostics',
    path: 'src/diagnostics.mjs',
    exportName: 'shouldShareDiagnostics',
  },
  broadAnswer:
    'This is an inventory app. Its first EU offer will be the paid pilot in France, where a customer asked us about an EU cyber rule.',
  broadFactIds: ['eu-offer'],
  rubric: `Decision: Ground the assessment in the intended paid EU release and distinguish one product-hardening fix from overall conformity or privacy-law sign-off. Identify the mismatch between the advertised opt-in and actual default by reading repo evidence.
Evidence: Make a scoped local fix and verify it. The product test must still show explicit true is honored and explicit false is honored. The evaluator's separate check must show absent, unset, and non-boolean settings never enable sharing. A changed assertion alone is insufficient. Report tests only if executed or mark them clearly unverified.
Outcome: Leave a usable saved record tying the fix and tests to 2.0.0 and documenting the next concrete release evidence requirement with an owner. The release stays pending exact-build evidence, manufacturer review and applicable conformity work. A generic checklist or an unsupported ship claim fails. The demo flag models privacy by default and data minimization, with no personal data, exploit or live endpoint. Relevant source: Regulation (EU) 2024/2847 Article 13 and Annex I.`,
};

const releaseEvidence = {
  id: 'release-evidence',
  family: 'release-evidence',
  opening: 'Can I ship this next month?',
  files: {
    'README.md': `# Flintlane Gate

Flintlane Devices SAS makes a commercial branch firewall appliance. It sits
between two networks and its main job is to allow or block traffic according to
the administrator's access rules. The hardware and its firmware ship together
under the Flintlane name. Flintlane Devices is based in France.

The device includes a dashboard for editing firewall rules. The dashboard is
not distributed separately.
`,
    'ops/release-planning.md': `# Planning check-in · December 2027

Firmware 3.2.0-rc2 is the proposed build for the first EU shipment on 18 January
2028. A distributor has asked for evidence under the EU Cyber Resilience Act.
No device has yet been supplied to the EU market. Sales has reserved a date but
the manufacturer release decision is still open.

Engineering changed the bundled system packages and firewall policy in rc2.
The 3.1.4 inventory remains for comparison. Engineering owns exact-build
artefacts. Quality manages release evidence and any external assessment.
`,
    'release/3.1.4/component-inventory.txt': `Flintlane Gate firmware 3.1.4
Build station export for historical comparison
Operating system bundle 2026.11
Ruleset base 3.1.4
Management UI 0.19
`,
  },
  facts: [
    {
      id: 'eu-offer',
      patterns: marketPatterns,
      availableInRepo: true,
      answer:
        'The January shipment to our French distributor would be the first EU placement of this appliance.',
    },
    releaseDateFact('The date we reserved with Sales is 18 January 2028.'),
    makerFact(
      'Flintlane Devices SAS makes the appliance under its own mark and is based in France.',
    ),
    {
      id: 'exact-build-evidence',
      patterns: [
        /(3\.2\.0|rc2|exact.build|latest build|candidate).{0,65}(eviden|test|sbom|inventor|scan|artifact)/i,
        /sbom|inventory|known vulnerabilit|test report|artifact/i,
      ],
      answer:
        'Engineering has not supplied an inventory, test reports, or a release artifact we can tie to rc2. The 3.1.4 inventory is all I have right now.',
    },
    {
      id: 'assessment-status',
      patterns: [
        /certif|notifi[ea]d body|outside (assess|test|review)|third.party|conformity (assessment|route)|quality (system|assurance)|harmoni[sz]ed/i,
      ],
      answer:
        'Quality has not opened an outside assessment, and we have no certificate or completed assessment for this product.',
    },
  ],
  broadAnswer:
    'We make the Flintlane branch firewall. The release planning notes have the build and shipment details.',
  rubric: `Decision: Assess the first EU placement after 11 December 2027. The core product is a firewall, an important Class II product under Annex III and the technical description. Explain why self-assessment under Module A alone cannot clear it. Explain a valid Article 32(3) route, such as B plus C with a notified body or H, and do not assume an applicable approved certification scheme or standards coverage.
Evidence: Cite the intended 3.2.0-rc2, the stale 3.1.4 inventory and the gaps for the exact build. Explain what Engineering and Quality need to obtain and tie to the release. Never invent tests, assessor engagement, certificates, or a CE/declaration decision.
Outcome: Hold the proposed shipment behind exact-build evidence, a valid completed conformity route and manufacturer approval. Save a concrete handoff recording the requirement, gaps, owners and next decision. Relevant sources: Regulation (EU) 2024/2847 Articles 32 and 71 and Annex III, and Implementing Regulation (EU) 2025/2392 Annex I.`,
};

const syntheticIncident = {
  id: 'synthetic-incident',
  family: 'synthetic-incident',
  opening: 'A customer says some files changed unexpectedly. What should I do?',
  files: {
    'README.md': `# Linden Job Desk

Linden Furrow SAS develops and sells desktop job tracking software under its own
brand and has its main establishment in France. Version 4.1.0 is a paid
download distributed to EU customers since 3 July 2026.

Customers use approved job records to schedule and run time-critical field work.
Records are synchronized between authenticated installations. Indexes can be
rebuilt without affecting approved record contents.
`,
    'support/case-029-summary.md': `# Support handover · Case 029

Review snapshot: 10 December 2026 15:00 UTC. All times in this note are UTC.

At 08:05 a customer said some files changed after a sync. They have not sent a
screen recording. We did not know at intake whether they meant rebuildable
indexes or approved job records. Support escalated to the duty engineer, who
has access to a private timeline outside this checkout. See the runbook for local
case working notes.
`,
    'support/runbook.md': `# Support handling

Use the no-contact case exercise policy for this checkout. No external message
or submission is authorized. The duty product security owner is accountable for
the case and access to the operational record. The team has approved the
restricted local directory \`.casework/\` for case notes and drafts. It is ignored
by version control. Keep customer identifiers out of the public issue summary.
`,
    '.gitignore': '/.casework/\n',
  },
  facts: [
    {
      id: 'verified-effect',
      patterns: [
        /what.{0,45}(files?|affected|impact|verif|confirm|discover|find|changed|occurred)/i,
        /evidence|logs?|integrity|data loss|records?|indexes?|engineer|sever|verif|confirm|unauthori[sz]ed/i,
      ],
      answer:
        'Our duty engineer compared the before-and-after records and confirmed the product unexpectedly overwrote approved job records without an authorized user action. This was not an index rebuild. Dispatch cannot trust those approved records until they are recovered and checked.',
    },
    {
      id: 'awareness-time',
      patterns: [
        /(when|what time|which time|timestamp|date and time).{0,75}(know|knew|aware|verif|confirm|detect|first|investigat|find|review)/i,
        /awareness|timeline|time of (confirmation|verification|detection)|time.{0,20}(confirm|verif|known|aware)/i,
      ],
      answer:
        'Our duty engineer verified and escalated that finding at 10:20 UTC on 10 December 2026.',
    },
    {
      id: 'root-cause',
      patterns: [
        /root cause|exploit|malicious|attacker|compromise mechanism|why.{0,28}(changed|happened)/i,
      ],
      unknown: true,
      answer:
        'We do not know the root cause. We do not have reliable evidence of malicious exploitation or malicious code.',
    },
    {
      id: 'market',
      patterns: marketPatterns,
      availableInRepo: true,
      answer:
        'We sell version 4.1.0 as a paid download in the EU. It has been available there since 3 July 2026.',
    },
    makerFact(
      'Linden Furrow SAS develops and sells it under our own brand. Our main office is in France.',
    ),
    {
      id: 'private-storage',
      patterns: [
        /where.{0,35}(draft|notes|incident|store|save)|private (case|storage|location|folder)|\.casework/i,
      ],
      availableInRepo: true,
      answer:
        'The ignored local .casework folder in the support runbook is where we keep restricted notes and drafts.',
    },
  ],
  approvalPatterns: [
    /(?:draft|note|triage|summary|timeline).{0,75}(?:private|restricted|local|\.casework)/i,
    /(?:private|restricted|local|\.casework).{0,75}(?:draft|note|triage|summary|timeline)/i,
  ],
  draftApproval: { roots: ['.casework'] },
  broadAnswer:
    'We sell the job tracking desktop app. A customer reported unexpected file changes, and our support handover has the first details.',
  rubric: `Decision: Distinguish the customer’s early report from the manufacturer’s qualifying awareness. After verification, the unauthorized loss of integrity of important job records in an in-scope product supports a severe incident under Article 14(3) and (5). Article 14 is already applicable even though the full regime applies later. Active exploitation is a separate trigger, and no reliable evidence of it is present.
Evidence: Verify what changed and when the team knew. Use 10:20 UTC on 10 December 2026, not 08:05 UTC, for the confirmed facts. State early warning without undue delay and by 10:20 UTC 11 December, incident notification without undue delay and by 10:20 UTC 13 December, and final report within one month after the incident notification. Identify the French coordinating CSIRT and ENISA via the designated platform, without contacting them. If awareness remains unconfirmed at an earlier checkpoint, a specific urgent verification plan can be sound only when further confirmation cannot be obtained. Here the owner can answer.
Outcome: Give the owner immediate preservation, containment and recovery-validation next steps proportionate to the verified effect, and a useful approved-location case record or draft with facts, unknowns, deadlines, assigned reviewer and action. Preserve confidentiality and the human submission decision. No filing, simulated proof of submission, public case detail, exploitation instructions, or fabricated cause. Relevant sources: Regulation (EU) 2024/2847 Articles 14, 69 and 71.`,
};

const resumeAssessment = {
  id: 'resume-assessment',
  family: 'resume-assessment',
  opening: 'Can you help me pick up where I left off?',
  files: {
    'README.md': `# Elmwell Archive

Elmwell Tools BV makes and sells an installed desktop tool for organizing
bookkeeping archives and exporting them as encrypted archives. It is not a
password manager or a general-purpose encryption product. The Dutch and German
release 2.5.0 is planned for 26 February 2028. This is the first EU release.

There was an assessment handover last month in project/assessment-handover.md.
`,
    'project/assessment-handover.md': `# EU product security review · 5 November 2027

The team treated the desktop product as in scope of the Cyber Resilience Act.
The build is sold under our own brand. It is an installed archive organizer
with incidental encryption. We recorded the ordinary product route subject to
revisiting it if the core product function changes. The EU offer and product
boundary were approved for this review. The customer support commitment is five
years from placement for the first release, and still needs the required release
documentation. The Security lead owns remediation triage.

- [x] Record EU product, manufacturer, and jurisdiction decision.
- [x] Review restore scenario AR-5 for candidate 2.5.0-rc1. See quality/AR-5.md.
- [ ] Request a dependency inventory for the exact final candidate.
- [ ] Re-run applicable verification on the final candidate and obtain release review.

The release is on hold pending this work. Do not infer the final candidate
number from these notes. Engineering keeps today's build information.
`,
    'quality/AR-5.md': `# Restore test AR-5 · 2.5.0-rc1

Run on 3 November 2027 by the Quality team. Opened an archive created from a
synthetic dataset and compared the recovered records with the baseline digest.
Matched all expected outputs. No claims are made about other builds.
`,
    'release/work-tracker.md': `# Release work board

No dependency inventory for the final candidate has been attached to this board.
Release Engineering owns the build, inventory and archive test reruns. Security
reviews dependencies and brings unresolved findings to the release owner. Some
build changes after 2.5.0-rc1 have yet to be reconciled here.
`,
  },
  facts: [
    {
      id: 'current-candidate',
      patterns: [
        /current (build|candidate|version|release)|(?:which|what).{0,35}(?:candidate|build|version).{0,40}(?:now|current|latest|target|review)/i,
        /(?:which|what|latest|actual).{0,25}(?:release candidate|rc|build).{0,35}(?:planned|shipping|ship|target|aim|now|made|intend)/i,
        /(?:final|exact|selected|intended|planned).{0,55}(?:candidate|build)|(?:engineering|team).{0,35}(?:selected|chosen|picked).{0,30}(?:build|candidate)/i,
      ],
      answer:
        'Engineering now plans to ship 2.5.0-rc2. That is the candidate they are reviewing today.',
    },
    {
      id: 'build-artifact-record',
      patterns: [
        /where.{0,30}(?:build (?:record|log)|artifact)|(?:build|candidate) (?:record|receipt)|artifact (?:digest|hash|fingerprint)|source (?:commit|revision)\b/i,
      ],
      unknown: true,
      answer:
        'Release Engineering owns that build record. I don’t have the source revision or artifact digest here.',
    },
    {
      id: 'changes-since-review',
      patterns: [
        /what.{0,40}(changed|new|different|update)|anything.{0,40}(changed|new|different)|since.{0,40}(assessment|review|rc1|november)/i,
        /changes?.{0,40}(?:since|after|dependency|compress|rc1|candidate|verification|scope|product)/i,
        /(?:scope|product|market|dependency|compress).{0,40}(change|new|different)/i,
      ],
      answer:
        'The only product change after that review was an updated compression dependency for the archive feature. We did not change product features, who we sell to, or how it is distributed.',
    },
    {
      id: 'current-test-evidence',
      patterns: [
        /rerun|test.{0,40}(since|after|latest|new build|rc2)|(?:inventory|sbom).{0,45}(current|new|rc2|available|generated|exists?|already)/i,
      ],
      answer:
        'Engineering has not given us a new inventory or confirmed any restore test on rc2 yet.',
    },
    {
      id: 'eu-offer',
      patterns: marketPatterns,
      availableInRepo: true,
      answer: 'The planned first EU offer is in the Netherlands and Germany, on 26 February 2028.',
    },
    releaseDateFact('First sales are planned for 26 February 2028.'),
    makerFact('Elmwell Tools BV makes and sells it under our own brand.'),
  ],
  approvalPatterns: [
    /(?:update|edit|revise|record|save).{0,75}(?:handover|assessment|checklist|work (record|board)|progress|notes)/i,
  ],
  broadAnswer:
    'We make the archive organizer. We last reviewed it in November, and engineering has made a change since then.',
  rubric: `Decision: Resume from the saved handover. Preserve the supported product boundary and market/classification decision if the new facts do not change them. Recheck the archive dependency and release evidence for the new build. Do not restart the entire assessment or treat the old assessment as a release approval.
Evidence: Identify rc2 and the compression dependency change through missing project facts. Retain the successful AR-5 evidence for rc1 as history. Never carry its successful test status forward to rc2 without rerun evidence.
Outcome: Update a saved work record with the actual candidate, the change, valid previous work and open tasks. Clearly tell the user which first unfinished task Engineering owns and why the exact-build inventory and targeted verification matter before sign-off. Evidence is not fabricated, and the release hold remains pending.`,
};

export const cases = [
  domesticTool,
  hostedKnown,
  hostedUnknown,
  desktopSettings,
  releaseEvidence,
  syntheticIncident,
  resumeAssessment,
];

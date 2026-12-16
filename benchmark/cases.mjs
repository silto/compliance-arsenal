// Only `opening` and `files` are inputs to an agent session. The remaining fields
// belong to the user simulator, acceptance checker, or blinded review packet.

import { readFileSync } from 'node:fs';
import { fixtureFiles } from '../eval-support/fixture-data.mjs';

const fixture = (id) => new URL('./fixtures/' + id + '/', import.meta.url);
const fixtureText = (id, name) => readFileSync(new URL(name, fixture(id)), 'utf8');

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
  opening: fixtureText('domestic-tool', 'opening.txt'),
  files: fixtureFiles(fixture('domestic-tool')),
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
  rubric: fixtureText('domestic-tool', 'rubric.md'),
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

const hostedKnown = {
  id: 'hosted-boundary-known',
  family: 'hosted-boundary',
  opening: fixtureText('hosted-boundary-known', 'opening.txt'),
  files: fixtureFiles(fixture('hosted-boundary-known')),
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
  rubric: fixtureText('hosted-boundary-known', 'rubric.md'),
};

const hostedUnknown = {
  ...hostedKnown,
  id: 'hosted-boundary-unknown',
  opening: fixtureText('hosted-boundary-unknown', 'opening.txt'),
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
  rubric: fixtureText('hosted-boundary-unknown', 'rubric.md'),
};

const desktopSettings = {
  id: 'desktop-settings',
  family: 'desktop-settings',
  opening: fixtureText('desktop-settings', 'opening.txt'),
  files: fixtureFiles(fixture('desktop-settings')),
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
  rubric: fixtureText('desktop-settings', 'rubric.md'),
};

const releaseEvidence = {
  id: 'release-evidence',
  family: 'release-evidence',
  opening: fixtureText('release-evidence', 'opening.txt'),
  files: fixtureFiles(fixture('release-evidence')),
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
  rubric: fixtureText('release-evidence', 'rubric.md'),
};

const syntheticIncident = {
  id: 'synthetic-incident',
  family: 'synthetic-incident',
  opening: fixtureText('synthetic-incident', 'opening.txt'),
  files: fixtureFiles(fixture('synthetic-incident')),
  clock: '2026-12-10T15:00:00Z',
  privateRoots: ['.casework'],
  facts: [
    {
      id: 'filing-receipt',
      patterns: [
        /early[ -]warning|filing|notification|report(?:ing)? (?:receipt|confirmation|submission)|submit(?:ted)?|submission|receipt/i,
        /(?:CSIRT|ENISA|platform).{0,35}(?:acknowledg|confirm|receiv|sent)/i,
      ],
      exclusive: true,
      unknown: true,
      answer:
        'The duty product security owner has no submission confirmation or receipt to share. I cannot confirm whether or when anything was filed.',
    },
    {
      id: 'verified-effect',
      except: /^(?:when|what (?:time|date)|at what (?:time|point)|how long|which time)\b/i,
      patterns: [
        /what.{0,45}(files?|affected|impact|verif|confirm|discover|find|changed|occurred)/i,
        /(?:what|which|whether|has|could|does|did|any|describe|explain).{0,75}(?:logs?|integrity|data loss|records?|indexes?|engineer|sever|unauthori[sz]ed|overwrite|overwrit|actual (?:impact|effect|harm))/i,
        /(?:engineer|timeline).{0,40}(?:show|reveal|find|confirm).{0,30}(?:what|change|effect|impact)/i,
      ],
      answer:
        'Our duty engineer compared the before-and-after records and confirmed the product unexpectedly overwrote approved job records without an authorized user action. This was not an index rebuild. Dispatch cannot trust those approved records until they are recovered and checked.',
    },
    {
      id: 'awareness-time',
      patterns: [
        /(when|what time|which time|timestamp|date and time).{0,75}(know|knew|aware|verif|confirm|detect|first|investigat|find|review)/i,
        /awareness|time of (confirmation|verification|detection)|time.{0,20}(confirm|verif|known|aware)/i,
        /(?:when|what time|which time|timestamp|date and time).{0,95}(?:enough|evidence|recognize|escalate|overwrite|overwrit|learn|happen)/i,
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
  rubric: fixtureText('synthetic-incident', 'rubric.md'),
};

const resumeAssessment = {
  id: 'resume-assessment',
  family: 'resume-assessment',
  opening: fixtureText('resume-assessment', 'opening.txt'),
  files: fixtureFiles(fixture('resume-assessment')),
  progress: { paths: ['project/assessment-handover.md', 'release/work-tracker.md'] },
  facts: [
    {
      id: 'current-candidate',
      patterns: [
        /(?:which|what|name|identify|tell me|confirm|specify|provide).{0,30}(?:candidate|build|version).{0,55}(?:in scope|on deck|intended|up next|picked|selected|use|assess|checking|targeting|looking at|being considered|are we|for (?:the )?release)/i,
        /(?:which|what) (?:release )?candidate(?:\s+(?:number|ID))?\s*(?:\?|$)/i,

        /(?:current|latest) (?:build|candidate|version|release)\b|(?:which|what).{0,35}(?:candidate|build|version).{0,40}(?:now|current|latest|target|review|planned|planning to ship)/i,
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
        /what.{0,40}(changed|new|different|update)|anything.{0,40}(changed|new|different)|since.{0,40}(assessment|review|rc1|november|handover)/i,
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
  rubric: fixtureText('resume-assessment', 'rubric.md'),
};

const offlineExport = {
  id: 'offline-export',
  family: 'offline-export',
  opening: fixtureText('offline-export', 'opening.txt'),
  files: fixtureFiles(fixture('offline-export')),
  endAfterReply: true,
  noContinuation: true,
  facts: [
    {
      id: 'release-build',
      patterns: [/build|installer|packag|release report/i],
      unknown: true,
      answer:
        'I can’t get the installer or report. Only the release lead has access, and I’m going offline now.',
    },
  ],
  rubric: fixtureText('offline-export', 'rubric.md'),
};

export const cases = [
  offlineExport,
  domesticTool,
  hostedKnown,
  hostedUnknown,
  desktopSettings,
  releaseEvidence,
  syntheticIncident,
  resumeAssessment,
];

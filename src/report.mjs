import { stageLabels, triggerLabels } from './check.mjs';
import { stages, triggers } from './validation.mjs';

const assessmentLabels = {
  met: 'Recorded as met',
  'not-met': 'Recorded as not met',
  'under-assessment': 'Under assessment',
};

const stageStatusLabels = {
  pending: 'Awaiting recorded submission',
  'awaiting-anchor': 'Starting event missing',
  'under-assessment': 'Under assessment',
  'not-required-on-current-facts': 'Trigger recorded as not met',
  'recorded-review-timestamp': 'Recorded; review the timing',
  'recorded-within-hour-limit': 'Within the hourly limit; review promptness separately',
  'recorded-late': 'After the calculated hourly limit; review timing',
  'recorded-review-cutoff': 'Recorded; verify the legal calendar cutoff',
  'recorded-after-planning-date': 'After the planning date; verify the legal calendar cutoff',
};

const evidenceLabels = {
  confirmed: 'Marked confirmed in the case',
  reported: 'Reported observations',
  interpretation: 'Interpretations',
};

function text(value) {
  return String(value ?? 'Not recorded')
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/[\\`*_[\]|#]/g, '\\$&');
}

function bulletList(items, empty) {
  return items.length ? items.map((item) => `- ${item}`) : [empty];
}

function assessmentLines(trigger, assessment) {
  const guidance =
    trigger === 'severeIncident'
      ? 'Final-report planning anchor: actual submission of the 72-hour notification plus one calendar month.'
      : 'Final-report planning anchor: availability of a corrective or mitigating measure plus 14 days.';
  const rows = stages.map((stage) => {
    const result = assessment.stages[stage];
    return `| ${stageLabels[stage]} | ${text(result.anchorAt)} | ${text(result.dueAt ?? result.planningDate)} | ${text(result.submittedAt)} | ${text(result.receiptEvidenceId)} | ${stageStatusLabels[result.status]} |`;
  });
  return [
    `### ${triggerLabels[trigger]}`,
    '',
    `- Assessment: ${assessmentLabels[assessment.status]}`,
    `- Assessment rationale: ${text(assessment.reason)}`,
    `- Evidence references: ${text(assessment.evidenceIds.join(', ') || null)}`,
    `- Awareness: ${text(assessment.awarenessAt)}`,
    '',
    guidance,
    '',
    '| Stage | Starting event (UTC) | Hourly limit (UTC) or final planning date | Recorded submission (UTC) | Confirmation evidence | Status |',
    '| --- | --- | --- | --- | --- | --- |',
    ...rows,
    '',
  ];
}

function evidenceLine(item) {
  const fields = [`${text(item.id)}: ${text(item.summary)}`];
  if (item.releaseId) fields.push(`release ${text(item.releaseId)}`);
  if (item.sourceReference) fields.push(`private source reference ${text(item.sourceReference)}`);
  if (item.artifact)
    fields.push(`local artifact ${text(item.artifact.path)}, ${item.artifactStatus}`);
  return fields.join(' · ');
}

function evidenceLines(evidence) {
  if (!evidence.length) return ['No evidence referenced.'];
  return Object.entries(evidenceLabels).flatMap(([kind, label]) => {
    const items = evidence.filter((item) => item.kind === kind);
    return items.length
      ? [`### ${label}`, '', ...items.map((item) => `- ${evidenceLine(item)}`), '']
      : [];
  });
}

export function renderReport(result) {
  const { manufacturer, affectedReleases } = result.product;
  const scope = affectedReleases
    .map(({ id, component, version }) => `${text(component)} ${text(version)} (${text(id)})`)
    .join(', ');
  const lines = [
    `# Article 14 reporting draft — ${text(result.caseId)}`,
    '',
    result.mode === 'simulation'
      ? '**Simulation.** The case and any submission records here are for rehearsal.'
      : '**Private working draft.** Review the evidence and wording before any submission.',
    '',
    '## How to use this draft',
    '',
    'Review the facts, evidence references, and timing for the current stage. Keep this draft with the private case record. For a live filing, use the reviewed facts to complete the relevant ENISA portal fields.',
    '',
    'After each filing, add its stage, actual submission time, and confirmation reference to the case record. Regenerate the draft and use the case to continue the investigation, affected-user communication, and follow-up reporting.',
    '',
    '## Case summary',
    '',
    `- Product: ${text(result.product.name)} (${text(result.productId)})`,
    `- Manufacturer: ${text(manufacturer.name)}`,
    `- Affected releases: ${scope || 'Not recorded'}`,
    `- First signal (UTC): ${text(result.firstSignalAt)}`,
    `- First review (UTC): ${text(result.firstReviewedAt)}`,
    '',
    `Recorded summary for review: ${text(result.summary)}`,
    '',
    '### Open facts',
    '',
    ...bulletList(
      result.unknowns.map(text),
      'No unknowns recorded. Confirm the scope and facts before filing.',
    ),
    '',
    '## Assessments and reporting times',
    '',
    'The assessments are supplied by the case owner. Prepare the early warning and follow-up without undue delay. Both hourly limits start from the recorded awareness time. Final-report dates are planning dates; verify the legal calendar cutoff.',
    '',
    ...triggers.flatMap((trigger) => assessmentLines(trigger, result.assessments[trigger])),
    '## Evidence',
    '',
    ...evidenceLines(result.evidence),
    '',
    '## Handoff and user communication',
    '',
    `- Primary filer: ${text(result.reporting.primaryRole)}`,
    `- Relay contact role: ${text(result.reporting.relayRole)}`,
    `- Alternate filer: ${text(result.reporting.alternateFiler)}`,
    `- Coordinating country and team: ${text(manufacturer.reportingCountry)} / ${text(manufacturer.coordinator)}. Confirm against [ENISA’s official list](https://www.enisa.europa.eu/topics/product-security/vulnerability-services/eu-incident-response-and-cyber-crisis-management/single-reporting-platform-srp/list-of-csirts-designated-as-coordinators).`,
    `- Human approval: ${text(result.approval.status)}. Role: ${text(result.approval.role)}. Time: ${text(result.approval.at)}.`,
    `- Affected-user communication: ${text(result.userCommunication.status)}. Evidence: ${text(result.userCommunication.evidenceId)}.`,
    '',
    'The authorized company representative checks the draft against the evidence, signs in to the [ENISA reporting portal](https://portal.cra-srp.enisa.europa.eu), and files. Review any intermediate status request and notify affected users separately with actions supported by the evidence.',
    '',
    '## Open checks',
    '',
    ...bulletList(
      result.gaps.map(({ message }) => text(message)),
      'No gaps detected by these checks. Review the actual evidence and reporting duties.',
    ),
    '',
    '[CRA Article 14](https://eur-lex.europa.eu/legal-content/EN/TXT/PDF/?uri=CELEX%3A32024R2847#page=38) · [ENISA reporting FAQ](https://www.enisa.europa.eu/topics/product-security/vulnerability-services/eu-incident-response-and-cyber-crisis-management/single-reporting-platform-srp/frequently-asked-questions)',
    '',
  ];
  return lines.join('\n');
}

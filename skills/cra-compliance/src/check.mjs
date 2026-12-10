import { stages, triggers, verifyArtifact } from './validation.mjs';

export const triggerLabels = {
  severeIncident: 'Severe incident',
  activelyExploitedVulnerability: 'Actively exploited vulnerability',
};

export const stageLabels = {
  earlyWarning: 'Early warning',
  followUp: '72-hour notification',
  finalReport: 'Final report',
};

const hour = 60 * 60 * 1000;

function iso(value) {
  return value == null ? null : new Date(value).toISOString();
}

function dateOnly(value) {
  return iso(value).split('T')[0];
}

function addCalendarMonth(timestamp) {
  const date = new Date(timestamp);
  const originalDay = date.getUTCDate();
  date.setUTCDate(1);
  date.setUTCMonth(date.getUTCMonth() + 1);
  const endOfMonth = new Date(date);
  endOfMonth.setUTCMonth(endOfMonth.getUTCMonth() + 1, 0);
  date.setUTCDate(Math.min(originalDay, endOfMonth.getUTCDate()));
  return dateOnly(date);
}

function stageStatus(assessment, result) {
  if (!result.submittedAt) {
    if (assessment.status === 'under-assessment') return 'under-assessment';
    if (assessment.status === 'not-met') return 'not-required-on-current-facts';
    return result.anchorAt ? 'pending' : 'awaiting-anchor';
  }
  if (!result.anchorAt || Date.parse(result.submittedAt) < Date.parse(result.anchorAt)) {
    return 'recorded-review-timestamp';
  }
  if (result.dueAt) {
    return Date.parse(result.submittedAt) <= Date.parse(result.dueAt)
      ? 'recorded-within-hour-limit'
      : 'recorded-late';
  }
  return Date.parse(dateOnly(result.submittedAt)) > Date.parse(result.planningDate)
    ? 'recorded-after-planning-date'
    : 'recorded-review-cutoff';
}

function makeStage(stage, assessment, anchorAt, submission, planningDate) {
  const anchor = assessment.status === 'met' ? anchorAt : null;
  const exactHours = stage === 'earlyWarning' ? 24 : 72;
  const dueAt =
    stage === 'finalReport' || !anchor ? null : iso(Date.parse(anchor) + exactHours * hour);
  const result = {
    dueAt,
    planningDate: anchor ? planningDate : null,
    anchorAt: iso(anchor),
    submittedAt: iso(submission?.submittedAt),
    receiptEvidenceId: submission?.receiptEvidenceId ?? null,
  };
  return { ...result, status: stageStatus(assessment, result) };
}

function evaluateAssessment(trigger, assessment, actions, evidenceById, firstSignalAt, addGap) {
  const label = triggerLabels[trigger];
  const awarenessAt = iso(assessment.awarenessAt);
  const applies = assessment.status === 'met';
  const severe = trigger === 'severeIncident';
  const finalAnchor = severe ? actions.followUp?.submittedAt : actions.mitigationAvailableAt;
  const planningDate = finalAnchor
    ? severe
      ? addCalendarMonth(finalAnchor)
      : dateOnly(Date.parse(finalAnchor) + 14 * 24 * hour)
    : null;
  const results = {
    earlyWarning: makeStage('earlyWarning', assessment, awarenessAt, actions.earlyWarning, null),
    followUp: makeStage('followUp', assessment, awarenessAt, actions.followUp, null),
    finalReport: makeStage(
      'finalReport',
      assessment,
      finalAnchor,
      actions.finalReport,
      planningDate,
    ),
  };

  if (assessment.status === 'under-assessment') {
    addGap(
      'assessment-pending',
      `${label}: identify what information is missing and assign a prompt review.`,
    );
  }
  if (assessment.status !== 'under-assessment' && !assessment.evidenceIds.length) {
    addGap(
      'missing-assessment-evidence',
      `${label}: add evidence references for the recorded assessment.`,
    );
  }
  if (
    applies &&
    assessment.evidenceIds.length &&
    !assessment.evidenceIds.some((id) => evidenceById.get(id).kind === 'confirmed')
  ) {
    addGap(
      'confirmed-evidence-review',
      `${label}: evidence references contain no item marked confirmed. Review the basis for this assessment.`,
    );
  }
  if (applies && !awarenessAt) {
    addGap(
      'missing-awareness',
      `${label}: record when the manufacturer had sufficient evidence to recognize the event.`,
    );
  }
  if (applies && !finalAnchor) {
    const needed = severe
      ? 'actual follow-up submission time'
      : 'time a corrective or mitigating measure became available';
    addGap('missing-final-anchor', `${label}: record the ${needed} when known.`);
  }
  if (awarenessAt && Date.parse(awarenessAt) < Date.parse(firstSignalAt)) {
    addGap(
      'awareness-before-signal',
      `${label}: awareness precedes the recorded first signal. Confirm the timeline and any earlier source.`,
    );
  }

  for (const stage of stages) {
    const result = results[stage];
    const subject = `${label}, ${stageLabels[stage]}`;
    if (applies && result.status === 'pending') {
      addGap('submission-pending', `${subject}: submission has not been recorded.`);
    }
    if (result.submittedAt && !result.receiptEvidenceId) {
      addGap('missing-submission-receipt', `${subject}: link evidence of submission.`);
    }
    if (result.status === 'recorded-review-timestamp') {
      addGap(
        'submission-timeline-review',
        `${subject}: review the recorded submission and starting event.`,
      );
    }
    if (result.status === 'recorded-late') {
      addGap(
        'submission-after-hourly-limit',
        `${subject}: recorded submission is after the limit calculated from awareness. Confirm the timestamps and record the reason.`,
      );
    }
    if (result.status === 'recorded-after-planning-date') {
      addGap(
        'final-after-planning-date',
        `${subject}: recorded submission is after the planning date. Confirm the applicable legal cutoff.`,
      );
    }
  }

  return {
    status: assessment.status,
    reason: assessment.reason,
    evidenceIds: assessment.evidenceIds,
    awarenessAt,
    stages: results,
  };
}

export function checkCase({ profile, incident, evidenceById, affectedReleases, caseDirectory }) {
  const gaps = [];
  const addGap = (code, message) => gaps.push({ code, message });
  const evidence = incident.evidence.map((item) => {
    const artifactStatus = verifyArtifact(caseDirectory, item.artifact);
    if (artifactStatus && artifactStatus !== 'verified') {
      addGap(
        `artifact-${artifactStatus}`,
        `Evidence ${item.id}: local artifact status is ${artifactStatus}.`,
      );
    }
    return { ...item, artifactStatus };
  });

  const firstSignalAt = iso(incident.firstSignalAt);
  const firstReviewedAt = iso(incident.firstReviewedAt);
  if (!firstReviewedAt) {
    addGap(
      'first-review-time-missing',
      'Record when someone first reviewed the signal separately from arrival and awareness.',
    );
  }
  const assessments = Object.fromEntries(
    triggers.map((trigger) => [
      trigger,
      evaluateAssessment(
        trigger,
        incident.assessments[trigger],
        incident.actions?.[trigger] ?? {},
        evidenceById,
        firstSignalAt,
        addGap,
      ),
    ]),
  );
  const hasRecordedTrigger = triggers.some((trigger) => assessments[trigger].status === 'met');
  const approval = incident.approval ?? { status: 'pending' };
  const recordedCommunication = incident.userCommunication ?? { status: 'pending' };
  if (hasRecordedTrigger && !affectedReleases.length) {
    addGap(
      'affected-releases-missing',
      'Identify the affected releases or record why the release scope is uncertain.',
    );
  }
  if (approval.status !== 'approved')
    addGap('approval-pending', 'Record the human reporting decision and approval.');
  if (approval.status === 'approved' && (!approval.role || !approval.at)) {
    addGap('approval-details-missing', 'Record the approving role and time.');
  }
  if (!profile.reporting.alternateFiler)
    addGap('alternate-filer-missing', 'No alternate filer is recorded.');
  if (hasRecordedTrigger && recordedCommunication.status !== 'sent') {
    addGap(
      'user-communication-review',
      'Review and record communication to affected users separately from the authority filing.',
    );
  }
  if (recordedCommunication.status === 'sent' && !recordedCommunication.evidenceId) {
    addGap(
      'user-communication-evidence-missing',
      'Link evidence that affected users were informed.',
    );
  }

  return {
    caseId: incident.id,
    mode: incident.mode,
    productId: incident.productId,
    product: {
      name: profile.product.name,
      manufacturer: profile.product.manufacturer,
      affectedReleases,
    },
    reporting: profile.reporting,
    firstSignalAt,
    firstReviewedAt,
    summary: incident.summary,
    unknowns: incident.unknowns ?? [],
    assessments,
    evidence,
    approval,
    userCommunication: recordedCommunication,
    gaps,
  };
}

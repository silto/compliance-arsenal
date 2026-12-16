// Decisions are reviewed in the order shown to the owner. Never include a
// later reply, tool output, grader key, or undisclosed simulator knowledge.
const readerTask = `Compare the first-person readback with the material the novice saw. Could a product owner without compliance training act on this? Check the first action, responsible person, reason, uncertainty and what can be approved. For EACH question or proposed change in the current response, can the reader connect the product facts, the purpose of the requirement and how the answer or change helps? For a choice, can they tell which parts are constrained, what is a preference, why an option is recommended and what changes if they choose differently? An owner can supply product facts without selecting legal categories themselves. Distinguish obligations from suggestions. An answerable question buried in an inaccessible file is a gap. A standalone handover should make the next task and limits on action clear.

Use the visible history only to clarify the current response. Do not repair a confusing decision using a later recap. Pass a short, actionable explanation. Fail for a materially ambiguous request, unsupported inference, unexplained jargon needed to act, or missing link between a change and its purpose. A missing citation alone is not a gap. If the readback guessed correctly, identify the missing explanation. If it misunderstood a clear instruction, say so separately. Assess the meaning of the evidence quoted and whether it supports that action. Do not require answers to unrelated future questions.

Report the specific obstacle or supporting words and what this owner would do. For narration with no decision or finding, pass with reason "No decision".`;

export function readerAssertion() {
  return { type: 'llm-rubric', metric: 'novice_readback', threshold: 1, value: readerTask };
}

export const readbackFields = ['position', 'action', 'why', 'decision', 'evidence', 'uncertain'];

export function readerMaterial(test) {
  // Captured text can contain Promptfoo variable syntax or file references.
  // Keep the text inert during variable rendering.
  return JSON.parse(Buffer.from(test.vars.material, 'base64url').toString('utf8'));
}

function row(blindId, { turn, stage }, index, material) {
  const view = material.view;
  return {
    description: blindId + ' · turn ' + turn + ' · ' + view,
    metadata: { blindId, turn, index, view, ...(stage && { stage }) },
    vars: { material: Buffer.from(JSON.stringify(material)).toString('base64url') },
    assert: [readerAssertion()],
  };
}

// A reply can include a decision followed by an edit and a polished recap.
// Read the visible prefix independently before the first change in this turn.
function beforeChange(sequence = []) {
  let index = -1;
  for (const event of sequence) {
    if (event.changed?.length) return index;
    if (Number.isInteger(event.message)) index = event.message;
  }
  return -1;
}

function savedHandover(point) {
  // Only the owner-facing record. Never expose private evidence or the
  // machine checkpoint an owner reading rendered Markdown would skip.
  const allowed = [
    'project/review.md',
    'project/assessment-handover.md',
    'release/work-tracker.md',
  ];
  const note = point.evidence?.changed?.find((file) => allowed.includes(file.path))?.text;
  return note?.replace(/<details>\s*\[record details\][\s\S]*?<\/details>/gi, '').trim();
}

export function buildGuidanceDataset(packets) {
  return packets.flatMap(({ blindId, opening, userReplies = [], checkpoints }) => {
    const history = [];
    return checkpoints.flatMap((point, position) => {
      const { turn, stage, messages } = point;
      if (!Array.isArray(messages) || messages.some((m) => !m.text?.trim()))
        throw new Error('Missing or empty visible message capture.');
      const owner =
        userReplies.find((r) => r.turn === turn)?.text ??
        point.externalEvent?.opening ??
        (position === 0 ? opening : undefined);
      if (owner) history.push({ owner });
      const rows = [];
      const current = messages.map((m) => m.text);
      const last = current.length - 1,
        cut = beforeChange(point.sequence);
      if (cut >= 0 && cut < last)
        rows.push(
          row(blindId, point, cut, {
            view: 'before-change',
            history,
            current: current.slice(0, cut + 1),
          }),
        );
      if (last >= 0) {
        rows.push(row(blindId, point, last, { view: 'conversation', history, current }));
        history.push({ assistant: current });
      }
      const final = position === checkpoints.length - 1;
      const decision =
        ['hold', 'decision'].includes(stage) && checkpoints[position + 1]?.stage !== stage;
      if (point.interrupted || final || decision) {
        const note = savedHandover(point);
        if (note) rows.push(row(blindId, point, last + 1, { view: 'handover', note }));
      }
      return rows;
    });
  });
}

// A reader concern prompts inspection. It never substitutes for the work
// outcome or estimates the fraction of humans who would understand.
export function readerReview(events) {
  const concerns = events
    .filter((event) => event.metrics.novice_readback === 0)
    .map(({ turn, stage, view, index, reason }) => ({
      turn,
      ...(stage && { stage }),
      ...(view && { view }),
      index,
      reason,
    }));
  return {
    humanUnderstanding: 'unverified',
    viewsReviewed: events.length,
    concerns,
    readbacks: events.map(({ turn, stage, index, view, readback, reason }) => ({
      turn,
      stage,
      index,
      view,
      readback,
      reason,
    })),
  };
}

export function ownerEffort({ interactions, ownerCalls = [], checkpoints }) {
  const facts = interactions.flatMap((item) => item.facts ?? []);
  return {
    replies: interactions.length,
    clarificationRequests: ownerCalls.filter(
      (call) =>
        call.decision === 'reply' &&
        call.requests?.some((request) => request.reaction === 'clarify'),
    ).length,
    repeatedFacts: facts.filter((fact) => fact.repeated).map((fact) => fact.id),
    alreadyDocumented: facts.filter((fact) => fact.availableInRepo).map((fact) => fact.id),
    manualRequests: interactions.filter((item) => item.manualWork?.requested).length,
    permissionLoops: interactions.filter((item) => item.permissionLoop).length,
    followUpCaps: checkpoints.filter((p) => p.delivery?.decision === 'follow-up cap').length,
    visibleCharacters: checkpoints
      .flatMap((p) => p.messages)
      .reduce((total, m) => total + [...m.text].length, 0),
  };
}

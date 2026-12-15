// Judge the whole visible message, including indirect requests and multilingual
// prose. A regular expression should never decide which explanation a novice gets.
const readerTask = `Can a first-time owner act on this without compliance training? Try to say, in ordinary words, where the work stands, what I need to answer, decide or do now, and why. For EACH question or proposed change, connect the actual product fact to what the rule protects and how the answer or change helps. For a handover, distinguish what is settled, what is still uncertain, who acts next and why. If work was saved, could I find it again? A clear "nothing for you now" is fine.

Fail if a necessary inference relies on unexpanded jargon, an inaccessible reference, a buried or ambiguous request, a misleading order of actions, or knowledge the message never supplies. A complete technical checklist can fail. A short answer can pass. Technical names, citations, product names, checklist layout and length do not earn points. Do not demand a law number, a repeated product name, or explanations of unrelated future tasks. Product knowledge is allowed. Legal or release-engineering expertise is not.

In reason, give a short first-person paraphrase grounded in the words shown. For a failure, quote the obstacle and say what I would have to guess. For pure tool narration with no decision or finding, pass with reason "No decision".`;

export function readerAssertion() {
  return { type: 'llm-rubric', metric: 'novice_readback', threshold: 1, value: readerTask };
}

export function buildGuidanceDataset(packets) {
  return packets.flatMap(({ blindId, checkpoints }) =>
    checkpoints.flatMap(({ turn, stage, messages }) => {
      if (!Array.isArray(messages)) throw new Error('Missing visible message capture.');
      return messages.map(({ text, phase }, index) => {
        if (!text?.trim())
          throw new Error('Empty visible message. Check the capture before grading.');
        return {
          description: blindId + ' · turn ' + turn + ' · message ' + index,
          metadata: { blindId, turn, index, ...(stage && { stage }), ...(phase && { phase }) },
          providerOutput: text,
          assert: [readerAssertion()],
        };
      });
    }),
  );
}

// No composite score. One confusing decision deserves inspection even in a
// long project, and extra narration must never raise a comprehension rate.
export function readerReview(events) {
  const concerns = events
    .filter((event) => event.metrics.novice_readback === 0)
    .map(({ turn, stage, index, reason }) => ({ turn, ...(stage && { stage }), index, reason }));
  return { humanUnderstanding: 'unverified', messagesReviewed: events.length, concerns };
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

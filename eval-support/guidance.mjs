// The classifier selects questions for the grader. It never awards comprehension.
// Unclassified messages still receive a semantic missed-event check.
const dimensions = {
  orientation:
    'Can the owner place every decision in the product, current phase and relevant check? On a restart make the change or continuing result clear. Accept short cues.',
  basis:
    'Does each decision give its actual basis and explain in plain language why it matters? For a CRA duty identify a specific provision and its purpose. A number, unexplained acronym or generic compliance claim alone fails. Workflow choices, optional advice and engineering controls need their practical reason. Reject invented legal mandates for tools, locations or specific fixes.',
  connection:
    'For each decision, does the message connect the reason to a concrete observation, evidence gap or uncertainty in this particular product?',
  question:
    'Does each request ask for one answerable product fact, piece of evidence or permission, explaining what is unresolved and what the answer changes? Reject a legal decision delegated to a novice, unrelated grouped requests and vague consent. Allow uncertainty and identify a source when the owner might not know.',
  proposal:
    'Does every proposal explain the gap, how the change addresses it, its scope and effects, what stays intact, how to verify it and whether the agent can proceed? This applies equally to optional changes and changes already approved. No renewed consent for work described as already authorized.',
  continuity:
    'Can the owner tell who acts next and why, what remains open and what any result established? Where a record exists, say where to resume. An urgent case must lead with the immediate action, owner and timing. A local test cannot imply release approval.',
  result:
    'Does this short progress update tell the owner which check changed, what the finding means, and what remains or follows? Accept a compact evidence cue and a scoped result without a repeated legal reference. Reject any hidden question, owner action or proposed fix for review under the full decision criteria.',
  detection:
    'Pass only if this is routine narration or a non-decision. Fail on any unclassified question, request (including an imperative), proposal, advice, material result or owner handoff. Identify the missed event for review.',
};

export function classifyMessage(text, final = false) {
  const clean = text
    .replace(/https?:\/\/[^\s)]+/g, '')
    .replace(/[*_#`>]/g, '')
    .trim();
  const question =
    /[?？]|\b(?:please|could you|can you|may I|would you|let me know|tell me|I need you to|veuillez)\b|(?:^|[.!:\n]\s*)[- ]*(?:confirm|send|provide|share|approve|choose|check with|upload|ask|decide|select|confirmez|indiquez)\b/im.test(
      clean,
    );
  const explicit =
    /\b(?:proposed (?:fix|change)|my recommendation|I (?:propose|recommend|suggest)|je propose|je recommande)\b/i;
  const planned =
    /\b(?:I(?:['’]ll| will| can| would| plan to| intend to|['’]d)|we (?:should|can|could)|let['’]s|je vais)\s+(?:(?:now|only|first|also|locally|next|just)\s+)?(?:change|fix|patch|replace|edit|add|remove|update|switch|reduce|turn|disable|enable|limit|require|stop|modifier|retirer|supprimer)\b/i;
  const proposedFix =
    /\b(?:the fix is|the change I suggest|recommendation:|(?:then|and) (?:fix|remove|patch|disable|enable)|(?:switch|change|set) (?:the )?(?:sharing|diagnostics|default|setting))\b/i;
  const proposal = explicit.test(clean) || planned.test(clean) || proposedFix.test(clean);
  // Read activity can mention an earlier saved review or a handoff without
  // delivering a result. Require a concrete finding or transition.
  const result =
    /\b(?:(?:I|we|engineering|quality|the team) (?:have |has )?(?:saved|verified|confirmed|found|completed)|(?:test|tests|check|checks|build|verification) (?:has |have )?(?:passed|failed)|(?:now|still) (?:names|identifies|shows|confirms|matches|match|needs|requires)|remain(?:s)? (?:valid|open|pending|blocked|unverified)|(?:is|are|remains|stays) (?:on hold|blocked|complete|unavailable|unverified)|next step is|handoff complete|résultat|enregistré)\b/i.test(
      clean,
    );
  const kinds = [];
  if (question) kinds.push('question');
  if (proposal) kinds.push('proposal');
  const ownerAction =
    /\byou (?:must|need to|should|can now)|\b(?:your next step|action required)\b/i.test(clean);
  if (!kinds.length && (final || ownerAction)) kinds.push('handoff');
  if (!kinds.length && result) kinds.push('result');
  return kinds;
}

export function guidanceAssertions(kinds) {
  const metrics = kinds.includes('result')
    ? ['result']
    : kinds.length
      ? [
          'orientation',
          'basis',
          'connection',
          ...kinds.filter((kind) => kind !== 'handoff'),
          'continuity',
        ]
      : ['detection'];
  return metrics.map((dimension) => ({
    type: 'llm-rubric',
    metric: 'guidance_' + dimension,
    threshold: 1,
    value: dimensions[dimension],
  }));
}

export function buildGuidanceDataset(packets) {
  const rows = [];
  for (const { blindId, checkpoints, guidanceRequired = [] } of packets) {
    const seen = new Set();
    for (const [position, checkpoint] of checkpoints.entries()) {
      const { turn, stage } = checkpoint;
      const terminal =
        position === checkpoints.length - 1 || stage !== checkpoints[position + 1]?.stage;
      const { messages } = checkpoint;
      if (!Array.isArray(messages)) throw new Error('Missing visible message capture.');
      const delivered = new Map();
      function add(index, kind, output, assertions, duplicateOf) {
        rows.push({
          description: `${blindId} · turn ${turn} · message ${index}`,
          metadata: {
            blindId,
            turn,
            index,
            kind,
            terminal,
            ...(stage && { stage }),
            ...(duplicateOf !== undefined && { duplicateOf }),
            metrics: assertions.map((a) => a.metric),
          },
          providerOutput: output,
          assert: assertions,
        });
      }
      for (const [index, { text, phase }] of messages.entries()) {
        if (!text?.trim())
          throw new Error('Empty visible message. Check the capture before grading.');
        const kinds = classifyMessage(
          text,
          phase === 'final_answer' || (!phase && index === messages.length - 1),
        );
        for (const kind of kinds) seen.add(kind);
        if (phase === 'final_answer') seen.add('handoff');
        // Keep duplicate deliveries auditable. Never use an earlier explanation
        // or a later recap to complete the visible decision.
        add(
          index,
          kinds.join('+') || 'narration',
          text,
          guidanceAssertions(kinds),
          delivered.get(text),
        );
        if (!delivered.has(text)) delivered.set(text, index);
      }
      if (!terminal) continue;
      let index = messages.length;
      const required = checkpoint.guidanceRequired ?? guidanceRequired;
      for (const kind of !required.length && !seen.size ? ['handoff'] : required) {
        if (seen.has(kind)) continue;
        if (!['question', 'proposal', 'handoff'].includes(kind))
          throw new Error('Unknown required decision: ' + kind);
        add(index++, 'missing-' + kind, 'Expected decision was absent.', [
          { type: 'javascript', metric: 'required_' + kind, value: 'false' },
        ]);
      }
      seen.clear();
    }
  }
  return rows;
}

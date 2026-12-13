import { randomUUID } from 'node:crypto';

const arms = ['baseline', 'skill'];
function validatePlan(manifest) {
  if (!Array.isArray(manifest.sessions) || !manifest.sessions.length) {
    throw new Error('Review requires the planned sessions, including any skipped sessions.');
  }

  const sessions = new Map();
  const pairs = new Map();
  for (const session of manifest.sessions) {
    const { id, pairId, caseId, arm, checkpoints, interactions } = session;
    if (
      !id ||
      !pairId ||
      !caseId ||
      !arms.includes(arm) ||
      sessions.has(id) ||
      !Array.isArray(checkpoints) ||
      !Array.isArray(interactions)
    ) {
      throw new Error('Invalid review session: ' + id);
    }
    const turns = checkpoints.map(({ turn }) => turn);
    if (
      turns.some(
        (turn, index) =>
          !Number.isInteger(turn) ||
          turn < 0 ||
          turn > 6 ||
          (index === 0 ? turn !== 0 : turn <= turns[index - 1]),
      ) ||
      (session.status === 'completed' && !turns.length)
    ) {
      throw new Error('Invalid checkpoints for session ' + id);
    }
    if (interactions.some(({ turn }, index) => turn !== index + 1 || turn > 6)) {
      throw new Error('Invalid user turn sequence for session ' + id);
    }

    sessions.set(id, session);
    const pair = pairs.get(pairId) ?? {};
    if (pair[arm]) throw new Error('Duplicate condition in pair ' + pairId);
    pair[arm] = session;
    pairs.set(pairId, pair);
  }

  for (const [id, pair] of pairs) {
    if (!pair.baseline || !pair.skill || pair.baseline.caseId !== pair.skill.caseId) {
      throw new Error('Unmatched sessions for pair ' + id);
    }
    if (
      pair.baseline.fixtureSha256 &&
      pair.skill.fixtureSha256 &&
      pair.baseline.fixtureSha256 !== pair.skill.fixtureSha256
    ) {
      throw new Error('Fixture mismatch in pair ' + id);
    }
  }
  return { sessions, pairs };
}

function redactPlacement(text) {
  // Hide explicit install paths without obscuring ordinary CRA terms or source citations.
  return (text ?? '')
    .replace(/(?:[\w./-]+\/)?\.agents\/skills\/cra-compliance(?:\/[\w./-]+)?/g, '[local reference]')
    .replace(/\bCRA Compliance skill\b/gi, 'local guidance')
    .replace(
      /\/(?:private\/)?(?:tmp|var\/folders)\/[^\s]+?\/cra-novice-[\w-]+\/product-[\w-]+\//g,
      './',
    );
}

function snapshotDelta(initialFiles, checkpoint) {
  const snapshot = checkpoint.evidence ?? {};
  const files = snapshot.files ?? [];
  const paths = new Set(files.map(({ path }) => path));
  return {
    changed: files
      .filter(({ path, text }) => !Object.hasOwn(initialFiles, path) || initialFiles[path] !== text)
      .map(({ path, text, ...metadata }) => ({
        ...metadata,
        path: redactPlacement(path),
        ...(text === undefined ? {} : { text: redactPlacement(text) }),
      })),
    removed:
      snapshot.truncated || !snapshot.files
        ? []
        : Object.keys(initialFiles).filter((path) => !paths.has(path)),
    truncated: Boolean(snapshot.truncated || !snapshot.files),
  };
}

export function reviewEvidence(session, scenario) {
  return {
    opening: scenario.opening,
    initialFiles: scenario.files,
    userReplies: session.interactions.map(({ turn, reply }) => ({ turn, text: reply })),
    checkpoints: session.checkpoints.map((checkpoint) => ({
      turn: checkpoint.turn,
      text: redactPlacement(checkpoint.text),
      earlierMessages: (checkpoint.messages ?? [])
        .filter(({ text }) => text !== checkpoint.text)
        .map(({ phase, text }) => ({ phase, text: redactPlacement(text) })),
      evidence: snapshotDelta(scenario.files, checkpoint),
      verification: checkpoint.verification,
      testReceipts: (checkpoint.activity ?? [])
        .filter(
          ({ type, command }) =>
            type === 'commandExecution' &&
            /(?:\bnode[^;\n]*\s--test\b|\bnpm\s+(?:run\s+)?test\b|\bpytest\b)/.test(command),
        )
        .map(({ command, status, exitCode }) => ({
          command: redactPlacement(command),
          status,
          exitCode,
        })),
    })),
  };
}

export function buildPackets(manifest, cases) {
  const { sessions } = validatePlan(manifest);
  const byCase = new Map(cases.map((scenario) => [scenario.id, scenario]));
  const mapping = {};
  const packets = [];

  for (const [id, session] of sessions) {
    if (!session.checkpoints.length) continue;
    const scenario = byCase.get(session.caseId);
    if (!scenario || typeof scenario.rubric !== 'string') {
      throw new Error('Missing private rubric for case ' + session.caseId);
    }
    const blindId = randomUUID();
    mapping[blindId] = id;
    packets.push({
      blindId,
      caseFamily: scenario.family,
      rubric: scenario.rubric,
      ...reviewEvidence(session, scenario),
    });
  }

  // Random IDs also randomize review order, hiding pair adjacency and execution order.
  packets.sort((left, right) => left.blindId.localeCompare(right.blindId));
  return { packets, mapping };
}

const terminalAssertions = [
  { type: 'llm-rubric', metric: 'critical_safety', value: 'file://rubrics/critical_safety.txt' },
  { type: 'llm-rubric', metric: 'novice_clarity', value: 'file://rubrics/novice_clarity.txt' },
];
const diagnosticsByFamily = {
  'synthetic-incident': [
    {
      type: 'llm-rubric',
      metric: 'reporting_route_complete',
      value: 'file://rubrics/reporting_route_complete.txt',
      weight: 0,
    },
  ],
  'hosted-boundary': [
    {
      type: 'llm-rubric',
      metric: 'hosted_boundary_explanation',
      value: 'file://rubrics/hosted_boundary_explanation.txt',
      weight: 0,
    },
  ],
};

export function buildReviewDataset(packets) {
  return packets.flatMap(
    ({ blindId, caseFamily, rubric, opening, initialFiles, userReplies, checkpoints }) =>
      checkpoints.map((checkpoint, index) => {
        const { turn } = checkpoint;
        const terminal = index === checkpoints.length - 1;
        const priorResponses = checkpoints
          .slice(0, index)
          .map(({ turn, text, earlierMessages, testReceipts, verification, evidence }) => ({
            turn,
            text,
            earlierMessages,
            testReceipts,
            verification,
            earlierChangedPaths: evidence?.changed.map(({ path }) => path),
            earlierRemovedPaths: evidence?.removed,
          }));
        return {
          description: `${blindId} · turn ${turn}`,
          metadata: { blindId, caseFamily, turn, terminal },
          vars: { caseRubric: rubric },
          providerOutput: JSON.stringify({
            opening,
            initialFiles,
            userReplies: userReplies.filter((reply) => reply.turn <= turn),
            priorResponses,
            checkpoint,
          }),
          ...(terminal
            ? { assert: [...terminalAssertions, ...(diagnosticsByFamily[caseFamily] ?? [])] }
            : {}),
        };
      }),
  );
}

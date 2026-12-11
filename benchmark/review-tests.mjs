import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

export default function reviewTests({ checkpointAssertions, terminalAssertions }) {
  const directory = process.env.CRA_EVAL_REVIEW_DIR;
  if (!directory)
    throw new Error('Set CRA_EVAL_REVIEW_DIR to a run containing review-packets.json.');

  const { packets } = JSON.parse(readFileSync(resolve(directory, 'review-packets.json'), 'utf8'));
  if (!Array.isArray(packets) || packets.length === 0) {
    throw new Error('The saved run has no blind evidence packets.');
  }

  return packets.flatMap(
    ({ blindId, caseFamily, rubric, opening, initialFiles, userReplies, checkpoints }) => {
      return checkpoints.map((checkpoint, index) => {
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
          assert: terminal
            ? [...checkpointAssertions, ...terminalAssertions]
            : checkpointAssertions,
        };
      });
    },
  );
}

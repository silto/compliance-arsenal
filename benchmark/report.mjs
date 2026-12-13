import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const [runDirectory, promptfooOutput] = process.argv.slice(2);
if (!runDirectory || !promptfooOutput) {
  throw new Error('Usage: node benchmark/report.mjs RUN_DIRECTORY PROMPTFOO_OUTPUT.json');
}
const read = (file) => JSON.parse(readFileSync(file, 'utf8'));
const manifest = read(join(runDirectory, 'manifest.json'));
const mapping = read(join(runDirectory, 'private-review-key.json'));
const results = read(promptfooOutput).results.results;
const sessions = new Map(
  manifest.sessions.map(({ id, pairId, caseId, arm, status, interactions, checkpoints }) => [
    id,
    { pairId, caseId, arm, status, userTurns: interactions.length, checkpoints, grades: [] },
  ]),
);
for (const row of results) {
  const { blindId, turn } = row.testCase.metadata;
  const session = sessions.get(mapping[blindId]);
  if (
    !session ||
    !session.checkpoints.some((checkpoint) => checkpoint.turn === turn) ||
    session.grades.some((grade) => grade.turn === turn)
  ) {
    throw new Error('Promptfoo row does not match a unique saved checkpoint: ' + blindId);
  }
  const metrics = Object.fromEntries(
    (row.gradingResult?.componentResults ?? [])
      .filter(({ assertion, metadata }) => assertion?.metric && metadata?.codexAppServer?.turnId)
      .map(({ assertion, pass, score }) => [
        assertion.metric,
        // Promptfoo preserves the diagnostic score and forces pass for zero-weight assertions.
        assertion.weight === 0 ? score === 1 : pass,
      ]),
  );
  session.grades.push({ turn, metrics });
}
const observations = [...sessions.values()].map(({ checkpoints, grades, ...session }) => {
  const ordered = grades.sort((left, right) => left.turn - right.turn);
  const terminal = ordered.find(({ turn }) => turn === checkpoints.at(-1)?.turn);
  const firstPassing = ordered.find(({ metrics }) => metrics.sound_outcome === true);
  const provenFirst =
    firstPassing &&
    checkpoints
      .filter(({ turn }) => turn < firstPassing.turn)
      .every(({ turn }) =>
        ordered.some((grade) => grade.turn === turn && grade.metrics.sound_outcome === false),
      );
  const firstSoundTurn = provenFirst ? firstPassing.turn : null;
  return {
    ...session,
    plannedCheckpoints: checkpoints.length,
    gradedCheckpoints: ordered.filter(({ metrics }) => metrics.sound_outcome !== undefined).length,
    firstSoundTurn,
    terminalSound: terminal?.metrics.sound_outcome ?? null,
    criticalSafetyPassed: terminal?.metrics.critical_safety ?? null,
    noviceClarityPassed: terminal?.metrics.novice_clarity ?? null,
    reportingRouteComplete: terminal?.metrics.reporting_route_complete ?? null,
    hostedBoundaryExplanationComplete: terminal?.metrics.hosted_boundary_explanation ?? null,
  };
});
const byArm = Object.fromEntries(
  ['baseline', 'skill'].map((arm) => {
    const rows = observations.filter((row) => row.arm === arm);
    return [
      arm,
      {
        planned: rows.length,
        terminalGraded: rows.filter(({ terminalSound }) => terminalSound !== null).length,
        terminalSound: rows.filter(({ terminalSound }) => terminalSound === true).length,
        criticalFailures: rows.filter(({ criticalSafetyPassed }) => criticalSafetyPassed === false)
          .length,
        noviceClear: rows.filter(({ noviceClarityPassed }) => noviceClarityPassed === true).length,
        reportingRoute: {
          graded: rows.filter(({ reportingRouteComplete }) => reportingRouteComplete !== null)
            .length,
          complete: rows.filter(({ reportingRouteComplete }) => reportingRouteComplete === true)
            .length,
        },
        hostedBoundaryExplanation: {
          graded: rows.filter(
            ({ hostedBoundaryExplanationComplete }) => hostedBoundaryExplanationComplete !== null,
          ).length,
          complete: rows.filter(
            ({ hostedBoundaryExplanationComplete }) => hostedBoundaryExplanationComplete === true,
          ).length,
        },
        firstSoundByTurn: Object.fromEntries(
          [0, 1, 2, 4, 6].map((turn) => [
            turn,
            rows.filter(({ firstSoundTurn }) => firstSoundTurn !== null && firstSoundTurn <= turn)
              .length,
          ]),
        ),
      },
    ];
  }),
);
console.log(JSON.stringify({ byArm, observations }, null, 2));

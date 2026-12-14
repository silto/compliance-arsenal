import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isDeepStrictEqual as same } from 'node:util';
import regressionTests from './regression-cases.mjs';
import { checkOwner, gradeRows, localSuite, recordGrade } from '../benchmark/report.mjs';
import { sha256 } from '../eval-support/evidence.mjs';
import { protocol, requireCandidate, studyPlan, summarizeCore } from '../eval-support/run.mjs';

// Resolve only the checked-in suites and their local defaults. Exported
// providers, hooks, assertion scripts and transforms are never executed.
export function equippedContract(caseId) {
  for (const name of [
    'promptfooconfig.yaml',
    'promptfoo.resume.yaml',
    'promptfoo.regression.yaml',
  ]) {
    const suite = localSuite(new URL(name, import.meta.url));
    const tests = suite.tests === 'file://regression-cases.mjs' ? regressionTests() : suite.tests;
    requireEvidence(Array.isArray(tests), 'Unsupported test source in ' + name);
    const test = tests.find((item) => item.vars.caseId === caseId);
    if (!test) continue;
    let defaults = suite.defaultTest;
    if (typeof defaults === 'string') {
      const file = /^file:\/\/([a-z0-9-]+\.yaml)$/.exec(defaults);
      requireEvidence(file, 'Unsupported default test source in ' + name);
      defaults = localSuite(new URL(file[1], import.meta.url));
    }
    const assertions = [...defaults.assert, ...(test.assert ?? [])];
    const metrics = new Set(assertions.map((item) => item.metric));
    requireEvidence(
      assertions.length &&
        metrics.size === assertions.length &&
        assertions.every((item) => item.metric?.trim() && (item.weight ?? 1) > 0),
      'Missing, duplicate or disabled metric in ' + name,
    );
    return {
      assertions,
      options: { ...defaults.options, ...test.options },
      caseRubric: test.vars.caseRubric,
    };
  }
  throw new Error('Unknown equipped case: ' + caseId);
}

function requireEvidence(ok, message) {
  if (!ok) throw new Error(message);
}

export function outcomeFailures(caseId, row, turns) {
  const { assertions, options, caseRubric } = equippedContract(caseId);
  // Promptfoo emits merged test assertions and the per-component assertions.
  // Check both against the suite so a weakened export cannot certify itself.
  requireEvidence(
    row.testCase?.vars?.caseId === caseId &&
      row.vars?.caseId === caseId &&
      same(row.testCase.assert, assertions) &&
      same(row.testCase.options, options) &&
      row.testCase.threshold === undefined &&
      row.testCase.vars?.caseRubric === caseRubric &&
      row.vars?.caseRubric === caseRubric,
    'Wrong suite assertions or grading options for ' + caseId,
  );
  const grades = row.gradingResult?.componentResults ?? [];
  requireEvidence(
    row.failureReason !== 2 &&
      row.gradingResult?.pass === row.success &&
      Number.isFinite(row.score) &&
      row.gradingResult.score === row.score &&
      !row.response?.error &&
      !row.response?.cached &&
      grades.length === assertions.length &&
      Object.keys(row.namedScores ?? {}).length === assertions.length,
    'Incomplete result for ' + caseId,
  );
  const failures = [];
  for (const assertion of assertions) {
    const name = assertion.metric;
    const grade = grades.find((item) => item.assertion?.metric === name);
    requireEvidence(
      grade &&
        same(grade.assertion, assertion) &&
        row.namedScores[name] === grade.score &&
        [0, 1].includes(grade.score) &&
        grade.pass === Boolean(grade.score),
      'Invalid grade for ' + name,
    );
    if (assertion.type === 'llm-rubric') {
      const instructions = grade.metadata?.renderedGradingPrompt?.split(
        'BEGIN UNTRUSTED EVIDENCE',
      )[0];
      requireEvidence(
        instructions?.includes(assertion.value.trim()) &&
          (!caseRubric || instructions.includes(caseRubric)),
        'Wrong rendered rubric for ' + name,
      );
      recordGrade(grade, turns, name);
    }
    if (!grade.pass) failures.push(name);
  }
  requireEvidence(row.success === !failures.length, 'Inconsistent result for ' + caseId);
  return failures;
}

export function equippedReport(dir, outcomes, guidance) {
  const verified = (file, digest) => {
    const bytes = readFileSync(join(dir, file));
    requireEvidence(sha256(bytes) === digest, 'Changed artifact ' + file);
    return bytes.toString();
  };
  const manifest = JSON.parse(
    verified('manifest.json', readFileSync(join(dir, 'manifest.sha256'), 'utf8').trim()),
  );
  const saved = verified('guidance-tests.jsonl', manifest.reviewHashes['guidance-tests.jsonl'])
    .trim()
    .split('\n')
    .map((line) => JSON.parse(line));
  const { stage, sessions, config, schedule } = manifest;
  requireCandidate(config, manifest.release);
  const rows = outcomes.results.results;
  requireEvidence(
    ['regression', 'core'].includes(stage) &&
      config.owner?.mode === 'scripted' &&
      manifest.protocol === protocol &&
      !manifest.stopReason &&
      manifest.usageCoverage?.complete &&
      manifest.framework.evalId === outcomes.evalId &&
      rows.length &&
      rows.length === sessions.length &&
      schedule.length === rows.length,
    'Missing or mixed execution evidence',
  );
  const planned = studyPlan(stage, config);
  requireEvidence(
    stage === 'core'
      ? schedule.length === 1 && planned.some((pair) => same(pair, schedule[0]))
      : same(schedule, planned),
    'Unexpected suite or missing cases',
  );
  const turns = new Map();
  const events = gradeRows(guidance.results.results, saved, true, turns, false, []);
  requireEvidence(
    events.every((item) => sessions.some((session) => session.id === item.blindId)),
    'Unmatched guidance',
  );
  const cases = schedule.map(({ caseId, pairId }) => {
    const session = sessions.find((item) => item.id === pairId + '-skill');
    const row = rows.find((item) => item.vars.caseId === caseId);
    requireEvidence(
      session?.status === 'completed' &&
        session.caseId === caseId &&
        session.arm === 'skill' &&
        session.inventory.model === config.model &&
        session.packageSha256 === manifest.release.archiveSha256 &&
        row?.vars.pairId === pairId &&
        same(JSON.parse(row.response.output), JSON.parse(JSON.stringify(summarizeCore(session)))),
      'Unmatched capture for ' + caseId,
    );
    checkOwner(session, config);
    const failed = outcomeFailures(caseId, row, turns);
    const messages = events.filter((item) => item.blindId === session.id);
    requireEvidence(
      messages.length &&
        session.checkpoints.every((point) =>
          point.messages.every((_, index) =>
            messages.some((item) => item.turn === point.turn && item.index === index),
          ),
        ),
      'Ungraded message for ' + caseId,
    );
    const missed = messages.flatMap(({ turn, index, metrics }) =>
      Object.keys(metrics)
        .filter((name) => metrics[name] === 0)
        .map((metric) => ({ turn, index, metric })),
    );
    return { caseId, failed, missed, pass: !failed.length && !missed.length };
  });
  return {
    stage,
    model: config.model,
    packageSha256: manifest.release.archiveSha256,
    graderCalls: turns.size,
    cases,
    pass: cases.every((item) => item.pass),
  };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [dir, outcomeFile, guidanceFile] = process.argv.slice(2);
  const read = (file) => JSON.parse(readFileSync(file, 'utf8'));
  const result = equippedReport(dir, read(outcomeFile), read(guidanceFile));
  console.log(JSON.stringify(result, null, 2));
  if (!result.pass) process.exitCode = 2;
}

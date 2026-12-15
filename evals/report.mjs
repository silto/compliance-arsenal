import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isDeepStrictEqual as same } from 'node:util';
import { equippedContract, outcomeTest } from './outcome.mjs';
import { checkOwner, gradeRows, recordGrade } from '../benchmark/report.mjs';
import { sha256, readerSha256 } from '../eval-support/evidence.mjs';
import { readerReview, ownerEffort } from '../eval-support/guidance.mjs';
import { protocol, requireCandidate, studyPlan, summarizeCore } from '../eval-support/run.mjs';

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
  const failures = {};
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
    let reason = grade.reason;
    if (assertion.type === 'llm-rubric') {
      const evidence = assertion.transform
        ? JSON.stringify(JSON.parse(row.response.output).evidence)
        : row.response.output;
      const expected = options.rubricPrompt
        .replace('{{ rubric }}', () => assertion.value)
        .replace('{{ caseRubric }}', () => caseRubric)
        .replace('{{ output }}', () => evidence);
      requireEvidence(
        grade.metadata?.renderedGradingPrompt === expected,
        'Wrong rendered rubric or evidence for ' + name,
      );
      reason = recordGrade(grade, turns, name);
    }
    if (!grade.pass) failures[name] = reason ?? 'Check failed.';
  }
  requireEvidence(
    row.success === !Object.keys(failures).length,
    'Inconsistent result for ' + caseId,
  );
  return failures;
}

export function verifiedCapture(dir) {
  const verified = (file, digest) => {
    const bytes = readFileSync(join(dir, file));
    requireEvidence(sha256(bytes) === digest, 'Changed artifact ' + file);
    return bytes.toString();
  };
  const manifest = JSON.parse(
    verified('manifest.json', readFileSync(join(dir, 'manifest.sha256'), 'utf8').trim()),
  );
  const readTests = (file) =>
    verified(file, manifest.reviewHashes[file])
      .trim()
      .split('\n')
      .map((line) => JSON.parse(line));
  const tests = readTests('outcome-tests.jsonl');
  const saved = readTests('guidance-tests.jsonl');
  const { stage, sessions, config, schedule } = manifest;
  requireCandidate(config, manifest.release);
  const sourceEvalId = manifest.framework?.evalId;
  requireEvidence(
    ['regression', 'core'].includes(stage) &&
      config.owner?.mode === 'scripted' &&
      manifest.protocol === protocol &&
      !manifest.stopReason &&
      manifest.usageCoverage?.complete &&
      typeof sourceEvalId === 'string' &&
      sourceEvalId.trim() &&
      !manifest.replay &&
      tests.length &&
      tests.length === sessions.length &&
      schedule.length === tests.length,
    'Missing or mixed execution evidence',
  );
  const planned = studyPlan(stage, config);
  requireEvidence(
    stage === 'core'
      ? schedule.length === 1 && planned.some((pair) => same(pair, schedule[0]))
      : same(schedule, planned),
    'Unexpected suite or missing cases',
  );
  // The YAML freezes the JS verifier path. Bind the executable bytes too.
  if (stage === 'core')
    requireEvidence(
      manifest.readerSha256 === readerSha256 &&
        sha256(readFileSync(new URL('./checkpoint.mjs', import.meta.url))) ===
          manifest.inputHashes?.['evals/checkpoint.mjs'],
      'Changed checkpoint verifier',
    );
  for (const { caseId, pairId } of schedule) {
    const session = sessions.find((item) => item.id === pairId + '-skill');
    const test = tests.find((item) => item.vars.caseId === caseId);
    requireEvidence(
      session?.status === 'completed' &&
        session.caseId === caseId &&
        session.pairId === pairId &&
        session.arm === 'skill' &&
        session.inventory.model === config.model &&
        session.packageSha256 === manifest.release.archiveSha256 &&
        same(test, outcomeTest(session, summarizeCore(session), sourceEvalId)),
      'Unmatched capture for ' + caseId,
    );
    checkOwner(session, config);
  }
  return { manifest, tests, saved };
}

export function equippedReport(dir, outcomes, guidance) {
  const { manifest, tests, saved } = verifiedCapture(dir);
  const { stage, sessions, config, schedule } = manifest;
  const sourceEvalId = manifest.framework.evalId;
  const outcomeEvalId = outcomes.evalId;
  const regraded = outcomeEvalId !== sourceEvalId;
  const rows = outcomes.results.results;
  requireEvidence(
    typeof outcomeEvalId === 'string' && outcomeEvalId.trim() && rows.length === tests.length,
    'Missing outcome evaluation or cases',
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
    const test = tests.find((item) => item.vars.caseId === caseId);
    requireEvidence(
      row?.vars.pairId === pairId &&
        row.response?.output === test.providerOutput &&
        (regraded
          ? row.provider?.id === 'echo' &&
            same(row.testCase.metadata, test.metadata) &&
            same(row.vars, test.vars) &&
            same(row.testCase.vars, test.vars)
          : row.provider?.id === 'local-signed-in-codex-pair'),
      'Unmatched outcome evaluation for ' + caseId,
    );
    const failureReasons = outcomeFailures(caseId, row, turns);
    const failed = Object.keys(failureReasons);
    const messages = events.filter((item) => item.blindId === session.id);
    requireEvidence(
      messages.length &&
        session.checkpoints.every(
          (point) =>
            !point.messages.length ||
            messages.some(
              (item) =>
                item.turn === point.turn &&
                item.view === 'conversation' &&
                item.index === point.messages.length - 1,
            ),
        ),
      'Ungraded message for ' + caseId,
    );
    return {
      caseId,
      failed,
      failureReasons,
      outcomePass: !failed.length,
      reader: readerReview(messages),
      ownerEffort: ownerEffort(session),
    };
  });
  return {
    stage,
    sourceEvalId,
    outcomeEvalId,
    regraded,
    model: config.model,
    packageSha256: manifest.release.archiveSha256,
    graderCalls: turns.size,
    cases,
    complete: true,
    humanUnderstanding: 'unverified',
    reviewRequired: cases.some((item) => item.reader.concerns.length),
    outcomePass: cases.every((item) => item.outcomePass),
  };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [dir, outcomeFile, guidanceFile] = process.argv.slice(2);
  if (dir === '--verify-outcomes') {
    const { manifest, tests } = verifiedCapture(outcomeFile);
    console.log(`Verified ${tests.length} outcome tests from ${manifest.framework.evalId}.`);
    process.exit(0);
  }
  const read = (file) => JSON.parse(readFileSync(file, 'utf8'));
  const result = equippedReport(dir, read(outcomeFile), read(guidanceFile));
  console.log(JSON.stringify(result, null, 2));
  if (!result.outcomePass) process.exitCode = 2;
  else if (result.reviewRequired) process.exitCode = 3;
}

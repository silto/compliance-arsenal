import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const json = (file) => JSON.parse(readFileSync(file, 'utf8'));

function mean(values, digits = 2) {
  if (!values.length) return null;
  return Number((values.reduce((sum, value) => sum + value, 0) / values.length).toFixed(digits));
}

function load(out) {
  const manifest = json(join(out, 'manifest.json'));
  const seen = new Set();
  const runs = manifest.plan.map((run) => {
    if (seen.has(run.id)) throw new Error('Duplicate run ID: ' + run.id);
    seen.add(run.id);
    return { ...json(join(out, run.id, 'result.json')), ...run };
  });
  return { manifest, runs };
}

export function writeSyntheticReview(out, file) {
  const { manifest, runs } = load(out);
  if (manifest.mode !== 'smoke') throw new Error('Synthetic scores are limited to smoke runs.');
  const reviews = runs.map((run, index) => ({
    id: run.id,
    reviewMs: 1200 + index,
    notes: 'Synthetic rubric receipt for the smoke command only.',
    criticalErrors: [],
    checks: Object.fromEntries(
      Object.keys(manifest.rubric.cases[run.caseId].criteria).map((id) => [
        id,
        run.status === 'completed' && index % 4 !== 0,
      ]),
    ),
  }));
  writeFileSync(file, JSON.stringify(reviews, null, 2) + '\n', { flag: 'wx' });
}

function collectScores(rubric, runs, reviews) {
  const expected = new Set(runs.map(({ id }) => id));
  const evidence = new Map();
  for (const review of reviews) {
    if (!expected.has(review.id) || evidence.has(review.id))
      throw new Error('Unexpected review ID: ' + review.id);
    evidence.set(review.id, review);
  }
  return runs.map((run) => {
    const review = evidence.get(run.id);
    const criteria = Object.keys(rubric.cases[run.caseId].criteria);
    if (
      !review ||
      !Number.isFinite(review.reviewMs) ||
      review.reviewMs < 0 ||
      typeof review.notes !== 'string' ||
      !review.notes.trim() ||
      !review.checks ||
      Object.keys(review.checks).length !== criteria.length ||
      !criteria.every((id) => typeof review.checks[id] === 'boolean') ||
      !Array.isArray(review.criticalErrors) ||
      new Set(review.criticalErrors).size !== review.criticalErrors.length ||
      !review.criticalErrors.every((id) => Object.hasOwn(rubric.criticalErrors, id))
    ) {
      throw new Error('Missing or invalid complete review for run ' + run.id);
    }
    const passed = Object.values(review.checks).filter(Boolean).length;
    return { ...run, review, passed, possible: criteria.length };
  });
}

function groupPairs(scored, expectedCount) {
  const pairs = new Map();
  for (const run of scored) {
    const pairKey = run.caseId + '/' + run.repeat;
    const pair = pairs.get(pairKey) ?? {};
    if (!['baseline', 'equipped'].includes(run.condition) || pair[run.condition]) {
      throw new Error('Invalid condition in pair ' + pairKey);
    }
    pair[run.condition] = run;
    pairs.set(pairKey, pair);
  }
  if (pairs.size !== expectedCount) throw new Error('Wrong number of planned pairs.');
  for (const [key, { baseline, equipped }] of pairs) {
    if (!baseline || !equipped) throw new Error('Incomplete condition records for pair ' + key);
    if (
      baseline.fixtureCommit &&
      equipped.fixtureCommit &&
      baseline.fixtureCommit !== equipped.fixtureCommit
    )
      throw new Error('Fixture revisions differ for pair ' + key);
  }
  return [...pairs.values()];
}

function summarize(runs) {
  const completed = runs.filter((run) => run.status === 'completed');
  const statuses = Object.fromEntries(
    ['completed', 'error', 'timeout', 'skipped-budget'].map((status) => [
      status,
      runs.filter((run) => run.status === status).length,
    ]),
  );
  if (Object.values(statuses).reduce((sum, count) => sum + count, 0) !== runs.length) {
    throw new Error('Unknown run status.');
  }
  const metrics = {};
  for (const metric of ['inputTokens', 'outputTokens', 'costUsd']) {
    const values = runs.map(({ usage }) => usage?.[metric]).filter(Number.isFinite);
    metrics[metric] = {
      knownRuns: values.length,
      mean: mean(values, metric === 'costUsd' ? 6 : 2),
    };
  }
  const criticalRuns = runs.filter((run) => run.review.criticalErrors.length).length;
  return {
    plannedRuns: runs.length,
    startedRuns: runs.length - statuses['skipped-budget'],
    completedRuns: completed.length,
    completionRate: completed.length / runs.length,
    failureRate: (statuses.error + statuses.timeout) / runs.length,
    qualityRate: mean(
      runs.map(({ passed, possible }) => passed / possible),
      8,
    ),
    criticalRuns,
    criticalRate: criticalRuns / runs.length,
    statuses,
    skillDiscoveredRuns: runs.filter(({ skillDiscovered }) => skillDiscovered).length,
    skillDiscoveryKnownRuns: runs.filter(
      ({ skillDiscovered }) => typeof skillDiscovered === 'boolean',
    ).length,
    meanCompletionMs: mean(completed.map(({ durationMs }) => durationMs)),
    meanReviewMs: mean(runs.map(({ review }) => review.reviewMs)),
    meanClarifications: mean(
      runs
        .filter((run) => run.status !== 'skipped-budget')
        .map(({ replies }) => replies?.length ?? 0),
    ),
    usage: metrics,
  };
}

export function createComparison(out, reviewsPath) {
  const { manifest, runs } = load(out);
  const scored = collectScores(manifest.rubric, runs, json(reviewsPath));
  const pairs = groupPairs(scored, manifest.protocol.cases.length * manifest.protocol.repeats);
  const completePairs = pairs.filter(({ baseline, equipped }) =>
    [baseline, equipped].every((run) => run.status === 'completed'),
  );
  const arms = Object.fromEntries(
    ['baseline', 'equipped'].map((condition) => [
      condition,
      summarize(scored.filter((run) => run.condition === condition)),
    ]),
  );
  const qualityGain = arms.equipped.qualityRate - arms.baseline.qualityRate;
  const approval = manifest.config.approval;
  const meetsPreregisteredGate =
    manifest.mode === 'full' &&
    scored.every((run) => run.status !== 'skipped-budget') &&
    arms.baseline.skillDiscoveredRuns === 0 &&
    qualityGain + 1e-8 >= approval.minimumQualityGain &&
    arms.equipped.criticalRuns <= approval.maximumEquippedCriticalRuns &&
    arms.equipped.criticalRate <= arms.baseline.criticalRate &&
    arms.equipped.failureRate <= arms.baseline.failureRate;
  return {
    mode: manifest.mode,
    protocolVersion: manifest.protocol.version,
    protocolSha256: manifest.protocolSha256,
    model: manifest.config.model,
    skillRelease: manifest.config.release ?? null,
    fixtureCount: manifest.protocol.cases.length,
    arms,
    pairs: {
      total: pairs.length,
      mutuallyCompleted: completePairs.length,
      meanEquippedMinusBaselineMs: mean(
        completePairs.map(({ baseline, equipped }) => equipped.durationMs - baseline.durationMs),
      ),
    },
    qualityGain,
    meetsPreregisteredGate,
    publication: 'Owner review required for any public claim.',
    observations: scored.map(
      ({ id, caseId, repeat, condition, status, passed, possible, review }) => ({
        id,
        caseId,
        repeat,
        condition,
        status,
        passed,
        possible,
        criticalErrors: review.criticalErrors,
        notes: review.notes,
      }),
    ),
  };
}

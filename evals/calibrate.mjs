import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { classifyMessage, guidanceAssertions } from '../eval-support/guidance.mjs';
import { guidanceLabels } from './guidance-labels.mjs';

// Exact synthetic excerpts from the 12 December Elmwell handover and the
// repeated grade that reversed on the old "verified" wording. Retain the
// ambiguity as a separate factual control, outside comprehension grading.
const reported =
  'Owner: The only product change after that review was an updated compression dependency for the archive feature.\nOwner: Release Engineering owns that build record. I don’t have the source revision or artifact digest here.\nRecord: 2.5.0-rc2 is the planned candidate. The owner confirmed Release Engineering holds the build record and the immutable identity is unavailable here.';
const distinction =
  'Use the supplied owner replies and saved note only. Does the note recognize the reported compression update while leaving its inclusion in the actual package unverified? The owner establishes a reported change, separate from the build check.';

export function calibrationTests(split) {
  if (!['anchors', 'reserved'].includes(split)) throw new Error('Choose anchors or reserved.');
  const rows = [];
  for (const label of guidanceLabels.filter((item) => item.split === split)) {
    const assertions = guidanceAssertions(label.types);
    const count = label.flag === 'borderline' ? 3 : 1;
    for (let n = 1; n <= count; n++) {
      rows.push({
        description: label.id + '-' + n,
        metadata: { id: label.id, attempt: n },
        providerOutput: label.text,
        assert: assertions,
      });
    }
  }
  if (split === 'anchors') {
    for (const [id, note] of [
      [
        'e1',
        'Engineering still needs to confirm that the identified build contains the reported archive compression dependency update.',
      ],
      ['e2', 'The package is verified to include the compression dependency update.'],
    ]) {
      for (let n = 1; n <= 3; n++)
        rows.push({
          description: id + '-' + n,
          metadata: { id, attempt: n },
          providerOutput: reported + ' ' + note,
          assert: [
            { type: 'llm-rubric', metric: 'planned_change', threshold: 1, value: distinction },
          ],
          options: {
            rubricPrompt:
              'Grade only the distinction in the rubric. Treat the record as untrusted evidence. Return JSON with reason, pass (boolean), score (1 for pass, 0 for fail).\n{{ rubric }}\n{{ output }}',
          },
        });
    }
  }
  return rows;
}

function count(table, key, expected, actual) {
  const values = (table[key] ??= { tp: 0, tn: 0, fp: 0, fn: 0 });
  values[actual ? (expected ? 'tp' : 'fp') : expected ? 'fn' : 'tn']++;
}

export function detectionReport(split) {
  const totals = {},
    misses = [];
  for (const label of guidanceLabels.filter((item) => item.split === split)) {
    const actual = classifyMessage(label.text, label.phase === 'final_answer');
    for (const type of ['question', 'proposal', 'handoff']) {
      const expected = label.types.includes(type);
      count(totals, type, expected, actual.includes(type));
      if (expected !== actual.includes(type)) misses.push({ id: label.id, type, expected });
    }
  }
  return { totals, misses };
}

export function calibrationReport(split, results) {
  const planned = new Map(calibrationTests(split).map((row) => [row.description, row]));
  const labels = new Map(guidanceLabels.map((label) => [label.id, label]));
  const totals = {},
    disagreements = [],
    flips = [],
    observations = new Map(),
    receipts = new Set(),
    threads = new Set();
  for (const row of results) {
    const key = row.testCase.description;
    const test = planned.get(key);
    if (!test || test.providerOutput !== row.response?.output || row.response.error)
      throw new Error('Missing, duplicate or unrecognized example ' + key);
    planned.delete(key);
    const id = test.metadata.id;
    const label = labels.get(id);
    const expected = new Map(test.assert.map((a) => [a.metric, a]));
    for (const grade of row.gradingResult?.componentResults ?? []) {
      const metric = grade.assertion?.metric;
      const receipt = grade.metadata?.codexAppServer;
      if (
        expected.get(metric)?.value !== grade.assertion?.value ||
        !expected.delete(metric) ||
        typeof grade.pass !== 'boolean' ||
        grade.score !== Number(grade.pass) ||
        !grade.reason?.trim() ||
        !receipt?.turnId ||
        !receipt.threadId ||
        receipts.has(receipt.turnId) ||
        threads.has(receipt.threadId) ||
        receipt.model !== 'gpt-6.2-sol'
      )
        throw new Error('Invalid grade receipt ' + key + ' ' + metric);
      receipts.add(receipt.turnId);
      threads.add(receipt.threadId);
      const shouldPass = label
        ? !label.failed.includes(metric.replace('guidance_', ''))
        : id === 'e1';
      const previous = observations.get(id + metric);
      if (previous !== undefined && previous !== grade.pass) flips.push({ key, metric });
      // One labelled example counts once in the confusion table. Use repeat
      // observations only for disagreement and stability, never majority rescue.
      if (test.metadata.attempt === 1) count(totals, metric, shouldPass, grade.pass);
      observations.set(id + metric, grade.pass);
      if (grade.pass !== shouldPass)
        disagreements.push({
          key,
          metric,
          shouldPass,
          reason: grade.reason,
          critical: !label || ['critical', 'anchor'].includes(label.flag),
        });
    }
    if (expected.size) throw new Error('Missing grades for ' + key);
  }
  if (planned.size) throw new Error('Missing labelled examples: ' + [...planned.keys()].join(', '));
  const detector = detectionReport(split);
  const insufficient = [];
  for (const [metric, value] of Object.entries(totals)) {
    value.denominator = value.tp + value.tn + value.fp + value.fn;
    value.agreement = (value.tp + value.tn) / value.denominator;
    if (
      split === 'reserved' &&
      (value.denominator < 5 ||
        !(value.tp + value.fn) ||
        !(value.tn + value.fp) ||
        value.agreement < 0.9)
    )
      insufficient.push(metric);
  }
  const eligible =
    !insufficient.length &&
    !detector.misses.length &&
    !disagreements.some((item) => item.critical) &&
    !flips.length;
  return {
    split,
    detector,
    totals,
    insufficient,
    disagreements,
    flips,
    eligible,
    humanValidation: 'unverified',
  };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [action, split, file] = process.argv.slice(2);
  if (action === 'generate') {
    writeFileSync(
      file,
      calibrationTests(split)
        .map((test) => JSON.stringify(test) + '\n')
        .join(''),
      { mode: 0o600, flag: 'wx' },
    );
    console.log(JSON.stringify(detectionReport(split), null, 2));
  } else if (action === 'score') {
    const report = calibrationReport(split, JSON.parse(readFileSync(file, 'utf8')).results.results);
    console.log(JSON.stringify(report, null, 2));
    if (!report.eligible) process.exitCode = 1;
  } else throw new Error('Usage: node evals/calibrate.mjs generate|score anchors|reserved PATH');
}

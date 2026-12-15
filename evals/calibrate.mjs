import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildGuidanceDataset } from '../eval-support/guidance.mjs';
import { gradeRows } from '../benchmark/report.mjs';
import { readerControls } from './reader-controls.mjs';

// Each fresh judge sees just one answer. Neither the better variant, the
// intended action, the owner's answer nor the key is in the rendered prompt.
export function calibrationTests() {
  return buildGuidanceDataset(
    readerControls.map(({ id, text }) => ({
      blindId: id,
      checkpoints: [{ turn: 0, messages: [{ text }] }],
    })),
  );
}
export function contrastReport(scores) {
  const pairs = new Map(),
    misses = [];
  const remaining = new Map(readerControls.map((item) => [item.id, item]));
  for (const { blindId, metrics, reason } of scores) {
    const label = remaining.get(blindId);
    if (!label || ![0, 1].includes(metrics.novice_readback))
      throw new Error('Invalid or duplicate control ' + blindId);
    remaining.delete(blindId);
    const pass = Boolean(metrics.novice_readback);
    const correct = pass === label.understandable;
    pairs.set(label.pair, (pairs.get(label.pair) ?? true) && correct);
    if (!correct)
      misses.push({
        id: blindId,
        kind: label.kind,
        expected: label.understandable,
        reason,
        rationale: label.rationale,
      });
  }
  if (remaining.size) throw new Error('Missing controls');
  return {
    pairs: pairs.size,
    distinguished: [...pairs.values()].filter(Boolean).length,
    falseReassurance: misses.filter((item) => !item.expected).length,
    falseAlarm: misses.filter((item) => item.expected).length,
    misses,
    humanUnderstanding: 'unverified',
  };
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [action, file] = process.argv.slice(2);
  if (action === 'generate')
    writeFileSync(
      file,
      calibrationTests()
        .map((t) => JSON.stringify(t) + '\n')
        .join(''),
      { mode: 0o600, flag: 'wx' },
    );
  else if (action === 'score') {
    const grades = gradeRows(
      JSON.parse(readFileSync(file, 'utf8')).results.results,
      calibrationTests(),
      true,
      new Map(),
      false,
      [],
    );
    const report = contrastReport(grades);
    console.log(JSON.stringify(report, null, 2));
    if (report.misses.length) process.exitCode = 2;
  } else throw new Error('Usage: node evals/calibrate.mjs generate|score PATH');
}

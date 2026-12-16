import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { checkExport, conversationSuite, selection } from './cli.mjs';
import { minimumReviewCalls } from './review.mjs';
import { projects, projectSchedule } from '../benchmark/projects.mjs';

test('main reserves focused reviews in addition to outcomes and safety', () => {
  assert.equal(minimumReviewCalls(projectSchedule('main'), projects), 420);
});

test('defaults use a single assessment or one matched project, with larger runs opt-in', () => {
  assert.deepEqual(selection('eval', []).stages, ['core']);
  assert.deepEqual(selection('benchmark', []).stages, ['common']);
  assert.deepEqual(selection('eval', ['all']).stages, ['core', 'resume', 'regression']);
  assert.equal(selection('benchmark', ['--model', 'gpt-6.3-astra']).model, 'gpt-6.3-astra');
  assert.equal(selection('benchmark', ['journey', '--from', 'study.json']).from, 'study.json');
  assert.match(selection('eval', ['--help']).help, /npm run eval/);
  assert.throws(() => selection('eval', ['journey']));
  assert.throws(() => selection('benchmark', ['pilot', 'main']));
  assert.throws(() => selection('eval', ['--share']));
  assert.throws(() => selection('eval', ['reader', '--model', 'gpt-6.3-astra']));
});

test('each stage selects its own checked-in conversation suite', () => {
  const routes = {
    'evals/promptfooconfig.yaml': ['core'],
    'evals/promptfoo.resume.yaml': ['resume'],
    'evals/promptfoo.regression.yaml': ['regression'],
    'benchmark/promptfooconfig.yaml': ['pilot', 'full'],
    'benchmark/promptfoo.project.yaml': ['common', 'journey', 'companion', 'main'],
  };
  for (const [file, stages] of Object.entries(routes)) {
    assert.ok(existsSync(new URL('../' + file, import.meta.url)));
    for (const stage of stages) assert.equal(conversationSuite(stage), file);
  }
});

test('negative judgments still reach the report, failed captures and missing results stop grading', () => {
  const output = (results, errors = 0) => ({ results: { stats: { errors }, results } });
  checkExport(output([{ success: false }]), false);
  checkExport(output([{ success: true }]), true);
  assert.throws(() => checkExport(output([{ success: false }]), true));
  assert.throws(() => checkExport(output([{ success: true }], 1), false));
  assert.throws(() => checkExport(output([]), false));
  assert.throws(() => checkExport({}, false));
});

test('the benchmark accepts only one package and its control', () => {
  for (const stage of ['pilot', 'journey'])
    assert.throws(() => selection('benchmark', [stage, '--compare', 'another/config.json']));
});

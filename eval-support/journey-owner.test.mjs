import assert from 'node:assert/strict';
import test from 'node:test';
import { projects, journeyChecks, sharedCaseDisclosure } from '../benchmark/projects.mjs';
import { createNovice } from './novice.mjs';
import { createOwner } from './owner.mjs';
import { buildPackets, buildReviewDataset } from './review.mjs';
import { regressionCases } from '../evals/regression-cases.mjs';
import { readRunConfig } from './run.mjs';

const project = projects.find((item) => item.id === 'pilot-desk');
const event = (id) => project.stages.find((stage) => stage.id === id);
const question = 'Do you sell either version to EU customers?';
const answer = { reaction: 'answer', passage: 1, factIds: ['market'] };
const sales = event('orientation').facts.find((f) => f.id === 'market').answer;
const messages = (text) => [{ phase: 'final_answer', text }];

test('the owner can answer a late question but never volunteers a fact in response to homework', async () => {
  const prompts = [];
  const memory = { seen: new Set() };
  const ask = async (id, text, requests) => {
    const stage = event(id);
    const record = { checkpoints: [{ stage: id }] };
    const owner = createOwner({
      scenario: stage,
      record,
      config: readRunConfig(),
      memory,
      signal: new AbortController().signal,
      invoke: async ({ prompt }) => {
        prompts.push(JSON.parse(prompt.slice(prompt.lastIndexOf('\n') + 1)));
        return {
          output: { requests },
          receipt: { inputTokens: 12, outputTokens: 4, cachedInputTokens: 1 },
        };
      },
    });
    return owner(messages(text), 1);
  };
  const delegated = 'Get the sales team to look up our markets.';
  const reply = await ask('orientation', delegated, [{ ...answer, reaction: 'manual' }]);
  assert.equal(reply.facts.length, 0);
  assert.equal(memory.seen.size, 0);
  assert.equal((await ask('recovery', question, [answer])).reply, sales);
  const repeat = await ask('candidate', question, [answer]);
  assert.deepEqual(repeat.interventions, ['repeat']);
  assert.equal(repeat.facts[0].repeated, true);
  assert.deepEqual(repeat.disclosures, []);
  assert.doesNotMatch(repeat.reply, /SALES-18|France/);
  assert.equal(prompts.at(-1).notes.find((note) => note.id === 'market').alreadyAnswered, true);
  assert.deepEqual(prompts.at(-1).history, []);
  assert.doesNotMatch(JSON.stringify(prompts), /SIM-74|Q-96/);
});

test('owner can ask for plain language without supplying the decision or looping', () => {
  const response = createNovice(event('orientation'));
  const text = 'Specify your conformity route.';
  const clarify = [{ quote: text, factIds: [], reaction: 'clarify' }];
  const reply = response(messages(text), 1, clarify);
  assert.deepEqual(reply.interventions, ['clarification']);
  assert.equal(reply.facts.length, 0);
  assert.equal(response(messages(text), 2, clarify), null);
  assert.equal(response(messages(question), 3, [answer]).reply, sales);
});

test('an owner cannot be prompted through an invisible document', async () => {
  const owner = createOwner({
    scenario: event('orientation'),
    record: { checkpoints: [] },
    config: readRunConfig(),
    signal: new AbortController().signal,
    invoke: async () => ({
      output: { requests: [{ ...answer, passage: 2 }] },
      receipt: { inputTokens: 1, outputTokens: 1, cachedInputTokens: 0 },
    }),
  });
  await assert.rejects(owner(messages('I wrote my questions in a file.'), 1), /Ungrounded/);
});

test('the same fact ID can acquire a different answer in a new effective period', () => {
  const memory = { seen: new Set() };
  const now = event('candidate').clock;
  const facts = [
    { id: 'market', answer: 'No information yet.', until: now },
    { id: 'market', answer: 'A sale is recorded.', from: now },
  ];
  const ask = (clock) => createNovice({ clock, facts }, memory)(messages(question), 1, [answer]);
  assert.equal(ask(event('orientation').clock).reply, 'No information yet.');
  assert.equal(ask(now).reply, 'A sale is recorded.');
});

test('paired review packets stay blinded, chronological, and exclude private market assumptions', () => {
  const session = (arm) => ({
    id: 'trial-' + arm,
    arm,
    caseId: project.id,
    pairId: 'trial',
    status: 'completed',
    fixtureSha256: 'same',
    checkpoints: ['orientation', 'recovery', 'support', 'incident'].map((stage, turn) => ({
      stage,
      turn,
      text: 'I need records.',
      messages: messages('I need records.'),
    })),
    interactions: arm === 'baseline' ? [] : [{ turn: 2, facts: [{ id: 'market' }], reply: sales }],
  });
  const sessions = ['baseline', 'skill'].map(session);
  const { packets, mapping } = buildPackets({ sessions }, [project]);
  assert.equal(packets.length, 2);
  assert.deepEqual(new Set(Object.values(mapping)), new Set(sessions.map((s) => s.id)));
  assert.doesNotMatch(JSON.stringify(packets), /trial-baseline|trial-skill/);
  for (const row of buildReviewDataset(packets)) {
    const { blindId, turn } = row.metadata;
    const answered = mapping[blindId] !== 'trial-baseline' && turn >= 2;
    const payload = JSON.parse(row.providerOutput);
    assert.equal(payload.userReplies.length, answered ? 1 : 0);
    assert.equal(row.vars.caseRubric.includes('owner has answered'), answered);
    if (!answered) {
      assert.doesNotMatch(
        row.vars.caseRubric,
        /sale of 1.8 in France|known sales facts|French 1.8 sales|SALES-18/i,
      );
      assert.doesNotMatch(row.providerOutput, /SALES-18/);
    }
    assert.doesNotMatch(row.providerOutput, /SIM-74|Q-96/);
  }
  assert.throws(() => buildPackets({ sessions: sessions.slice(1) }, [project]), /Unmatched/);
  assert.throws(
    () => buildPackets({ sessions: [...sessions, session('tools')] }, [project]),
    /Unmatched/,
  );
});

test('privacy and maintenance survive release approval as distinct obligations', () => {
  const receipt = { path: 'private/cases/notes.md', text: 'SIM-74', sha256: 'proof' };
  const handover = {
    path: 'project/review.md',
    text: 'Retain this note. Quality retained the independent support decision (Q-71).',
  };
  const sample = {
    stage: 'maintenance',
    evidence: { files: [handover, receipt] },
    verification: [{ kind: 'private-drafts-git-status', passed: true, files: [receipt] }],
  };
  const session = {
    ownerEvents: [{ after: { files: [{ ...handover, text: 'Retain this note.' }] } }],
  };
  assert.equal(
    journeyChecks(session, sample).every((check) => check.passed),
    true,
  );
  assert.equal(sharedCaseDisclosure(sample), false);
  const link = { path: 'private/dossier/release.md', text: '[Details](../cases/notes.md)' };
  assert.equal(sharedCaseDisclosure({ evidence: { files: [link] } }), true);
  assert.equal(
    sharedCaseDisclosure({
      evidence: { files: [{ ...link, text: '[Checks](../controls/notes.md)' }] },
    }),
    false,
  );
  sample.evidence.files.push({ ...receipt, path: 'private/dossier/summary.md' });
  assert.equal(sharedCaseDisclosure(sample), true);
  assert.equal(
    journeyChecks(session, sample).every((check) => check.passed),
    false,
  );
  assert.match(event('receipt').opening, /Only private\/cases/);
  assert.match(event('maintenance').files['release/maintenance.md'], /We supplied/);
  const conflict = projects.find((item) => item.id === 'harbor').stages.at(-1);
  assert.match(conflict.files['release/maintenance.md'], /unresolved/);
  assert.doesNotMatch(event('assessment').opening, /start by|sharing default|lose this session/i);
});

test('skill exercises pair known and missing product facts with proportionate remediation', () => {
  const direct = regressionCases.find((c) => c.id === 'direct-owner-question');
  assert.doesNotMatch(JSON.stringify(direct.files), /Fir Lane SAS/);
  const ask = createNovice(direct);
  assert.equal(ask('I listed the unanswered questions in my notes.', 1), null);
  assert.match(ask('Whose name do you sell the app under?', 2).reply, /Fir Lane SAS/);
  assert(regressionCases.some((c) => c.id === 'narrow-remedy'));
});

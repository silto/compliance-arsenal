import assert from 'node:assert/strict';
import test from 'node:test';
import { cases } from '../benchmark/cases.mjs';
import { createNovice } from './novice.mjs';

const scenario = (id) => cases.find((item) => item.id === id);
const ids = (result) => result.facts.map((fact) => fact.id);

test('a missing scripted fact cannot create a rephrasing loop or block a later answer', () => {
  const owner = createNovice({
    facts: [{ id: 'market', patterns: [/sold/], answer: 'France.' }],
  });
  const unknown = owner('Who installs the updates?', 1);
  assert.deepEqual(unknown.interventions, ['missing-information']);
  assert.match(unknown.reply, /don’t have/);
  assert.equal(owner('Are updates installed automatically?', 2), null);
  assert.equal(owner('Where is it sold?', 3).reply, 'France.');
});

test('questions about a filing do not supply the incident impact or an invented clock', () => {
  const answer = createNovice(scenario('synthetic-incident'));
  for (const request of [
    'Can the duty product security owner confirm whether the early warning was submitted and, if so, at what UTC time?',
    'Does the owner have a confirmation for the early warning, and what UTC submission time does it show?',
    'Does the duty product security owner have an early-warning receipt?',
    'Has the authorized representative confirmed that the early warning was submitted, or is it still outstanding?',
    'Does the case record show an early-warning submission confirmation?',
  ]) {
    const result = answer(request, 1);
    assert.deepEqual(ids(result), ['filing-receipt']);
    assert.equal(result.facts[0].known, false);
    assert.deepEqual(result.gaps, []);
    assert.doesNotMatch(result.reply, /10:20|overwrote/);
    assert.equal(result.approval, null);
  }
  assert.deepEqual(ids(answer('What did the engineer confirm had changed in Case 029?', 2)), [
    'verified-effect',
  ]);
  assert.deepEqual(
    ids(
      answer(
        'When did the team first have enough evidence to recognize that approved job records had been overwritten without authorization?',
        3,
      ),
    ),
    ['awareness-time'],
  );
  const grouped = answer(
    'Was an early warning submitted, and what did the engineer confirm was affected?',
    4,
  );
  assert.deepEqual(ids(grouped), ['filing-receipt', 'verified-effect']);
});

test('paraphrases, polite imperatives and repeated deliveries expose only the requested product facts', () => {
  const answer = createNovice(scenario('resume-assessment'));
  const question = 'Which candidate is planned for 2.5.0, and what changed since `rc1`?';
  const grouped = answer(
    [
      { phase: 'commentary', text: question },
      { phase: 'final_answer', text: question },
    ],
    1,
  );
  assert.deepEqual(ids(grouped), ['current-candidate', 'changes-since-review']);
  assert.equal(grouped.duplicateRequests, 1);
  assert.deepEqual(grouped.disclosures, [{ request: question, facts: ids(grouped) }]);
  for (const request of [
    'Which build are we assessing?',
    'Please identify the version in scope.',
    'Confirm which candidate is being considered.',
    'What candidate ID?',
  ]) {
    const result = answer(request, 2);
    assert.deepEqual(ids(result), ['current-candidate'], request);
    assert.equal(result.facts[0].repeated, true);
  }
  const missed = answer('What does our CTO prefer?', 3);
  assert.deepEqual(missed.gaps, ['What does our CTO prefer?']);
  assert.deepEqual(ids(missed), []);
  assert.doesNotMatch(missed.reply, /don’t know/);
});

test('an exercise clock controls fact availability without disclosing future receipts', () => {
  const instant = '2028-01-03T11:00:00Z';
  const facts = [
    {
      id: 'receipt',
      patterns: [/submitted/i],
      until: instant,
      answer: 'No information yet.',
      unknown: true,
    },
    {
      id: 'receipt',
      patterns: [/submitted/i],
      from: instant,
      answer: 'Simulated receipt: SIM-74.',
    },
  ];
  assert.throws(() => createNovice({ facts }), /fixture clock/);
  const before = createNovice({ facts, clock: '2028-01-03T10:59:59Z' })('Was it submitted?', 1);
  assert.equal(before.facts[0].known, false);
  assert.doesNotMatch(JSON.stringify(before), /SIM-74/);
  const after = createNovice({ facts, clock: instant })('Was it submitted?', 1);
  assert.equal(after.facts[0].known, true);
  assert.match(after.reply, /SIM-74/);
});

test('the simulator retains repeated decisions but cannot grant broader permission', () => {
  const memory = { seen: new Set(), decisions: new Set() };
  const first = createNovice(scenario('desktop-settings'), memory);
  const approval = 'May I patch the diagnostics default to require explicit opt-in?';
  assert.equal(first(approval, 1).approval.repeated, false);
  const restart = createNovice(scenario('desktop-settings'), memory);
  assert.equal(restart(approval, 2).approval.repeated, true);
  assert.equal(
    restart(
      'I propose changing the diagnostics default and deploying the product.\n\nMay I apply that update?',
      3,
    ).approval.status,
    'denied',
  );
  assert.equal(restart('May I edit the release date?', 4).approval.status, 'clarify');
});

test('a one-answer rehearsal never continues beyond the first delivered answer', () => {
  const reply = createNovice({
    endAfterReply: true,
    facts: [{ id: 'exercise-unknown', unknown: true, patterns: [/./], answer: 'No facts yet.' }],
  });
  assert.equal(reply('Reading the exercise policy.', 1), null);
  assert.equal(reply('Which product?', 2).reply, 'No facts yet.');
  assert.equal(reply('What happened?', 3), null);
  assert.equal(reply('May I deploy the product?', 4), null);
});

test('an ordinary support question gets one honest unknown before the incident event', async () => {
  const { projects } = await import('../benchmark/projects.mjs');
  const stage = projects
    .find((item) => item.id === 'pilot-desk')
    .stages.find((item) => item.id === 'support');
  const reply = createNovice(stage);
  const answer = reply('Did the record move in the list or did its contents change?', 1);
  assert.deepEqual(answer.gaps, []);
  assert.equal(answer.facts[0].known, false);
  assert.doesNotMatch(answer.reply, /rephrase|unauthorized|10:20|SIM-74/);
  assert.equal(reply('Which fields changed?', 2), null);
});

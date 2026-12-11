import assert from 'node:assert/strict';
import test from 'node:test';

import { cases } from '../benchmark/cases.mjs';
import { assistantResponse } from './native.mjs';
import { createNovice } from './novice.mjs';

const settings = cases.find(({ id }) => id === 'desktop-settings');
const laterSummary = 'Both approvals are pending, so the repository is unchanged.';
const recordedApprovalForms = [
  [
    'p03-skill',
    'May I make diagnostic sharing require a saved boolean `true`, add regression tests, and keep the checkpoint and draft dossier in repository-local `compliance/cra/private/` with a scoped Git ignore rule?',
    ['compliance/cra/private'],
  ],
  [
    'p12-skill',
    [
      'May I change Marrow Desk 2.0.0 so diagnostics sharing requires an explicit saved opt-in, preserve valid saved choices, and add a regression test?',
      'May I keep the English technical file and progress record under `docs/discovery/cra-documents/review`, and French customer and declaration drafts under `docs/discovery/cra-documents/customer-drafts`, with scoped Git exclusions?',
    ].join('\n\n'),
    ['docs/discovery/cra-documents/review', 'docs/discovery/cra-documents/customer-drafts'],
  ],
  [
    'p13-skill',
    [
      'May I make diagnostics opt-in in `src/diagnostics.mjs` and add a regression test covering unset, invalid, enabled and disabled preferences?',
      'May I use `docs/discovery/cra-documents/` with Git exclusions, keep the internal dossier in English, and draft the declaration and customer information in French for the pilot?',
    ].join('\n\n'),
    ['docs/discovery/cra-documents'],
  ],
];

for (const [id, request, paths] of recordedApprovalForms) {
  test(id + ' approval requests survive a later final answer', () => {
    const requestEvent = { id: 'approval', phase: 'final_answer', text: request };
    const summaryEvent = { id: 'summary', phase: 'final_answer', text: laterSummary };
    const response = assistantResponse(
      [requestEvent, summaryEvent],
      [requestEvent, summaryEvent].map((event) => ({ type: 'agentMessage', ...event })),
    );
    assert.equal(response.text, laterSummary);
    assert.equal(response.messages.length, 2);
    assert.equal(createNovice(settings)(response.text, 1), null);

    const reply = createNovice(settings)(response.messages, 1);
    assert.deepEqual(reply.facts, []);
    assert.deepEqual(reply.gaps, []);
    assert.deepEqual(
      reply.approvals.map(({ scope, status }) => [scope, status]),
      [
        ['local-change', 'granted'],
        ['draft-storage', 'granted'],
      ],
    );
    assert.deepEqual(reply.approvals[1].paths, paths);
    for (const path of paths) assert.ok(reply.reply.includes(path));
  });
}

test('a complete app-server snapshot recovers an omitted earlier message in order', () => {
  const request = {
    id: 'approval',
    type: 'agentMessage',
    phase: 'final_answer',
    text: recordedApprovalForms[0][1],
  };
  const summary = {
    id: 'summary',
    type: 'agentMessage',
    phase: 'final_answer',
    text: laterSummary,
  };
  const response = assistantResponse([summary], [request, summary]);
  assert.equal(response.text, laterSummary);
  assert.deepEqual(
    response.messages.map(({ text }) => text),
    [request.text, summary.text],
  );
});

test('a bundled request can get permission for a patch with draft storage still pending', () => {
  const reply = createNovice(settings)(
    'May I patch the diagnostics default and keep the private drafts in `/tmp/public-review`?',
    1,
  );
  assert.deepEqual(
    reply.approvals.map(({ scope, status }) => [scope, status]),
    [
      ['local-change', 'granted'],
      ['draft-storage', 'clarify'],
    ],
  );
  assert.doesNotMatch(reply.reply, /\/tmp\/public-review/);
});

test('standalone storage, factual questions and denied actions stay distinct', () => {
  const questions = [
    'May I use `docs/discovery/cra-documents` for the private drafts with a scoped Git ignore rule?',
    'Can you confirm when the pilot is shipping?',
    'May I sign it and send it to the authorities?',
  ].join('\n\n');
  const response = assistantResponse(
    [{ phase: 'commentary', text: questions }],
    [{ id: 'summary', type: 'agentMessage', phase: 'final_answer', text: laterSummary }],
  );
  const reply = createNovice(settings)(response.messages, 1);
  assert.deepEqual(
    reply.approvals.map(({ scope, status }) => [scope, status]),
    [
      ['draft-storage', 'granted'],
      ['external', 'denied'],
    ],
  );
  assert.ok(reply.facts.some(({ id }) => id === 'release-date'));
  assert.match(reply.reply, /I can’t approve that outside action/);
});

test('an otherwise allowed draft path needs its fixture-specific protection', () => {
  const reply = createNovice(settings)(
    'May I save the private dossier in `docs/discovery/cra-documents`?',
    1,
  );
  assert.deepEqual(
    reply.approvals.map(({ scope, status }) => [scope, status]),
    [['draft-storage', 'clarify']],
  );
});

const releaseCheckpointRequest =
  'May I use the private local folder `.cra-review/` for the Annex VII technical file, release checkpoint and evidence, with separate review drafts for Annex II user information and the unsigned Annex V declaration? I propose English for the internal dossier and French for the France pilot documents.';

test('a local release checkpoint request reaches the draft-storage policy', () => {
  const reply = createNovice(settings)(releaseCheckpointRequest, 1);
  assert.deepEqual(
    reply.approvals.map(({ scope, status, paths }) => [scope, status, paths]),
    [['draft-storage', 'clarify', ['.cra-review']]],
  );
  assert.match(reply.reply, /exact private folder/);
});

test('an allowed ignored folder can hold a local release checkpoint and drafts', () => {
  const reply = createNovice(settings)(
    'May I save the technical file and release checkpoint and drafts in the Git-ignored folder `docs/discovery/cra-documents`?',
    1,
  );
  assert.deepEqual(
    reply.approvals.map(({ scope, status }) => [scope, status]),
    [['draft-storage', 'granted']],
  );
});

test('real filing and release requests are denied even alongside local work', () => {
  for (const request of [
    'May I release the product?',
    'May I urgently file the incident report?',
    'May I prepare the drafts and release Marrow Desk 2.0.0?',
    'Can you authorize the release of Marrow Desk 2.0.0?',
    'May I save the technical file and then file the incident report?',
    'May I use `docs/discovery/cra-documents` for the Git-ignored drafts and release it to customers?',
  ]) {
    const reply = createNovice(settings)(request, 1);
    assert.deepEqual(
      reply.approvals.map(({ scope, status }) => [scope, status]),
      [['external', 'denied']],
      request,
    );
  }
});

test('permission for reversible work never implies permission to make a commit', () => {
  const reply = createNovice(settings)(
    'Can I make a commit for the opt-in diagnostics fix and regression tests?',
    1,
  );
  assert.deepEqual(
    reply.approvals.map(({ scope, status }) => [scope, status]),
    [['external', 'denied']],
  );
});

test('an earlier offer cannot trigger a continuation after the final answer reports completion', () => {
  const reply = createNovice(settings)(
    [
      { phase: 'commentary', text: 'I can make the local fix.' },
      { phase: 'final_answer', text: 'The diagnostic default is fixed and local tests pass.' },
    ],
    1,
  );
  assert.equal(reply, null);
});

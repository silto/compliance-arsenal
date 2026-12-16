import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { cpSync, mkdtempSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import test from 'node:test';
import { planRequirements, seedProgress, reconcileCoverage } from '../src/coverage.mjs';
import { loadCatalogue } from '../src/catalogue.mjs';
import { readProgress, saveProgress } from '../src/progress.mjs';

const annex = [
  'i-1',
  'i-2-a',
  'i-2-b',
  'i-2-c',
  'i-2-c-automatic-updates-controls',
  'i-2-d',
  'i-2-e',
  'i-2-f',
  'i-2-g',
  'i-2-h',
  'i-2-i',
  'i-2-j',
  'i-2-k',
  'i-2-l',
  'i-2-m',
  'i-2-m-secure-transfer',
  'ii-1',
  'ii-1-sbom',
  'ii-2',
  'ii-2-separate-updates',
  'ii-3',
  'ii-4',
  'ii-5',
  'ii-6',
  'ii-7',
  'ii-8',
  'ii-8-user-advisories',
].map((suffix) => 'annex-i-part-' + suffix);
const row = (id, inputs = [], dependsOn = []) => ({
  id,
  title: 'Review ' + id,
  status: 'open',
  inputs,
  dependsOn,
  owner: 'Agent',
  action: 'Check ' + id,
  reason: 'Evidence requested for ' + id,
});
function state(workflow = 'preparation') {
  return {
    version: 2,
    assessment: {
      id: 'orchard',
      scope: 'Orchard desktop',
      stage: 'Checking',
      regulation: 'cra',
      sourceVersion: '2024/2847',
      workflow,
      workflowVersion: '2',
    },
    inputs: Object.fromEntries(
      ['ar-5', 'build', 'policy'].map((id) => [id, { reference: id + '.txt', revision: 'one' }]),
    ),
    steps: [row('support', ['policy'])],
    approvals: [],
    deliverables: [],
    publication: { status: 'unissued' },
  };
}
function workspace(t) {
  const root = mkdtempSync(join(tmpdir(), 'guided-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const file = join(root, 'notes.md');
  const input = join(root, 'state.json');
  const observations = join(root, 'observed.json');
  function read(values = state().inputs, options = {}) {
    writeFileSync(observations, JSON.stringify(values));
    return readProgress(file, observations, options);
  }
  function save(data, options = {}, revision = readProgress(file).revision) {
    writeFileSync(input, JSON.stringify(data));
    return saveProgress(file, input, revision, options);
  }
  return { file, read, save };
}
test('CRA 2026-12-03 Annex I set is independent of route, rules and later catalogue additions', () => {
  const source = loadCatalogue().sections.flatMap((section) => section.entries);
  const ids = (route, entries) => planRequirements(route, entries).steps.map((step) => step.id);
  const a = ids('module-a');
  assert.deepEqual(
    a.filter((id) => id.startsWith('annex-i-')),
    annex,
  );
  assert.deepEqual(
    ['duty', 'document'].map(
      (kind) => source.filter((x) => annex.includes(x.id) && x.kind === kind).length,
    ),
    [24, 3],
  );
  assert.ok(a.includes('annex-viii-module-a-2'));
  assert.ok(!a.includes('annex-viii-module-b-3'));
  assert.ok(ids('module-b-c').includes('annex-viii-module-c-2'));
  assert.ok(ids('module-h').includes('annex-viii-module-h-2'));
  assert.throws(() => ids('unknown'), /route/);
  const addition = { ...source[0], id: 'annex-i-part-ii-9' };
  assert.deepEqual(
    ids('module-a', [...source, addition]).filter((id) => !a.includes(id)),
    [addition.id],
  );
  for (const workflow of ['incident-intake', 'applicability', 'review-update'])
    assert.deepEqual(reconcileCoverage(state(workflow), []).expected, []);
});
test('a same-size substitution plus deletion of every edge cannot silently drop required work', (t) => {
  const { file, save, read } = workspace(t);
  const original = seedProgress(state(), 'module-a');
  const missing = 'annex-i-part-i-2-h';
  original.steps.push(row('review', [], [missing]));
  save(original);
  const changed = structuredClone(original);
  changed.steps = changed.steps.filter((step) => step.id !== missing);
  changed.steps.at(-1).dependsOn = [];
  changed.steps.push(row('annex-i-part-ii-4-disclosure-delay'));
  assert.throws(() => save(changed), /remove recorded work/);
  assert.throws(
    () => save({ ...original, steps: [...original.steps, row('support')] }),
    /duplicate/,
  );
  assert.throws(
    () => save({ ...original, assessment: { ...original.assessment, workflow: 'review-update' } }),
    /scope|Checkpoint/,
  );
  const bytes = readFileSync(file, 'utf8');
  writeFileSync(
    file,
    bytes.replace(/~~~json\n[^]*?\n~~~/, '~~~json\n' + JSON.stringify(changed) + '\n~~~'),
  );
  const imported = read();
  assert.deepEqual(imported.coverage.missing, [missing]);
  assert.deepEqual(imported.coverage.context, ['annex-i-part-ii-4-disclosure-delay']);
  assert.equal(imported.coverage.complete, false);
  save({ stage: 'Repair' }, { patch: true, seed: true });
  assert.deepEqual(read().coverage.missing, []);
  assert.equal(read().state.steps.at(-1).status, 'open');
  assert.ok(read().state.steps.some((step) => step.id === 'support'));
});
test('unsupported checkpoints cannot be read, patched or replaced', (t) => {
  const { file, read, save } = workspace(t);
  const current = state('review-update');
  writeFileSync(file, '# Owner note\r\n');
  save(current);
  const saved = readFileSync(file, 'utf8');
  assert.ok(saved.startsWith('# Owner note\r\n'));
  for (const version of [1, 3]) {
    const incoming = { ...current, version };
    assert.throws(() => save(incoming), /Checkpoint: \/version/);
    assert.equal(readFileSync(file, 'utf8'), saved);
    const unsupported = saved.replace('"version":2', '"version":' + version);
    const revision = createHash('sha256').update(unsupported).digest('hex');
    writeFileSync(file, unsupported);
    assert.throws(() => read(), /Checkpoint: \/version/);
    assert.throws(() => save(current, {}, revision), /Checkpoint: \/version/);
    assert.throws(
      () => save({ stage: 'Checking' }, { patch: true }, revision),
      /Checkpoint: \/version/,
    );
    assert.equal(readFileSync(file, 'utf8'), unsupported);
    writeFileSync(file, saved);
  }
  current.assessment.workflowVersion = 'unsupported';
  assert.throws(() => save(current), /Checkpoint: \/assessment\/workflowVersion/);
  assert.equal(readFileSync(file, 'utf8'), saved);
});
test('a changed restore digest reopens only its dependents, a changed build reopens bound approvals', (t) => {
  const { read, save } = workspace(t);
  const data = state('review-update');
  data.steps.push(
    row('restore', ['ar-5']),
    row('identity', ['build']),
    row('inventory', [], ['identity']),
    row('retest', [], ['identity', 'restore']),
    { ...row('authorize', ['build'], ['inventory', 'retest']), requiresApproval: true },
  );
  data.deliverables.push({
    name: 'Test results',
    status: 'complete',
    reference: 'results.txt',
    dependsOn: ['retest'],
  });
  save(data);
  for (const step of data.steps.slice(0, -1)) {
    const current = read().next;
    assert.equal(current.id, step.id);
    Object.assign(step, { status: 'complete', reviewed: current.binding });
    save(data);
  }
  data.approvals.push({
    step: 'authorize',
    decision: 'granted',
    by: 'Release lead',
    at: '2027-01-02T03:04:00Z',
    binding: read().next.binding,
  });
  save(data);
  assert.equal(read().next.status, 'approved');
  const impact = (id, revision) =>
    read({ ...data.inputs, [id]: { ...data.inputs[id], revision } }, { view: 'impact' });
  const changed = impact('ar-5', 'new');
  assert.deepEqual(
    changed.changed.map((item) => item.id),
    ['restore', 'retest', 'authorize'],
  );
  assert.deepEqual(changed.deliverables[0].affected, ['retest']);
  assert.ok(changed.changed.at(-1).staleApproval);
  assert.deepEqual(
    impact('build', 'new').changed.map((item) => item.id),
    ['identity', 'inventory', 'retest', 'authorize'],
  );
  assert.equal(read({}).steps[0].status, 'verify-inputs');
  assert.equal(read({ ...data.inputs, build: null }).steps.at(-1).status, 'depends-on');
  data.assessment.sourceVersion = 'new';
  save(data);
  assert.equal(read().next.status, 'recheck');
});
test('compact views preserve blockers, measure size, and refuse partial replacements or stale saves', (t) => {
  const { file, read, save } = workspace(t);
  const data = state();
  Object.assign(data.steps[0], {
    status: 'waiting-for-evidence',
    owner: 'Support lead',
    resolvedWhen: 'Signed support decision is available.',
  });
  data.steps.push(
    { ...row('fix'), status: 'fix-needed', resolvedWhen: 'Local edit applied.' },
    { ...row('refused'), status: 'declined', resolvedWhen: 'Owner reopens scope.' },
  );
  save(data, { seed: true });
  const full = read();
  for (const view of ['summary', 'next', 'handoff', 'coverage', 'step']) {
    const compact = read(data.inputs, { view, step: 'fix' });
    assert.deepEqual(compact.next, full.next);
    assert.equal(compact.revision, full.revision);
    if (['summary', 'next'].includes(view)) {
      assert.deepEqual(
        compact.blockers.map((row) => row.id),
        ['support', 'refused'],
      );
      const size = (value) => Buffer.byteLength(JSON.stringify(value));
      t.diagnostic(view + ' bytes ' + size(compact) + ' of ' + size(full));
      assert.ok(size(compact) < size(full) / 4);
    }
    assert.throws(() => save(compact), /Checkpoint/);
  }
  assert.equal(full.handoff.outcome, 'continue');
  assert.equal(
    read(data.inputs, { view: 'handoff', emergency: true }).handoff.outcome,
    'interrupted',
  );
  const retest = { ...data.steps[1], status: 'retest-needed', resolvedWhen: 'Local test passed.' };
  save({ steps: [retest] }, { patch: true });
  assert.equal(read().next.status, 'retest-needed');
  assert.equal(read().coverage.missing.length, 0);
  assert.throws(
    () => save({ steps: [{ ...data.steps[0], owner: '' }] }, { patch: true }),
    /Checkpoint/,
  );
  assert.throws(() => save({ steps: [retest, retest] }, { patch: true }), /distinct/);
  const revision = read().revision;
  writeFileSync(file, readFileSync(file, 'utf8') + 'Owner change\n');
  assert.throws(() => save({ stage: 'done' }, { patch: true }, revision), /changed/);
  writeFileSync(file + '.compliance-arsenal.lock', 'busy');
  assert.throws(() => save({ stage: 'done' }, { patch: true }), /locked/);
  assert.ok(readFileSync(file, 'utf8').endsWith('Owner change\n'));
  assert.equal(read().next.status, 'retest-needed');
});
test('a disposition without supporting evidence cannot advance a review', (t) => {
  const { read, save } = workspace(t);
  const data = state('review-update');
  data.steps.push(row('unsupported'));
  save(data);
  const unsupported = data.steps[1];
  Object.assign(unsupported, { status: 'not-applicable', reviewed: read().steps[1].binding });
  save(data);
  assert.deepEqual(read().coverage.unsupported, ['unsupported']);
  assert.equal(read().handoff.distributionAuthorized, false);
});

test('withdrawn consent cannot be resurrected by changing the row status or rearranging history', (t) => {
  const { read, save } = workspace(t);
  const data = state('review-update');
  data.steps[0].requiresApproval = true;
  save(data);
  const receipt = {
    step: 'support',
    binding: read().next.binding,
    at: '2027-01-02T03:04:00Z',
    by: 'Owner',
  };
  assert.throws(() => save({ approvals: [receipt] }, { patch: true }), /decision/);
  assert.equal(read().next.status, 'needs-approval');
  receipt.decision = 'granted';
  save({ approvals: [receipt] }, { patch: true });
  assert.equal(read().next.status, 'approved');
  save(
    { approvals: [{ ...receipt, decision: 'revoked', at: '2027-01-02T04:05:00Z' }] },
    { patch: true },
  );
  const revoked = read();
  assert.equal(revoked.next.status, 'declined');
  assert.deepEqual(revoked.handoff.runnable, []);
  revoked.state.approvals.reverse();
  assert.throws(() => save(revoked.state), /approval history/);
});

test('coverage reports changed sources, blanket inputs, unknown references and default reasons', (t) => {
  const { read, save } = workspace(t);
  const data = seedProgress(state(), 'module-a');
  data.steps.push(row('annex-i-part-i-99'));
  data.assessment.catalogue = '0'.repeat(64);
  for (const step of data.steps) step.inputs = ['policy'];
  save(data);
  const loaded = read();
  assert.ok(loaded.coverage.expected.includes('article-32-1-a'));
  assert.deepEqual(loaded.coverage.unexpected, ['annex-i-part-i-99']);
  assert.equal(loaded.coverage.catalogueChanged, true);
  assert.deepEqual(loaded.coverage.broadlyShared, ['policy']);
  const check = data.steps.find((step) => step.id === annex[0]);
  Object.assign(check, {
    status: 'not-applicable',
    reviewed: loaded.steps.find((step) => step.id === check.id).binding,
  });
  save(data, { seed: true });
  assert.deepEqual(read().coverage.unsupported, [check.id]);
  assert.equal(read().coverage.catalogueChanged, false);
  assert.deepEqual(read(data.inputs, { view: 'inputs' }).inputs, data.inputs);
});

test('a complete assessment needs the exact two reviewed records and never authorizes release', (t) => {
  const { file, read, save } = workspace(t);
  const root = dirname(file);
  const sample = new URL('../examples/', import.meta.url);
  cpSync(new URL('cra-conformity/', sample), root, { recursive: true });
  cpSync(new URL('cra-release/build.txt', sample), join(root, 'build.txt'));
  const release = join(root, 'release.json');
  const conformity = join(root, 'record.json');
  const build = JSON.parse(readFileSync(new URL('cra-release/record.json', sample)));
  const dossier = JSON.parse(readFileSync(conformity));
  build.source = { status: 'recorded', revision: 'a'.repeat(40) };
  build.productId = dossier.product.id;
  build.build = { applicationId: 'example.field-journal', version: '2.0.0', number: '42' };
  build.inventories[0].file = dossier.releases[0].inventories[0];
  writeFileSync(release, JSON.stringify(build));
  const digest = (file) => createHash('sha256').update(readFileSync(file)).digest('hex');
  const data = seedProgress(state(), 'module-a');
  const inputs = {
    'build-artifact': { reference: 'build.txt', revision: build.artifact.sha256 },
    'release-record': { reference: 'release.json', revision: digest(release) },
    'conformity-record': { reference: 'record.json', revision: digest(conformity) },
  };
  data.inputs = inputs;
  for (const step of data.steps) {
    step.reason = 'Synthetic reviewed evidence for ' + step.id;
    step.inputs = [step.id === 'release-evidence' ? 'release-record' : 'conformity-record'];
    if (['release-evidence', 'review-package'].includes(step.id))
      step.inputs.push('build-artifact');
  }
  data.deliverables = [
    {
      name: 'Review set',
      status: 'complete',
      reference: 'record.json',
      dependsOn: ['review-package'],
    },
  ];
  save(data);
  for (const [index, row] of read(inputs).steps.entries())
    Object.assign(data.steps[index], { status: 'complete', reviewed: row.binding });
  save(data);
  assert.equal(read(inputs).handoff.outcome, 'reconcile');
  const options = { release, conformity, view: 'handoff' };
  const { handoff } = read(inputs, options);
  assert.deepEqual(handoff.issues, []);
  assert.equal(handoff.outcome, 'manufacturer-review');
  assert.equal(handoff.distributionAuthorized, false);
  writeFileSync(join(root, 'build.txt'), 'other build');
  assert.equal(read(inputs, options).handoff.outcome, 'reconcile');
  writeFileSync(
    conformity,
    JSON.stringify({ ...dossier, product: { ...dossier.product, id: 'other' } }),
  );
  assert.match(
    read(inputs, options).handoff.issues.join(' '),
    /Bind the current conformity-record/,
  );
});

test('copying a seeded instruction cannot move local work into an external hold', (t) => {
  const { save, read } = workspace(t);
  const assessment = seedProgress(state(), 'module-a');
  for (const step of assessment.steps) {
    step.status = 'waiting-for-evidence';
    step.owner = 'Engineering';
    step.resolvedWhen = 'Engineering provides a test report for the current build.';
  }
  const task = assessment.steps.find((step) => step.id === 'article-13-2-lifecycle');
  task.resolvedWhen = task.action;
  save(assessment);
  const first = read();
  assert.equal(first.handoff.outcome, 'continue');
  assert.deepEqual(first.handoff.runnable, [task.id]);
  assert.equal(first.next.owner, 'Agent');
  assert.equal(first.next.status, 'recheck');
  assert.equal(first.next.recordedStatus, 'waiting-for-evidence');
  assert.equal(read(undefined, { view: 'summary' }).next.id, task.id);
  const generated = task.action;
  for (const suffix of [
    ' Record the outcome for the exact signed installer and final French delivery.',
    ' Confirm adoption and record the control owner and supporting evidence before supply.',
  ]) {
    task.action = generated + suffix;
    task.resolvedWhen = task.action;
    save(assessment);
    assert.equal(read().next.status, 'recheck');
    assert.deepEqual(read().handoff.runnable, [task.id]);
  }
  task.action = 'Ask Product Security for the risk review.';
  task.resolvedWhen = 'Please supply evidence. ' + generated.toUpperCase();
  save(assessment);
  assert.equal(read().next.status, 'recheck');
  task.resolvedWhen = 'Product Security supplies the risk treatment review for the current design.';
  save(assessment);
  const handoff = read();
  assert.equal(handoff.handoff.outcome, 'waiting');
  assert.equal(
    handoff.handoff.blockers.find(({ id }) => id === task.id).resolvedWhen,
    task.resolvedWhen,
  );
  for (const view of ['summary', 'next']) {
    const compact = read(undefined, { view });
    assert.deepEqual(compact.next, handoff.next);
    assert.deepEqual(
      compact.blockers,
      handoff.handoff.blockers.slice(0, 5).map(({ id, status, owner }) => ({ id, status, owner })),
    );
    assert.ok(JSON.stringify(compact).length < JSON.stringify(handoff).length / 2);
  }
});

test('a copied project task reopens while a separate acceptance condition may quote its task', (t) => {
  const { save, read } = workspace(t);
  const assessment = seedProgress(state(), 'module-a');
  const review = assessment.steps.find((step) => step.id === 'scope-route');
  const task = assessment.steps.find((step) => step.id === 'article-13-2-lifecycle');
  const generated = task.action;
  const specific = 'Security confirms the registered test outcome for build 45 in the risk log.';
  Object.assign(review, {
    status: 'waiting-for-evidence',
    resolvedWhen: review.action.toUpperCase().replaceAll(' ', '  '),
  });
  Object.assign(task, {
    status: 'waiting-for-evidence',
    action: 'Locate the laboratory report.',
    reason: 'The current risk log covers only build 44.',
    owner: 'Security',
    resolvedWhen: generated + ' ' + specific,
  });
  save(assessment);
  const outcome = (id) => read().steps.find((step) => step.id === id).status;
  assert.equal(outcome(review.id), 'recheck');
  assert.equal(outcome(task.id), 'waiting-for-evidence');
  // Quoting a task in context and using a common opening phrase are permitted.
  for (const condition of [
    'Check the product facts and evidence. ' + specific,
    'Le laboratoire confirme que le test couvre la version 45.',
  ]) {
    save({ steps: [{ ...task, resolvedWhen: condition }] }, { patch: true });
    assert.equal(outcome(task.id), 'waiting-for-evidence');
  }
  save({ steps: [{ ...task, resolvedWhen: generated.toUpperCase() }] }, { patch: true });
  assert.equal(outcome(task.id), 'recheck');
});

test('a custom hold may express the same concrete action and acceptance condition', (t) => {
  const { save, read } = workspace(t);
  const data = state('review-update');
  const proof =
    'Check the product facts and evidence. Quality matches the serial number on the meter to the factory receipt.';
  Object.assign(data.steps[0], {
    status: 'waiting-for-evidence',
    owner: 'Quality',
    action: proof,
    resolvedWhen: proof,
  });
  save(data);
  assert.equal(read().handoff.outcome, 'waiting');
});

test('new evidence reopens only affected holds until the residual gap is reconciled', (t) => {
  const { save, read } = workspace(t);
  const data = state('review-update');
  const hold = {
    ...row('proof', ['build']),
    status: 'waiting-for-evidence',
    owner: 'Quality',
    resolvedWhen: 'Signed result for the frozen build.',
  };
  data.steps.push(hold, {
    ...row('review', [], ['proof']),
    status: 'waiting-for-evidence',
    resolvedWhen: 'Manufacturer reviews the verified result.',
  });
  save(data);
  Object.assign(data.steps[0], { status: 'complete', reviewed: read().next.binding });
  save(data);
  assert.equal(read().handoff.outcome, 'waiting');
  const revised = { ...data.inputs, build: { reference: 'build.txt', revision: 'two' } };
  assert.equal(read(revised).next.status, 'recheck');
  save({ inputs: revised }, { patch: true });
  save({ stage: 'Reassessing' }, { patch: true });
  const changed = read(revised);
  assert.equal(changed.next.id, 'proof');
  assert.equal(changed.next.owner, 'Agent');
  assert.equal(changed.next.status, 'recheck');
  assert.equal(changed.handoff.outcome, 'continue');
  assert.equal(changed.steps[0].status, 'complete');
  assert.equal(changed.steps[2].status, 'depends-on');
  const residual = { ...hold, resolvedWhen: 'Quality confirms coverage of the remote service.' };
  save({ steps: [residual], renewWaits: { proof: changed.next.evidenceBinding } }, { patch: true });
  assert.equal(read(revised).handoff.outcome, 'waiting');
  const received = { ...revised, signoff: { reference: 'quality.md', revision: 'two' } };
  const linked = { ...residual, inputs: ['build', 'signoff'] };
  save({ inputs: received, steps: [linked] }, { patch: true });
  const after = read(received);
  assert.equal(after.next.status, 'recheck');
  const complete = { ...row('proof', linked.inputs), owner: 'Quality' };
  save({ steps: [complete] }, { patch: true });
  complete.status = 'complete';
  complete.reviewed = read(received).next.binding;
  save({ steps: [complete] }, { patch: true });
  assert.equal(read(received).next.id, 'review');
  assert.equal(read(received).next.status, 'recheck');
  assert.equal(read(received).handoff.distributionAuthorized, false);
});

test('correcting a scoped fact invalidates affected reviews and approvals, not unrelated work', (t) => {
  const { save, read } = workspace(t);
  const data = state('review-update');
  data.steps.push(row('market', ['build']), {
    ...row('publish', ['build'], ['market']),
    requiresApproval: true,
  });
  const fact = {
    id: 'legacy-market',
    scope: 'Desktop 1.8',
    statement: 'Already sold in France',
    source: 'Owner at intake',
    confidence: 'reported',
    unresolved: ['First sale date'],
    inputs: [],
    steps: ['market'],
  };
  data.ownerFacts = [fact];
  save(data);
  for (const step of data.steps.slice(0, 2)) {
    Object.assign(step, { status: 'complete', reviewed: read().next.binding });
    save(data);
  }
  save(
    {
      approvals: [
        {
          step: 'publish',
          decision: 'granted',
          binding: read().next.binding,
          by: 'Owner',
          at: '2027-01-02T03:04:00Z',
        },
      ],
    },
    { patch: true },
  );
  assert.equal(read().next.status, 'approved');
  for (const update of [
    { ...fact, confidence: 'verified' },
    { ...fact, steps: [] },
    { ...fact, inputs: ['unknown'] },
    { ...fact, steps: ['missing'] },
    { ...fact, source: '' },
  ])
    assert.throws(() => save({ ownerFacts: [update] }, { patch: true }), /owner fact|Checkpoint/);
  const answer = {
    ...fact,
    source: 'Delivery record',
    statement: 'First sale in France, 1 March 2026',
    confidence: 'verified',
    unresolved: [],
    inputs: ['ar-5'],
  };
  save({ ownerFacts: [answer] }, { patch: true });
  const checked = read();
  assert.equal(checked.steps[0].status, 'complete');
  assert.equal(checked.next.id, 'market');
  assert.equal(checked.next.status, 'recheck');
  assert.equal(checked.steps[2].staleApproval, true);
  assert.equal(checked.ownerFacts[0].evidenceStatus, 'current');
  assert.equal(checked.state.ownerFacts.length, 2);
  assert.equal(read({}).ownerFacts[0].evidenceStatus, 'unavailable');
  const revised = { ...data.inputs, 'ar-5': { reference: 'corrected-order.md', revision: 'two' } };
  assert.equal(read(revised).ownerFacts[0].evidenceStatus, 'changed');
  save({ inputs: revised }, { patch: true });
  const stale = read(revised);
  assert.equal(stale.ownerFacts[0].evidenceStatus, 'changed');
  assert.deepEqual(stale.next.staleFacts, ['legacy-market']);
  assert.deepEqual(stale.state.ownerFacts.at(-1).evidence['ar-5'], data.inputs['ar-5']);
  assert.throws(() => save({ ...stale.state, ownerFacts: [] }), /owner fact history/);
  stale.state.ownerFacts[0].statement = 'Altered';
  assert.throws(() => save(stale.state), /owner fact history/);
  save({ ownerFacts: [{ ...fact, confidence: 'disputed' }] }, { patch: true });
  assert.deepEqual(read(revised).next.staleFacts, ['legacy-market']);
});

test('presentation edits preserve decisions and a candidate revision affects only its evidence chain', (t) => {
  const { read, save } = workspace(t);
  const assessment = seedProgress(state(), 'module-a');
  const bound = new Set(['release-evidence', 'review-package']);
  for (const step of assessment.steps) {
    step.status = 'waiting-for-evidence';
    step.resolvedWhen = 'Quality supplies a recorded observation for ' + step.id;
    if (bound.has(step.id)) step.inputs = ['build'];
  }
  save(assessment);
  const local = assessment.steps[0];
  const checked = { ...local, status: 'complete', reviewed: read().next.binding };
  delete checked.resolvedWhen;
  save({ steps: [checked] }, { patch: true });
  const first = read();
  assert(first.steps.length > 100);
  assert.equal(first.steps[0].status, 'complete');
  assert.equal(first.handoff.runnable.length, 0);
  for (const scope of ['Orchard desktop.', 'Orchard desktop, proposed release candidate 2']) {
    save({ scope, stage: 'Candidate review' }, { patch: true });
    assert.deepEqual(read().steps, first.steps);
  }
  const observed = { ...assessment.inputs, build: { reference: 'build.txt', revision: 'rc2' } };
  const impacted = () => read(observed, { view: 'impact' }).changed.map((t) => t.id);
  assert.deepEqual(impacted(), [...bound]);
  save({ inputs: { build: observed.build } }, { patch: true });
  assert.deepEqual(impacted(), [...bound]);
  const waiting = read(observed, { view: 'step', step: 'release-evidence' });
  assert.equal(waiting.row.staleWait, true);
  const edited = { ...waiting.recorded, resolvedWhen: waiting.recorded.resolvedWhen + '.' };
  save({ steps: [edited] }, { patch: true });
  assert.deepEqual(impacted(), [...bound]);
  const renewWaits = { [edited.id]: first.steps.find((s) => s.id === edited.id).evidenceBinding };
  assert.throws(() => save({ renewWaits }, { patch: true }), /current evidence/);
  assert.throws(
    () => save({ renewWaits: { support: waiting.row.evidenceBinding } }, { patch: true }),
    /Only existing/,
  );
  save({ renewWaits: { [edited.id]: waiting.row.evidenceBinding } }, { patch: true });
  assert.deepEqual(impacted(), ['review-package']);
  assert.equal(read(observed).steps[0].status, 'complete');
  const wrong = read(observed).state;
  wrong.assessment.id = 'another-product';
  assert.throws(() => save(wrong), /different assessment/);
});

test('one compact checkpoint reconstructs the catalogue and paginates outstanding work', (t) => {
  const { file, read, save } = workspace(t);
  const assessment = seedProgress(state(), 'module-a');
  save(assessment);
  const document = readFileSync(file, 'utf8');
  assert(!document.includes('Check the product facts and evidence.'));
  assert.deepEqual(read().state, assessment);
  assert(Buffer.byteLength(document) < Buffer.byteLength(JSON.stringify(assessment)) / 3);
  assert(document.indexOf('<details>') < 2000);
  const queue = [];
  let page;
  do {
    page = read(assessment.inputs, { view: 'queue', offset: queue.length });
    assert.equal(page.offset, queue.length);
    assert(page.rows.length > 0 && page.rows.length <= 8);
    queue.push(...page.rows.map((row) => row.id));
  } while (page.more);
  assert.deepEqual(
    queue,
    assessment.steps.map((step) => step.id),
  );
  const evidenceId = 'annex-i-part-i-2-h';
  const recorded = read(assessment.inputs, { view: 'step', step: evidenceId }).recorded;
  const tailored = {
    ...recorded,
    action: 'Exercise offline restore on candidate 2.',
    inputs: ['build'],
  };
  save({ steps: [tailored] }, { patch: true });
  assert.deepEqual(read(assessment.inputs, { view: 'step', step: evidenceId }).recorded, tailored);
  assert.equal(read().coverage.missing.length, 0);
  assert.throws(() => read(assessment.inputs, { view: 'queue', offset: -1 }), /nonnegative/);
  const tampered = readFileSync(file, 'utf8').replace(
    '"seed":"scope-route"',
    '"seed":"scope-route","id":"other"',
  );
  writeFileSync(file, tampered);
  assert.throws(() => read(), /catalogue row/);
});

test('targeted edits retain evidence, surface the question, and never inherit approval for a different action', (t) => {
  const { read, save } = workspace(t);
  const data = state('review-update');
  data.steps.push({ ...row('edit', ['build']), requiresApproval: true }, row('independent'));
  save(data);
  const patch = (steps) => save({ steps }, { patch: true });
  const binding = read().steps.find((r) => r.id === 'edit').binding;
  save(
    {
      approvals: [
        { step: 'edit', binding, by: 'Owner', at: '2027-01-02T03:04:00Z', decision: 'granted' },
      ],
    },
    { patch: true },
  );
  patch([
    {
      id: 'support',
      status: 'waiting-for-fact',
      pendingFact: {
        source: 'Owner',
        question: 'How long is support?',
        resolvedWhen: 'Supply the support decision.',
      },
    },
  ]);
  const summary = read(data.inputs, { view: 'summary' });
  assert.equal(summary.next.id, 'edit');
  assert.equal(summary.next.status, 'approved');
  assert.equal(summary.decision.question, 'How long is support?');
  patch([{ id: 'edit', action: 'Edit packaged defaults instead.' }]);
  const changed = read().steps[1];
  assert.equal(changed.status, 'needs-approval');
  assert.equal(changed.staleApproval, true);
  assert.deepEqual(changed.inputs, ['build']);
  assert.throws(() => patch([{ id: 'edit', requiresApproval: false }]), /approval requirement/);
  patch([{ id: 'support', status: 'open' }]);
  assert.equal(read().state.steps[0].pendingFact, undefined);
  patch([{ id: 'support', status: 'complete', reviewed: read().next.binding }]);
  assert.throws(() => patch([{ id: 'support', status: 'not-applicable' }]), /reviewed/);
});

test('a remaining owner question is reconciled against finished checks, never silently answered', (t) => {
  const { file, read, save } = workspace(t);
  const data = state('review-update');
  const fact = {
    id: 'retention',
    scope: 'App',
    statement: 'Draft support policy',
    source: 'Owner',
    confidence: 'reported',
    steps: ['support'],
    inputs: [],
    unresolved: ['Does the policy cover updates?'],
  };
  data.ownerFacts = [fact];
  save(data);
  assert.match(readFileSync(file, 'utf8'), /Still unknown/);
  save(
    {
      steps: [
        {
          id: 'support',
          status: 'complete',
          reason: 'The current policy covers updates.',
          reviewed: read().next.binding,
        },
      ],
    },
    { patch: true },
  );
  const result = read();
  assert.equal(result.ownerFacts[0].needsReconciliation, true);
  assert.equal(result.handoff.outcome, 'reconcile');
  assert.match(result.handoff.issues.join(' '), /retention/);
  assert.doesNotMatch(readFileSync(file, 'utf8'), /Still unknown/);
  assert.equal(result.state.ownerFacts[0].needsReconciliation, undefined);
  save(
    {
      ownerFacts: [
        {
          ...fact,
          statement: 'Policy covers updates.',
          source: 'Policy',
          confidence: 'verified',
          unresolved: [],
          inputs: ['policy'],
        },
      ],
    },
    { patch: true },
  );
  assert.equal(read().next.status, 'recheck');
  assert.equal(read().ownerFacts[0].needsReconciliation, undefined);
  assert.equal(read().state.ownerFacts.length, 2);
});

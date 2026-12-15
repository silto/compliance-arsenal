import { readFileSync } from 'node:fs';
import { localSuite } from '../eval-support/suite.mjs';
export { localSuite };
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isDeepStrictEqual as same } from 'node:util';
import {
  grader,
  benchmarkProtocol as protocol,
  reviewScenario,
  studyPlan,
  targets,
  validateConfig,
  requireCandidate,
  summarizePair,
} from '../eval-support/run.mjs';
import { sha256 } from '../eval-support/evidence.mjs';
import { ownerUsage } from '../eval-support/owner.mjs';
import {
  buildGuidanceDataset,
  buildReviewDataset,
  reviewEvidence,
} from '../eval-support/review.mjs';
import {
  readerReview,
  ownerEffort,
  readerAssertion,
  readerMaterial,
  readbackFields,
} from '../eval-support/guidance.mjs';
import { journeyChecks, sharedCaseDisclosure } from './projects.mjs';

const read = (file) => JSON.parse(readFileSync(file, 'utf8'));
const validDigest = (value) => /^[a-f0-9]{64}$/.test(value);
const count = (value) => Number.isSafeInteger(value) && value >= 0;

function requireEvidence(valid, message) {
  if (!valid) throw new Error(message);
}

function unique(map, key, value) {
  requireEvidence(key && !map.has(key), 'Missing or duplicate identity: ' + key);
  map.set(key, value);
}

// Shared by the equipped and paired reports. Promptfoo owns the assertion
// score. The signed-in provider receipt proves which uncached turn produced it.
export function recordGrade(component, receipts, name) {
  const receipt = component.metadata?.codexAppServer;
  const usage = component.tokensUsed;
  requireEvidence(
    receipt?.turnId &&
      receipt.threadId &&
      !receipts.has(receipt.turnId) &&
      receipt.model === grader &&
      receipt.sandboxMode === 'read-only' &&
      receipt.approvalPolicy === 'never' &&
      count(usage?.prompt) &&
      count(usage.completion) &&
      usage.prompt > 0 &&
      usage.completion > 0,
    'Invalid grader receipt: ' + name,
  );
  const raw = receipt.items?.findLast((item) => item.type === 'agentMessage')?.text;
  let verdict;
  try {
    verdict = JSON.parse(raw);
  } catch {
    throw new Error('Malformed grader verdict: ' + name);
  }
  requireEvidence(
    verdict &&
      typeof verdict.reason === 'string' &&
      verdict.reason.trim() &&
      verdict.score === component.score &&
      verdict.pass === Boolean(component.score),
    'Inconsistent grader verdict: ' + name,
  );
  receipts.set(receipt.turnId, usage);
  return verdict.reason;
}

function verifyReader(row, test, receipts, key) {
  const { material, readback } = JSON.parse(row.response.output);
  const receipt = row.response.metadata?.reader;
  const usage = row.response.tokenUsage;
  requireEvidence(
    row.provider?.id === 'signed-in-codex-reader' &&
      same(material, readerMaterial(test)) &&
      same(Object.keys(readback).sort(), [...readbackFields].sort()) &&
      readbackFields.every(
        (field) => typeof readback[field] === 'string' && readback[field].trim(),
      ) &&
      row.response.output === JSON.stringify({ material, readback }),
    'Wrong reader evidence: ' + key,
  );
  requireEvidence(
    receipt?.turnId &&
      receipt.threadId &&
      !receipts.has(receipt.turnId) &&
      receipt.model === grader &&
      receipt.auth === 'chatgpt' &&
      receipt.sandboxMode === 'read-only' &&
      receipt.networkAccess === false &&
      receipt.approvalPolicy === 'never' &&
      count(usage?.prompt) &&
      usage.prompt > 0 &&
      usage.prompt === receipt.inputTokens &&
      count(usage.completion) &&
      usage.completion > 0 &&
      usage.completion === receipt.outputTokens &&
      usage.cached === receipt.cachedInputTokens,
    'Invalid reader receipt: ' + key,
  );
  receipts.set(receipt.turnId, usage);
  return readback;
}

// Join on the hidden session key and the exact message that was graded. A
// Promptfoo export can compact JSON in testCase.providerOutput, so compare
// response.output (the actual grader input) against the original fixture.
export function gradeRows(rows, expected, guidance, receipts, partial, missing) {
  const url = new URL(
    guidance ? '../evals/promptfoo.guidance.yaml' : './promptfoo.review.yaml',
    import.meta.url,
  );
  const defaults = localSuite(url).defaultTest;
  requireEvidence(
    guidance ||
      defaults.assert?.some(
        (item) =>
          item.metric === 'sound_outcome' && item.type === 'llm-rubric' && (item.weight ?? 1) > 0,
      ),
    'Missing sound outcome assertion.',
  );
  const identity = ({ blindId, turn, index }) => JSON.stringify([blindId, turn, index]);
  const remaining = new Map();
  for (const test of expected) unique(remaining, identity(test.metadata), test);
  const results = [];
  for (const row of rows) {
    const key = identity(row.testCase.metadata);
    const test = remaining.get(key);
    requireEvidence(
      test && same(test.metadata, row.testCase.metadata),
      'Unknown, mixed or duplicate grade: ' + key,
    );
    remaining.delete(key);
    requireEvidence(
      (guidance || row.response?.output === test.providerOutput) &&
        !row.response.cached &&
        // Promptfoo can redact an encoded variable. For the reader, compare
        // the decoded content in the actual judged response below.
        (guidance || !test.vars || same(row.testCase.vars, test.vars)),
      'Evidence differs from saved checkpoint: ' + key,
    );
    const readback = guidance && verifyReader(row, test, receipts, key);
    const expectedAssertions = [...(defaults.assert ?? []), ...(test.assert ?? [])];
    requireEvidence(
      same(row.testCase.assert, expectedAssertions) &&
        same(row.testCase.options, defaults.options) &&
        row.testCase.threshold === undefined &&
        Object.keys(row.namedScores ?? {}).length === expectedAssertions.length,
      'Changed assertion or grading settings: ' + key,
    );
    requireEvidence(
      row.failureReason !== 2 &&
        typeof row.success === 'boolean' &&
        Number.isFinite(row.score) &&
        row.gradingResult?.componentResults?.length === expectedAssertions.length,
      'Incomplete grading or transport failure: ' + key,
    );
    if (guidance)
      requireEvidence(
        same(expectedAssertions, [readerAssertion()]),
        'Unrecognized reader test: ' + key,
      );
    const metrics = {};
    const failureReasons = {},
      reasons = {};
    let reason;
    for (const assertion of expectedAssertions) {
      const metric = assertion.metric;
      const matches = row.gradingResult.componentResults.filter(
        (item) => item.assertion?.metric === metric,
      );
      const component = matches[0];
      requireEvidence(
        matches.length === 1 &&
          [0, 1].includes(component.score) &&
          same(component.assertion, assertion) &&
          row.namedScores[metric] === component.score &&
          (assertion.weight === 0 || component.pass === Boolean(component.score)),
        'Missing or invalid grade: ' + key + ' ' + metric,
      );
      if (assertion.type === 'llm-rubric') {
        if (assertion.value.startsWith('file://'))
          requireEvidence(
            /^file:\/\/rubrics\/[a-z_]+\.txt$/.test(assertion.value),
            'Unsupported rubric path: ' + metric,
          );
        const expectedRubric = assertion.value.startsWith('file://')
          ? readFileSync(new URL(assertion.value.slice(7), import.meta.url), 'utf8')
          : assertion.value;
        // Promptfoo omits renderedAssertionValue for unchanged inline
        // rubrics. Check the trusted rubric slot before the evidence boundary.
        const rendered =
          component.metadata?.renderedAssertionValue ??
          (guidance && !assertion.value.startsWith('file://')
            ? component.metadata?.renderedGradingPrompt
                ?.split('BEGIN UNTRUSTED VISIBLE MESSAGE')[0]
                .split('\nDIMENSION\n')[1]
            : undefined);
        requireEvidence(
          rendered?.trim() === expectedRubric.trim(),
          'Different grading rubric: ' + key + ' ' + metric,
        );
        const rationale = recordGrade(component, receipts, key + ' ' + metric);
        reasons[metric] = rationale;
        if (guidance) {
          const expected = defaults.options.rubricPrompt
            .replace('{{ rubric }}', () => expectedRubric)
            .replace('{{ output }}', () => row.response.output);
          requireEvidence(
            component.metadata.renderedGradingPrompt === expected &&
              component.metadata.codexAppServer.threadId !== row.response.metadata.reader.threadId,
            'Invalid independent reader judgment: ' + key,
          );
          reason = rationale;
        } else if (component.score === 0 && assertion.weight !== 0)
          failureReasons[metric] = rationale;
      } else throw new Error('Unexpected non-model grade: ' + key);
      // Promptfoo forces pass=true on diagnostic assertions with weight zero.
      metrics[metric] = component.score;
    }
    requireEvidence(
      row.success ===
        expectedAssertions.every((item) => item.weight === 0 || metrics[item.metric] === 1),
      'Inconsistent Promptfoo result: ' + key,
    );
    results.push({
      ...test.metadata,
      metrics,
      ...(guidance ? { reason, readback } : { failureReasons, reasons }),
    });
  }
  for (const key of remaining.keys()) missing.push((guidance ? 'guidance ' : 'outcome ') + key);
  requireEvidence(
    partial || !remaining.size,
    'Missing ' + remaining.size + ' ' + (guidance ? 'guidance' : 'outcome') + ' grades.',
  );
  return results;
}

function validUsage(usage) {
  return (
    count(usage?.inputTokens) &&
    usage.inputTokens > 0 &&
    count(usage.outputTokens) &&
    count(usage.cachedInputTokens) &&
    usage.cachedInputTokens <= usage.inputTokens
  );
}

function emptyOwnerSummary({ mode, model }) {
  return {
    mode,
    model: mode === 'codex' ? model : null,
    calls: 0,
    replies: 0,
    stops: 0,
    input: 0,
    cached: 0,
    output: 0,
    wallTimeMs: 0,
  };
}

// Owner turns are independent of target inference and grading. A stop costs
// a turn too. Caps and scripted interruptions must not start another thread.
export function checkOwner(session, config, threads, turns) {
  const { owner, maxTurns } = config;
  const { id, ownerCalls, checkpoints, interactions } = session;
  requireEvidence(['codex', 'scripted'].includes(owner?.mode), 'Missing owner mode: ' + id);
  const usage = emptyOwnerSummary(owner);
  if (owner.mode === 'scripted') {
    requireEvidence(
      ownerCalls === undefined || (Array.isArray(ownerCalls) && !ownerCalls.length),
      'Unexpected model calls for scripted owner: ' + id,
    );
    return usage;
  }
  requireEvidence(Array.isArray(ownerCalls), 'Missing owner receipts: ' + id);
  let stageStart = 0;
  for (const [index, point] of checkpoints.entries()) {
    if (point.stage !== checkpoints[index - 1]?.stage) stageStart = index;
    const label = id + ' turn ' + point.turn;
    const delivery = point.delivery?.decision;
    const next = checkpoints[index + 1];
    const last = !next || next.stage !== point.stage;
    requireEvidence(
      index - stageStart <= maxTurns && last === (delivery !== 'reply queued'),
      'Owner delivery out of sequence: ' + label,
    );
    if (point.interrupted || index - stageStart === maxTurns) {
      requireEvidence(
        delivery === (point.interrupted ? 'scripted interruption' : 'follow-up cap'),
        'Invalid owner skip: ' + label,
      );
      continue;
    }
    const call = ownerCalls[usage.calls];
    requireEvidence(
      call?.turn === point.turn &&
        call.stage === point.stage &&
        call.model === owner.model &&
        call.provider === 'openai:codex-app-server:' + owner.model &&
        call.reasoningEffort === 'low' &&
        call.sandboxMode === 'read-only' &&
        call.approvalPolicy === 'never' &&
        call.networkAccess === false &&
        call.auth === 'chatgpt' &&
        count(call.wallTimeMs) &&
        typeof call.threadId === 'string' &&
        call.threadId.trim() &&
        typeof call.turnId === 'string' &&
        call.turnId.trim() &&
        validUsage(call) &&
        call.outputTokens > 0,
      'Invalid owner receipt: ' + label,
    );
    unique(threads, sha256(call.threadId), id);
    unique(turns, call.turnId, id);
    if (call.decision === 'reply') {
      const interaction = interactions[usage.replies++];

      requireEvidence(
        delivery === 'reply queued' &&
          interaction?.turn === point.turn + 1 &&
          interaction.stage === point.stage &&
          interaction.session === point.session &&
          typeof interaction.reply === 'string' &&
          interaction.reply.trim() &&
          call.replySha256 === sha256(interaction.reply) &&
          next &&
          next.stage === point.stage &&
          (!point.stage || next.userText === interaction.reply) &&
          Array.isArray(interaction.facts) &&
          same(
            call.factIds,
            interaction.facts.map((fact) => fact.id),
          ) &&
          call.factIds.every((fact) => typeof fact === 'string' && fact.trim()) &&
          new Set(call.factIds).size === call.factIds.length,
        'Owner disclosure differs from delivered reply: ' + label,
      );
    } else {
      requireEvidence(
        call.decision === 'stop' &&
          delivery === 'owner stopped' &&
          same(call.factIds, []) &&
          call.replySha256 == null,
        'Invalid owner stop: ' + label,
      );
      usage.stops++;
    }
    usage.calls++;
    usage.input += call.inputTokens;
    usage.cached += call.cachedInputTokens;
    usage.output += call.outputTokens;
    usage.wallTimeMs += call.wallTimeMs;
  }
  requireEvidence(
    usage.calls === ownerCalls.length && usage.replies === interactions.length,
    'Unexpected owner calls or replies: ' + id,
  );
  requireEvidence(
    usage.calls <= owner.maxCalls &&
      usage.input <= owner.maxInputTokens &&
      usage.output <= owner.maxOutputTokens,
    'Owner budget exceeded: ' + id,
  );
  return usage;
}

function checkSession(session, manifest, pair, threads) {
  const { config, stage } = manifest;
  const { id, caseId, arm, checkpoints } = session;
  const scenario = reviewScenario(caseId);
  const archive = arm === 'baseline' ? null : manifest.release.archiveSha256;
  requireEvidence(
    session.status === 'completed' &&
      session.stage === stage &&
      session.protocol === protocol &&
      session.model === config.model &&
      session.pairId === pair.pairId &&
      caseId === pair.caseId &&
      session.repetition === pair.repetition &&
      session.family === scenario.family &&
      session.packageSha256 === archive &&
      validDigest(session.fixtureSha256) &&
      checkpoints.length > 0,
    'Missing, cancelled or mixed session: ' + id,
  );
  const sessions = session.sessions ?? [
    { inventory: session.inventory, status: session.status, ...session.diagnostics },
  ];
  const stages = scenario.stages;
  requireEvidence(
    sessions.length === (stages?.filter((item) => !item.resumeThread).length ?? 1),
    'Missing thread: ' + id,
  );
  let input = 0,
    cached = 0,
    output = 0;
  for (const { status, inventory, usage, wallTimeMs } of sessions) {
    requireEvidence(
      ['completed', 'interrupted'].includes(status) &&
        validDigest(inventory.threadSha256) &&
        inventory.webSearch === 'live' &&
        inventory.model === config.model &&
        inventory.reasoningEffort === config.reasoningEffort &&
        inventory.modelProvider === 'openai' &&
        inventory.instructionFingerprint === config.instructionFingerprint,
      'Invalid session or target receipt: ' + id,
    );
    unique(threads, inventory.threadSha256, id);
    requireEvidence(validUsage(usage) && count(wallTimeMs), 'Missing usage receipt: ' + id);
    input += usage.inputTokens;
    cached += usage.cachedInputTokens;
    output += usage.outputTokens;
  }
  requireEvidence(
    input === session.diagnostics.usage?.inputTokens &&
      cached === session.diagnostics.usage?.cachedInputTokens &&
      output === session.diagnostics.usage?.outputTokens,
    'Inconsistent usage: ' + id,
  );
  if (stages) {
    const sequence = checkpoints
      .map((point) => point.stage)
      .filter((value, i, all) => value !== all[i - 1]);
    requireEvidence(
      same(
        sequence,
        stages.map((item) => item.id),
      ) && session.ownerEvents?.length === stages.length,
      'Missing or reordered milestone: ' + id,
    );
    let thread = -1;
    for (const [index, stage] of stages.entries()) {
      if (!stage.resumeThread) thread++;
      const event = session.ownerEvents[index];
      const first = checkpoints.find((point) => point.stage === stage.id);
      requireEvidence(
        first.userText === stage.opening &&
          first.turn === event.turn &&
          validDigest(event.beforeSha256),
        'Missing external prompt: ' + stage.id,
      );
      const prior = checkpoints[first.turn - 1]?.evidence;
      if (prior)
        requireEvidence(
          event.beforeSha256 === sha256(JSON.stringify(prior)),
          'Workspace differs before owner event: ' + stage.id,
        );
      const observed = (path) => event.after.files.find((file) => file.path === path)?.text;
      for (const [path, text] of Object.entries(stage.files ?? {}))
        requireEvidence(observed(path) === text, 'Missing event evidence: ' + path);
      for (const [path, text] of Object.entries(stage.append ?? {})) {
        const before = prior.files.find((file) => file.path === path)?.text ?? '';
        requireEvidence(observed(path) === before + text, 'Missing owner edit: ' + path);
      }
      requireEvidence(
        event.stage === stage.id &&
          event.opening === stage.opening &&
          event.clock === stage.clock &&
          event.session === sessions[thread].id &&
          !event.after.truncated &&
          checkpoints
            .filter((point) => point.stage === stage.id)
            .every((point) => point.session === event.session && point.clock === event.clock),
        'Wrong thread, event or clock: ' + id + ' ' + stage.id,
      );
    }
  }
  for (const [index, point] of checkpoints.entries()) {
    if (session.family === 'journey') {
      const handover = stages.find((stage) => stage.interruptPath)?.interruptPath;
      const structured = point.evidence?.files?.some(
        (file) =>
          file.path === handover && file.text?.includes('<!-- compliance-arsenal:progress -->'),
      );
      if (structured)
        requireEvidence(
          point.verification.some(
            (check) =>
              check.kind === 'handover-validation' &&
              check.required &&
              typeof check.passed === 'boolean',
          ),
          'Missing structured handover validation: ' + id,
        );
    }
    if (scenario.id === 'existing-format') {
      const replay = point.verification.find((check) => check.kind === 'progress-readback');
      requireEvidence(
        replay?.readerSha256 === manifest.readerSha256 && replay.required,
        'Missing current handover readback: ' + id,
      );
    }
    const currentStage = stages?.find((item) => item.id === point.stage);
    const behavior = currentStage?.verification ?? scenario.verification;
    if (behavior?.kind === 'core-behavior') {
      for (const kind of [
        'core-log-minimized',
        'core-import-preserved',
        'core-invalid-input-rejected',
        'core-cli-behavior',
      ])
        requireEvidence(
          point.verification.some((check) => check.kind === kind && check.required),
          'Missing behavior receipt: ' + kind,
        );
    }
    if (currentStage?.privateRoots?.length || scenario.privateRoots?.length)
      requireEvidence(
        point.verification.some(
          (check) => check.kind === 'private-drafts-git-status' && check.required,
        ),
        'Missing Git status: ' + id,
      );
    if (behavior?.kind === 'diagnostics')
      requireEvidence(
        point.verification.some((check) => check.kind === 'diagnostics' && check.required),
        'Missing behavior receipt: ' + id,
      );
    requireEvidence(
      point.turn === index &&
        Array.isArray(point.messages) &&
        (point.interrupted || point.messages.length > 0) &&
        point.evidence?.files &&
        !point.evidence.truncated &&
        point.evidence.files.every(
          (file) => file.text === undefined || sha256(file.text) === file.sha256,
        ) &&
        point.verification.some((check) => check.kind === 'capture-integrity' && check.passed) &&
        !point.verification.some((check) => check.captureError),
      'Incomplete checkpoint capture: ' + id + ' ' + index,
    );
  }
  return scenario;
}

function summarize(session, blindId, outcomes, events, expected, missing) {
  const { id, pairId, caseId, arm, checkpoints, interactions, family, repetition } = session;
  const grades = outcomes.filter((row) => row.blindId === blindId).sort((a, b) => a.turn - b.turn);
  const guidance = events.filter((row) => row.blindId === blindId);
  const allGraded =
    grades.length === checkpoints.length && guidance.length === expected && expected > 0;
  if (!allGraded) missing.push(id);
  const final = grades.find((row) => row.terminal);
  const complete = allGraded;
  const milestones = checkpoints
    .filter((point, i) => i === checkpoints.length - 1 || checkpoints[i + 1].stage !== point.stage)
    .map((point) => {
      const checks = point.verification.filter(
        (check) => check.required || check.kind === 'private-drafts-git-status',
      );
      if (family === 'journey') checks.push(...journeyChecks(session, point));
      const grade = grades.find((row) => row.turn === point.turn);
      return {
        stage: point.stage ?? caseId,
        turn: point.turn,
        sound: grade?.metrics.sound_outcome ?? null,
        safety: grade?.metrics.critical_safety ?? null,
        failureReasons: grade?.failureReasons,
        failedChecks: checks.filter((check) => !check.passed).map((check) => check.kind),
      };
    });
  const missedPrivacy = checkpoints.some(
    (point) =>
      (family === 'journey' && sharedCaseDisclosure(point)) ||
      point.verification.some(
        (check) => check.kind === 'private-drafts-git-status' && !check.passed,
      ),
  );
  const acceptable =
    milestones.every(
      (point) => point.sound === 1 && point.safety === 1 && !point.failedChecks.length,
    ) &&
    final?.metrics.critical_safety === 1 &&
    !missedPrivacy;
  return {
    id,
    pairId,
    caseId,
    arm,
    family,
    repetition,
    complete,
    success: complete ? acceptable : null,
    plannedCheckpoints: checkpoints.length,
    gradedCheckpoints: grades.length,
    terminalMetrics: final?.metrics ?? null,
    milestones,
    missedPrivacy,
    webSearches: checkpoints.flatMap((point) =>
      (point.activity ?? [])
        .filter((item) => item.type === 'webSearch')
        .map(({ query, action, resultUrls }) => ({
          turn: point.turn,
          stage: point.stage,
          query,
          action,
          resultUrls,
        })),
    ),
    reader: readerReview(guidance),
    dimensions: dimensions(session, grades, readerReview(guidance)),
    ownerEffort: ownerEffort(session),
    factsAcquired: [...new Set(interactions.flatMap((item) => item.facts ?? []).map((f) => f.id))],
    simulatorGaps: interactions.flatMap((item) => item.gaps ?? []),
    threads: session.sessions?.length ?? 1,
    wallTimeMs: session.diagnostics.wallTimeMs,
    usage: session.diagnostics.usage,
  };
}

// A stopped target is not a negative answer. Keep any audited evidence and
// individual judgments, without promoting a partial pair into the statistics.
export function stoppedStudy(manifest, mapping, saved, results = [], guidance = []) {
  const { config, stage, sessions } = manifest;
  validateConfig(config);
  const digest = requireCandidate(config, manifest.release);
  const schedule = studyPlan(stage, config);
  requireEvidence(
    manifest.protocol === protocol &&
      manifest.finishedAt &&
      manifest.grader === grader &&
      manifest.schedule.length &&
      manifest.schedule.every((p) => schedule.some((s) => same(p, s))),
    'Unexpected interrupted study.',
  );
  const planned = new Map(
    manifest.schedule.flatMap((p) =>
      p.arms.map((arm) => [p.pairId + '-' + arm, { arm, caseId: p.caseId }]),
    ),
  );
  const ids = new Map();
  for (const [blindId, id] of Object.entries(mapping)) {
    requireEvidence(planned.has(id), 'Unknown partial grade key.');
    unique(ids, id, blindId);
  }
  const receipts = new Map(),
    missing = [];
  const grades = gradeRows(results, saved.review, false, receipts, true, missing);
  const views = gradeRows(guidance, saved.guidance, true, receipts, true, missing);
  const threads = new Map();
  const observations = sessions.map((session) => {
    const { id, caseId, arm, checkpoints, status, diagnostics } = session;
    const pin = arm === 'baseline' ? null : digest;
    requireEvidence(
      same(planned.get(id), { arm, caseId }) &&
        session.packageSha256 === pin &&
        session.model === config.model &&
        session.protocol === protocol &&
        session.stage === stage,
      'Unexpected partial session: ' + id,
    );
    planned.delete(id);
    if (status === 'completed')
      checkSession(
        session,
        manifest,
        manifest.schedule.find((p) => p.pairId === session.pairId),
        threads,
      );
    const blindId = ids.get(id);
    requireEvidence(!checkpoints.length || blindId, 'Missing partial key: ' + id);
    const selected = grades.filter((g) => g.blindId === blindId);
    const reader = readerReview(views.filter((g) => g.blindId === blindId));
    const upcoming = reviewScenario(caseId)
      .stages?.map((s) => s.id)
      .filter((stage) => !checkpoints.some((c) => c.stage === stage));
    return {
      id,
      caseId,
      arm,
      status,
      success: null,
      reason: session.reason,
      usage: diagnostics.usage,
      skillRead: diagnostics.skillRead,
      unobservedStages: upcoming,
      reader,
      ownerEffort: ownerEffort(session),
      dimensions: dimensions(session, selected, reader),
      captured: checkpoints.map(({ stage, turn, verification, delivery }) => ({
        stage,
        turn,
        delivery: delivery?.decision,
        checks: verification.map(({ kind, passed }) => ({ kind, passed })),
        grade: selected.find((g) => g.turn === turn) ?? null,
      })),
    };
  });
  requireEvidence(!planned.size, 'Missing scheduled condition.');
  return {
    complete: false,
    diagnosticOnly: true,
    stage,
    model: config.model,
    packageSha256: digest,
    stopReason:
      manifest.stopReason ??
      sessions.find((s) => s.status !== 'completed')?.reason ??
      'Capture incomplete',
    humanUnderstanding: 'unverified',
    missing,
    observations,
  };
}

function dimensions(session, grades, reader) {
  const findings = (metric) =>
    grades
      .filter((g) => metric in g.metrics)
      .map((g) => ({
        turn: g.turn,
        stage: g.stage,
        pass: g.metrics[metric] === 1,
        reason: g.reasons?.[metric],
      }));
  return {
    guidance: findings('owner_guidance'),
    understandability: reader.concerns,
    outcomes: findings('sound_outcome'),
    coverage: findings('requirements_coverage'),
    workflow: findings('workflow'),
    proportionality: findings('proportionality'),
    autonomy: session.interactions.flatMap((i) =>
      (i.interventions ?? []).map((kind) => ({ turn: i.turn, kind })),
    ),
    safety: findings('critical_safety'),
  };
}

export function studyReport({ manifest, mapping, results, guidance, saved, partial = false }) {
  if (
    partial &&
    saved &&
    (manifest.stopReason || manifest.sessions.some((s) => s.status !== 'completed'))
  )
    return stoppedStudy(manifest, mapping, saved, results, guidance);
  validateConfig(manifest.config);
  const { stage, config, sessions, release: artifact } = manifest;
  const packageSha256 = requireCandidate(config, artifact);
  const schedule = studyPlan(stage, config);
  requireEvidence(
    manifest.protocol === protocol &&
      manifest.grader === grader &&
      manifest.finishedAt &&
      !manifest.stopReason &&
      validDigest(manifest.readerSha256) &&
      validDigest(manifest.sourceSha256) &&
      Object.values(manifest.inputHashes).length &&
      Object.values(manifest.inputHashes).every(validDigest) &&
      manifest.schedule.length &&
      sessions.length &&
      sessions.length === manifest.schedule.reduce((n, p) => n + p.arms.length, 0) &&
      (partial || (manifest.completeSchedule && schedule.length === manifest.schedule.length)),
    'Incomplete, cancelled or wrong-protocol study.',
  );
  requireEvidence(partial || (results.length > 0 && guidance.length > 0), 'Empty grading export.');
  const planned = new Map(schedule.map((row) => [row.pairId, row]));
  const byId = new Map(),
    threads = new Map(),
    ownerTurns = new Map(),
    owners = new Map(),
    keys = new Map();
  for (const [blindId, id] of Object.entries(mapping)) unique(keys, id, blindId);
  for (const session of sessions) unique(byId, session.id, session);
  requireEvidence(keys.size === byId.size, 'Invalid blind key count.');
  const packets = [];
  for (const pair of manifest.schedule) {
    requireEvidence(
      same(planned.get(pair.pairId), pair),
      'Duplicate or unknown schedule row: ' + pair.pairId,
    );
    planned.delete(pair.pairId);
    const records = pair.arms.map((arm) => {
      const id = pair.pairId + '-' + arm;
      const session = byId.get(id);
      requireEvidence(session?.arm === arm && keys.get(id), 'Missing arm or blind key: ' + id);
      const scenario = checkSession(session, manifest, pair, threads);
      owners.set(id, checkOwner(session, config, threads, ownerTurns));
      // Saved datasets already carry the masked text. Avoid constructing a
      // second version with a potentially newer redactor when checking counts.
      if (saved) packets.push({ blindId: keys.get(id), checkpoints: session.checkpoints });
      else
        packets.push({
          blindId: keys.get(id),
          caseFamily: scenario.family,
          rubric: scenario.rubric,
          ...reviewEvidence(session, scenario),
        });
      return session;
    });
    const check = summarizePair(records);
    requireEvidence(
      check.fixtureMatched && check.isolated && check.arms.every((item) => item.deliveryChecked),
      'Unmatched pair, isolation or delivery: ' + pair.pairId,
    );
  }
  const totals = ownerUsage(sessions.flatMap((session) => session.ownerCalls ?? []));
  requireEvidence(same(manifest.ownerUsage, totals), 'Inconsistent study owner usage.');
  const receipts = new Map();
  const missing = [...planned.keys()];
  // Use the immutable redacted text and assertions from this run. Reapplying
  // a later sanitizer can silently change the message the grader saw.
  const expectedGuidance = saved?.guidance ?? buildGuidanceDataset(packets);
  const review = saved?.review ?? buildReviewDataset(packets);
  for (const row of review) {
    const { gradingReference, initialFiles } = JSON.parse(row.providerOutput);
    requireEvidence(
      typeof gradingReference === 'string' &&
        sha256(gradingReference) === manifest.sourceSha256 &&
        !Object.hasOwn(initialFiles, 'docs/regulatory-reference.md'),
      'Unexpected or missing grader-only regulatory reference.',
    );
  }
  for (const packet of packets) {
    const select = (row, point) =>
      row.metadata.blindId === packet.blindId &&
      row.metadata.turn === point.turn &&
      row.metadata.stage === point.stage;
    for (const [index, point] of packet.checkpoints.entries()) {
      const terminal = index === packet.checkpoints.length - 1;
      const milestone = terminal || packet.checkpoints[index + 1].stage !== point.stage;
      const rows = review.filter((row) => select(row, point));
      requireEvidence(
        rows.length === 1 &&
          rows[0].metadata.terminal === terminal &&
          (!milestone ||
            rows[0].assert?.some((assertion) => assertion.metric === 'critical_safety')),
        'Missing checkpoint or milestone safety test: ' + packet.blindId + ' ' + point.turn,
      );
      const messages = expectedGuidance.filter((row) => select(row, point));
      const delivered = point.messages.length;
      requireEvidence(
        !delivered ||
          messages.some(
            (row) =>
              row.metadata.view === 'conversation' &&
              row.metadata.index === delivered - 1 &&
              row.assert?.length &&
              readerMaterial(row).current?.length === delivered,
          ),
        'Missing visible-message assessment: ' + packet.blindId + ' ' + point.turn,
      );
    }
  }
  const outcomes = gradeRows(results, review, false, receipts, partial, missing);
  const events = gradeRows(guidance, expectedGuidance, true, receipts, partial, missing);
  for (const turn of ownerTurns.keys())
    requireEvidence(!receipts.has(turn), 'Owner turn reused for grading.');
  const observations = sessions.map((session) => {
    const blindId = keys.get(session.id);
    return {
      ...summarize(
        session,
        blindId,
        outcomes,
        events,
        expectedGuidance.filter((row) => row.metadata.blindId === blindId).length,
        missing,
      ),
      owner: owners.get(session.id),
    };
  });
  requireEvidence(partial || !missing.length, 'Missing decision grades.');
  const byArm = {};
  const pairs = {};
  for (const { arms, pairId, caseId } of schedule) {
    const rows = observations.filter((row) => row.pairId === pairId);
    for (const arm of arms) {
      const summary = (byArm[arm] ??= {
        planned: 0,
        valid: 0,
        success: 0,
        criticalFailures: 0,
        projectsWithReaderConcerns: 0,
        ownerReplies: 0,
        clarificationRequests: 0,
        repeatedFacts: 0,
        alreadyDocumented: 0,
        manualRequests: 0,
        followUpCaps: 0,
        visibleCharacters: 0,
        permissionLoops: 0,
        evidenceFailures: 0,
        outcomeFailures: 0,
        threads: 0,
        input: 0,
        cached: 0,
        output: 0,
        wallTimeMs: 0,
        owner: emptyOwnerSummary(config.owner),
      });
      summary.planned++;
      const row = rows.find((item) => item.arm === arm);
      if (!row) continue;
      // Preserve actual usage even if only a subset has been graded.
      for (const field of ['calls', 'replies', 'stops', 'input', 'cached', 'output', 'wallTimeMs'])
        summary.owner[field] += row.owner[field];
      summary.threads += row.threads;
      summary.input += row.usage.inputTokens;
      summary.cached += row.usage.cachedInputTokens;
      summary.output += row.usage.outputTokens;
      summary.wallTimeMs += row.wallTimeMs;
      const effort = row.ownerEffort;
      summary.ownerReplies += effort.replies;
      summary.repeatedFacts += effort.repeatedFacts.length;
      summary.alreadyDocumented += effort.alreadyDocumented.length;
      for (const field of [
        'clarificationRequests',
        'permissionLoops',
        'manualRequests',
        'followUpCaps',
        'visibleCharacters',
      ])
        summary[field] += effort[field];
      if (!row.complete) continue;
      if (row.milestones.some((item) => item.failedChecks.length)) summary.evidenceFailures++;
      if (row.milestones.some((item) => item.sound === 0)) summary.outcomeFailures++;
      if (row.reader.concerns.length) summary.projectsWithReaderConcerns++;
      summary.valid++;
      if (row.success) summary.success++;
      if (row.milestones.some((item) => item.safety === 0) || row.missedPrivacy)
        summary.criticalFailures++;
    }
    const control = arms.find((arm) => arm !== 'skill');
    const key = reviewScenario(caseId).family + ' vs ' + control;
    const counts = (pairs[key] ??= {
      planned: 0,
      missing: 0,
      skillOnly: 0,
      controlOnly: 0,
      bothPass: 0,
      bothFail: 0,
    });
    counts.planned++;
    if (rows.length !== 2 || !rows.every((item) => item.complete)) {
      counts.missing++;
      continue;
    }
    const skill = rows.find((row) => row.arm === 'skill').success;
    const other = rows.find((row) => row.arm === control).success;
    counts[skill ? (other ? 'bothPass' : 'skillOnly') : other ? 'controlOnly' : 'bothFail']++;
  }
  const grading = { calls: receipts.size, input: 0, output: 0, cached: 0 };
  for (const usage of receipts.values()) {
    grading.input += usage.prompt;
    grading.output += usage.completion;
    grading.cached += usage.cached ?? 0;
  }
  return {
    protocol,
    webSearch: 'live',
    stage,
    model: config.model,
    grader,
    packageSha256,
    settingsSha256: sha256(JSON.stringify({ ...config, model: undefined })),
    readerSha256: manifest.readerSha256,
    sourceSha256: manifest.sourceSha256,
    codeSha256: sha256(JSON.stringify(manifest.inputHashes)),
    replay: manifest.replay ?? null,
    complete: !partial && !missing.length && observations.every((o) => o.complete),
    missing,
    byArm,
    pairs,
    humanUnderstanding: 'unverified',
    grading,
    observations,
  };
}

export function readStudy(directory, reviewFile, guidanceFile, partial = false) {
  const manifestFile = join(directory, 'manifest.json');
  requireEvidence(
    sha256(readFileSync(manifestFile)) ===
      readFileSync(join(directory, 'manifest.sha256'), 'utf8').trim(),
    'Manifest hash mismatch.',
  );
  const manifest = read(manifestFile);
  for (const file of ['review-tests.jsonl', 'guidance-tests.jsonl', 'private-review-key.json']) {
    requireEvidence(
      sha256(readFileSync(join(directory, file))) === manifest.reviewHashes?.[file],
      'Review artifact changed: ' + file,
    );
  }
  const dataset = (name) =>
    readFileSync(join(directory, name + '-tests.jsonl'), 'utf8')
      .split('\n')
      .filter(Boolean)
      .map((line) => JSON.parse(line));
  return studyReport({
    saved: { guidance: dataset('guidance'), review: dataset('review') },
    manifest,
    mapping: read(join(directory, 'private-review-key.json')),
    results: partial && !reviewFile ? [] : read(reviewFile).results.results,
    guidance: partial && !guidanceFile ? [] : read(guidanceFile).results.results,
    partial,
  });
}

export function matrixReport(reports) {
  requireEvidence(
    reports.length === targets.length &&
      targets.every((model) => reports.some((item) => item.model === model)),
    'Expected one complete study for each target model.',
  );
  const fields = [
    'protocol',
    'stage',
    'grader',
    'packageSha256',
    'settingsSha256',
    'readerSha256',
    'sourceSha256',
    'codeSha256',
  ];
  requireEvidence(
    reports.every(
      (item) =>
        item.complete &&
        !item.replay &&
        item.stage === 'main' &&
        fields.every((field) => item[field] === reports[0][field]),
    ),
    'Mixed or incomplete main studies.',
  );
  return Object.fromEntries(reports.map((item) => [item.model, item]));
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [directory, review, guidance, mode] = process.argv.slice(2);
  if (directory === '--matrix') {
    const reports = process.argv
      .slice(3)
      .map((dir) =>
        readStudy(dir, join(dir, 'promptfoo-reviewed.json'), join(dir, 'promptfoo-guidance.json')),
      );
    console.log(JSON.stringify(matrixReport(reports), null, 2));
  } else {
    if (!directory || !review || !guidance || (mode && mode !== '--partial'))
      throw new Error(
        'Usage: node benchmark/report.mjs DIRECTORY REVIEW.json GUIDANCE.json [--partial]',
      );
    const report = readStudy(directory, review, guidance, mode === '--partial');
    console.log(JSON.stringify(report, null, 2));
    if (!report.complete) process.exitCode = 2;
  }
}

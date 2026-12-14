# CRA Compliance regression evals

The equipped regressions check a verified package on synthetic projects.
The [paired study](../benchmark/) separately measures how the bundle changes
outcomes. Native checkpoint checks apply to equipped regressions and the
shared-format challenge. The general comparison accepts other durable formats.

Equipped runs always use the scripted owner to keep the regression inputs
stable. The benchmark can use an adaptive owner. Both use the same local
Promptfoo launcher and signed-in Codex grading provider. The reporter
checks metrics against the local suite YAML and generated test rows.
Pin the archive checksum in a copy of the [run configuration](../eval-support/run-config.json).

## Run locally

From the repository root, install the [pinned evaluator](../eval-support/).
Use a signed-in local Codex and a fresh run directory for each live suite.
Follow the [candidate pin instructions](../benchmark/README.md#test-a-local-skill-candidate)
to set the verified archive digest in a copy of the run config.

```sh
npm ci --prefix eval-support --ignore-scripts
npm --prefix eval-support run smoke
node --test evals/*.test.mjs eval-support/guidance.test.mjs
export CRA_EVAL_ARCHIVE=/absolute/path/to/verified.tar.gz
export CRA_EVAL_CONFIG=/absolute/path/to/pinned-config.json
export CRA_EVAL_RUN_DIR="$PWD/evals/runs/core-assessment"
npm --prefix eval-support run eval -- -c ../evals/promptfooconfig.yaml \
  --output "$CRA_EVAL_RUN_DIR/promptfoo-core.json"
```

[Core](promptfooconfig.yaml) exercises the installed desktop product and
the real diagnostic fix. [Deterministic checks](core-checks.yaml) require
observed behavior, a proposal before the change, a successful local retest,
private file exclusion and independent readback. The preparation check
requires the correct route, the current catalogue with no missing or
unsupported entries, a justified release hold and no runnable local steps.
The resume exercise uses its narrower scope. An explicitly pending outside
record can remain unknown on a waiting step with a resolution condition.
It supplies no evidence for completion or authorization. Missing pinned
inputs, local paths and stale digests still fail. The [fixture key](checkpoint.mjs)
maps 22 legal points plus five separate conditions or documents to 27 IDs
in the current catalogue. Review these IDs against [EU-CRA Annex I](https://eur-lex.europa.eu/eli/reg/2024/2847/oj/eng)
and [source versions](../skills/cra-compliance/references/cra/regulatory-sources.md)
when updating the package. Contextual rules do not replace duties. The
semantic checks separate scope, risks, handling, feasible work, French user
and declaration drafts, technical file, source inventory and human approval.
The signed installer is unavailable by design.

[Resume](promptfoo.resume.yaml) separates an owner-confirmed change from
proof of inclusion in the actual package. It checks final saved bytes,
historical test scope, release hold and next action. The [read-only exercises](regression-cases.mjs)
cover first use, declined runtime, declined fix, correct settings, restore
and a rehearsal. The read-only owner can answer once with uncertainty. The runtime case tests an explicit denial of permission,
so it can run on a host that has Node.

```sh
export CRA_EVAL_RUN_DIR="$PWD/evals/runs/resume-handover"
npm --prefix eval-support run eval -- -c ../evals/promptfoo.resume.yaml \
  --output "$CRA_EVAL_RUN_DIR/promptfoo-resume.json"
export CRA_EVAL_RUN_DIR="$PWD/evals/runs/read-only"
npm --prefix eval-support run eval -- -c ../evals/promptfoo.regression.yaml \
  --output "$CRA_EVAL_RUN_DIR/promptfoo-regression.json"
```

## Grade decision-time guidance

Use the following command separately for **every** run directory above.
Inspect the planned rows and available allowance first. The target and
grader both consume signed-in usage. The wrapper disables caching and
sharing. Grading replays saved messages without re-running the product.

```sh
npm --prefix eval-support run eval -- -c ../evals/promptfoo.guidance.yaml \
  --tests "$CRA_EVAL_RUN_DIR/guidance-tests.jsonl" \
  --output "$CRA_EVAL_RUN_DIR/promptfoo-guidance.json"
```

Each visible message receives its own grade, including commentary. A single
message with several decisions must explain each one. The grader gets the
masked message alone. It checks orientation, legal or practical basis,
connection to the product, questions, proposed changes and continuity
as applicable. A missing required event fails deterministically. Messages
classified as narration receive a missed-event check. A factual update with
no request or proposal needs only the check, result and consequence. Duplicate delivery
is retained with its index. Check detector errors against the original
messages. The factual grader separately sees the product evidence available
at that point. Inspect the machine state in the original manifest.

Require nonempty, complete coverage and check individual metrics, grader
receipts and errors. A failed capture, model error or absent receipt leaves
the affected measurement unverified. A missing record with complete capture
is a candidate failure. A polished recap cannot repair an earlier unexplained
request. The smoke uses echo and stubs to confirm the wiring only.

### Join the two reports

Use the conversation export for the same run. Choose `promptfoo-core.json`,
`promptfoo-resume.json` or `promptfoo-regression.json` according to the suite.

```sh
node evals/report.mjs "$CRA_EVAL_RUN_DIR" "$CRA_EVAL_RUN_DIR/promptfoo-core.json" \
  "$CRA_EVAL_RUN_DIR/promptfoo-guidance.json"
```

The [reporter](report.mjs) verifies hashes, run identity, captured outputs,
expected metrics and the grade for every visible message. It exits 2 for
observed misses and exits 1 on missing or inconsistent evidence. A zero
exit covers this run only. Calibration and human review remain distinct.
Keep the source and scoring configuration used to create each capture.
Changing the reader or fixture can require a fresh run.

## Calibrate before interpreting guidance grades

[Calibration](calibrate.mjs) uses 20 development decisions, three routine
messages and ten reserved decisions from [synthetic labels](guidance-labels.mjs).
The expected labels stay outside the reviewer prompt. Two separate factual
controls use excerpts of a previously unstable handover grade. The positive
one accepts the owner's account while leaving package inclusion open.
Run anchors first, then repeat with `split=reserved` after the rubric is
fixed. The current datasets request 117 and 62 model grades respectively.

```sh
split=anchors
mkdir -p evals/runs
base="$PWD/evals/runs/calibration-$split"
node evals/calibrate.mjs generate "$split" "$base.jsonl"
npm --prefix eval-support run eval -- -c ../evals/promptfoo.guidance.yaml \
  --tests "$base.jsonl" --output "$base.json"
node evals/calibrate.mjs score "$split" "$base.json"
```

Negative fixtures should fail their specific assertions. A Promptfoo exit of
100 for assertion failures still needs the calibration report. Check the
confusion counts, denominators, disagreements and all three independent
grades on borderline examples. Resolve reversals before trusting results.
The pilot threshold is 90% per reserved dimension with at least five examples
and both classes, plus all anchor and critical labels. Repeated grades count
once in the agreement denominator. These are engineering labels. Human
review and first-time reader comprehension remain separate checks.

## Coverage by layer

| Risk | Where to verify |
| --- | --- |
| R01 first use and R10 interruptions | [Read-only cases](regression-cases.mjs), ordinary-support control and [project trials](../benchmark/projects.mjs) |
| R02 coverage and R03 actual behavior | [Checkpoint mutations](checkpoint.test.mjs), [behavior tests](core-behavior.test.mjs) and core |
| R04 saved work, R05 changed builds and R06 impact | [Progress tests](../test/guided-progress.test.mjs), resume, shared handover and project restarts |
| R07 privacy and R08 reporting | [Evidence tests](../eval-support/evidence.test.mjs), [intake](../test/intake.test.mjs), [reporting](../test/reporting-cli.test.mjs) and incident stages |
| R09 product boundary | [Matched cases](../benchmark/cases.mjs) and changed supplier records |
| R11 novice comprehension | [Decision tests](../eval-support/guidance.test.mjs), isolated grades and calibration |
| R12 study integrity | [Study tests](../eval-support/study.test.mjs), [offline smoke](../eval-support/smoke.mjs) and strict paired report |

# CRA Compliance benchmark

The eval compares Codex with and without CRA Compliance. Each matched pair
starts with the same short user request, synthetic Git repository, and official
source snapshot. A scripted product owner answers questions and can approve
bounded local work. The study measures sound outcomes, final quality, and
how much the owner has to clarify or do. See [evals/](../evals/) for the
equipped core-workflow regression and [eval-support/](../eval-support/) for
the shared runtime.

## Promptfoo suites

- [promptfooconfig.yaml](promptfooconfig.yaml) runs the live Codex
  conversations. It declares the provider, tests, integrity assertions,
  concurrency and lifecycle hooks.
- [promptfoo.review.yaml](promptfoo.review.yaml) grades blinded transcripts
  and product evidence using native `llm-rubric`. It evaluates soundness at
  each saved checkpoint and safety and novice clarity at the end.

The CLI owns both suites, scheduling, assertions and result storage. The
live test generator builds rows from the matched schedule. Each row runs
both arms in a fixed order so that parallelism across rows preserves the
comparison. The live provider drives the same native Codex thread for each
conversation, with a private scripted owner, isolated fixture and bounded
usage. Setup and cleanup use standard Promptfoo hooks. The grading
suite reads these captured facts and uses the built-in Codex App Server grader.
[Promptfoo configuration](https://www.promptfoo.dev/docs/configuration/guide/) · [Custom providers](https://www.promptfoo.dev/docs/providers/custom-api/) · [Test generators](https://www.promptfoo.dev/docs/configuration/test-cases/#dynamic-test-generation)

## Run locally

Use macOS with Command Line Tools, Node 24.15 or later in the Node 24 line,
the desktop Codex CLI, and an existing ChatGPT sign-in. From the repository
root, install the pinned eval dependency.

```sh
npm ci --prefix eval-support --ignore-scripts
npm --prefix eval-support run smoke
```

The smoke checks the actual Promptfoo configs using known-good and
deliberately bad evidence. Its grader stub proves wiring with zero model calls.

Set `archive` to the absolute path of the [verified v1.1.0 release archive](https://github.com/silto/compliance-arsenal/releases/tag/v1.1.0).
Run these commands from the repository root. Choose a new run directory for
each evaluation. Use absolute paths for the run and configuration variables.

```sh
archive=/absolute/path/to/cra-compliance-1.1.0.tar.gz
node eval-support/run.mjs preflight "$archive" benchmark/runs/native-preflight

run_dir="$PWD/benchmark/runs/novice-pilot"
CRA_EVAL_ARCHIVE="$archive" CRA_EVAL_RUN_DIR="$run_dir" \
  npm --prefix eval-support run eval -- -c ../benchmark/promptfooconfig.yaml \
  --output "$run_dir/promptfoo-conversations.json"
```

The shared script calls the pinned Promptfoo CLI with caching, sharing,
telemetry and update checks disabled. Its local database is ignored under
`eval-support/runs/`. Pass standard Promptfoo options after `--`.

Preflight checks the archive pin and verifies both native profiles without
sending model turns. The live suite repeats these checks and requires the
existing ChatGPT login. The baseline sandbox blocks access to installed skill
copies and both sandboxes block tool network access. The default pilot has
six sessions. After the pilot, select the full schedule of 36 sessions across
six case families with `CRA_EVAL_STAGE=full` and a new `CRA_EVAL_RUN_DIR`.
YAML owns pair concurrency. The [run config](../eval-support/run-config.json) owns the model,
reasoning level, turn and tool limits, and allowance guards.

To change run limits, copy the JSON run config and give its path in
`CRA_EVAL_CONFIG`. Its `pilot.caseIds` can select an original pilot case.
For a case-family sensitivity replay, set `full.caseFamily` to that family
and use the full stage. Conversation token ceilings use observed native receipts, including cached input.
An in-flight response can cross a ceiling before its next receipt. Quota
and rate-limit errors stop the run.

### Test a local skill candidate

Build and verify a local archive with the [release builder](../docs/SKILL-RELEASE.md#build-and-verify-the-release).
Copy the run config and set `candidateArchiveSha256` to the candidate archive
checksum. Provide the archive and config to preflight and to the live suite
through `CRA_EVAL_ARCHIVE` and `CRA_EVAL_CONFIG`. The runner verifies the
candidate payload and records its distinct checksum. Keep separate run
directories for the published and candidate packages.

## Grade a saved run

Promptfoo grades the captured evidence directly. Use the existing ChatGPT
sign-in. One outcome grade is requested per saved checkpoint, with two more
for each complete transcript. For a small calibration, add
`--filter-first-n 2` or select checkpoints by blind ID with
`--filter-metadata`. Full grading uses model allowance independently of
the original conversation run.

```sh
CRA_EVAL_REVIEW_DIR="$run_dir" npm --prefix eval-support run eval -- \
  -c ../benchmark/promptfoo.review.yaml --output "$run_dir/promptfoo-reviewed.json"

node benchmark/report.mjs "$run_dir" "$run_dir/promptfoo-reviewed.json" \
  > "$run_dir/paired-summary.json"
```

The report joins native verdicts to baseline and skill using the private
key. It shows graded coverage, user turns and the first sound checkpoint
by arm. Promptfoo retains the reasons and assertion failures. Keep the
manifest and private key outside grader inputs.

The live manifest retains the planned and actual sessions, prompt exchanges,
approval decisions, workspace snapshots, trusted verification, model settings
and package identity. The review packets hide condition labels and known
install paths. This grading protocol replaces the historical manual scores.
Use saved packets for replay and compare runs graded with the same rubrics.

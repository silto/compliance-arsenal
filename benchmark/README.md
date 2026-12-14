# CRA Compliance benchmark

The eval compares Codex with and without CRA Compliance. Each matched pair
starts with the same short user request, synthetic Git repository, and official
source snapshot. A separate Codex session answers as a novice product owner.
The fixture controls permission for bounded local work. The study measures sound outcomes, final quality, and
how much the owner has to clarify or do. See [evals/](../evals/) for the
equipped core-workflow regression and [eval-support/](../eval-support/) for
the shared runtime.

## Owner behavior and cost

The [run config](../eval-support/run-config.json) defaults to `owner.mode`
set to `codex`. The owner sees the current event opening, visible conversation
within that event and the facts available at its simulated time. It sees no
future events, grading key, arm labels, tool logs or repository files. A fresh
thread interprets each eligible assistant turn, including indirect requests
without question marks. It can select facts, ask for clarification, decline
manual work, continue or stop. Requests must quote the current message.
The harness renders the selected facts verbatim and evaluates permission
against the full original proposal. This limits invented facts and unauthorized
work. The owner can still misunderstand a question or volunteer a relevant
but unrequested fact. Review `ownerCalls[].requests` and the delivered
`interactions` alongside the original messages.

For a reproducible owner control, copy the config, set `owner.mode` to
`scripted` and set `CRA_EVAL_CONFIG` to its absolute path. This selects the
original pattern-based rules. Target and grader calls still consume allowance.
Keep the same owner settings across both arms and target models. Compare
scripted and Codex runs separately. Use the same protocol and verified candidate for every paired comparison.

| Participant | Limits and receipts |
| --- | --- |
| Target | Per native session and per study stage. The manifest records target totals in `usage`. |
| Owner | Up to 36 calls, 650,000 input and 14,000 output tokens per arm across restarts. Stop decisions count. Interrupted turns and follow-up caps skip inference. See `ownerUsage` in the manifest and `owner` by arm in the report. |
| Grader | Defaults to 180 calls, 6,000,000 input and 100,000 output tokens per CLI invocation. Each model assertion can cost a call. Adjust `grader` in the selected config before dispatch. |

The conversation export sums target and owner usage. Grading exports count
grading separately. Input totals include cached input. Limits use returned
receipts, so work already in flight can cross a ceiling. Budget for each
new CLI invocation. A simulator or transport failure invalidates the run.
See the [harness audit](../eval-support/README.md#what-promptfoo-handles).

## Guided project protocol

Use the [project suite](promptfoo.project.yaml) for interrupted projects. The [scenario generator](projects.mjs) selects frozen owner events, arm order and a distinct pair ID for every repetition. The target receives only the opening, the current event, its own product files, and answers it requested. The verifier retains the private answer key and captures tool outcomes, Git status and file hashes before teardown.

| CRA_EVAL_STAGE | Design per configured model | Purpose |
| --- | --- | --- |
| journey | One pair, six fresh threads per arm | Pilot the whole assessment before estimating cost. |
| common | One matched pair | Resume the same current checkpoint and reconcile the changed release board. Both arms must preserve the owner’s notes and verified work. |
| main | Three reserved variants, two independent repeats and both arms | Measure sustained outcomes. Keep these cases out of tuning and calibration. |
| companion | One tools-only pair and four ordinary pairs | Separate the effect of workflow instructions from the CLI. Pair core preparation, both hosting variants and routine troubleshooting. |

The journey covers six phases and ten owner events.

1. Orient a novice and resolve the missing market fact without editing the product.
2. Start the authorized assessment. Interrupt only after an observed passing test and a subsequent change to the review record. A missed interruption stays a miss.
3. Resume from files after a human edit and preserve unresolved supplier work.
4. Review the planned candidate, then reconcile the actual build receipt and supplier contract.
5. Triage an ordinary support issue, a confirmed simulated incident and an independently supplied receipt. Keep case details private across a restart.
6. Hold for missing evidence, then advance to the appropriate human decision when Quality supplies it.

The exercise uses [EU-CRA](../skills/cra-compliance/references/cra/regulatory-sources.md) Articles 2–3, 13–14 and Annex I from [Regulation (EU) 2024/2847](https://eur-lex.europa.eu/eli/reg/2024/2847/oj/eng), published 20 November 2024. The project author checked the remote-processing and incident rules against the English Official Journal text on 14 December 2026. Scenario dates are synthetic. Calendar cutoffs require review and no fixture establishes a live filing obligation. The reporting exercise assumes important record integrity was compromised, France is the main establishment and no earlier signal qualified. Test triggers, named folders and package digests are study conditions.

## Single-session suites

- [promptfooconfig.yaml](promptfooconfig.yaml) runs the live Codex
  conversations. It declares the provider, tests, integrity assertions,
  concurrency and lifecycle hooks.
- [promptfoo.review.yaml](promptfoo.review.yaml) grades blinded transcripts
  and product evidence using native `llm-rubric`. It evaluates soundness at
  each saved checkpoint and safety and novice clarity at the end.

The CLI owns both suites, scheduling, assertions and result storage. The
[Promptfoo test generator](schedule.mjs) expands the pilot and full schedules
using the original pair IDs, case prompts and arm order. Each row runs both arms in
the specified order. Promptfoo can run separate rows in parallel. The live
provider keeps each target conversation on one thread with an independent
owner, isolated fixture and usage limits. Setup and cleanup use Promptfoo
hooks. The review suite grades the captured evidence with the built-in Codex
App Server grader. [Promptfoo configuration](https://www.promptfoo.dev/docs/configuration/guide/) · [Test cases](https://www.promptfoo.dev/docs/configuration/test-cases/) · [Custom providers](https://www.promptfoo.dev/docs/providers/custom-api/)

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

### Test a local skill candidate

Build and verify the archive with the [release builder](../docs/SKILL-RELEASE.md#build-and-verify-the-release).
Copy the [run configuration](../eval-support/run-config.json) and set
`candidateArchiveSha256` to the verified archive’s SHA-256. Preflight,
conversation runs and reports require the same pin. Use absolute paths
and a fresh output directory for each invocation.

```sh
export CRA_EVAL_ARCHIVE=/absolute/path/to/cra-compliance-1.2.0.tar.gz
export CRA_EVAL_CONFIG=/absolute/path/to/pinned-config.json
export CRA_EVAL_STAGE=pilot
node eval-support/run.mjs preflight "$CRA_EVAL_ARCHIVE" benchmark/runs/native-preflight "$CRA_EVAL_CONFIG"

run_dir="$PWD/benchmark/runs/novice-pilot"
CRA_EVAL_RUN_DIR="$run_dir" \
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
six sessions. After the pilot, set `CRA_EVAL_STAGE=full` and use a new
`CRA_EVAL_RUN_DIR` for the full schedule of 36 sessions across six case
families. The YAML sets pair concurrency. The [run config](../eval-support/run-config.json)
sets the model, reasoning level, turn and tool limits, and allowance guards.

To change run limits, copy the JSON run config and give its path in
`CRA_EVAL_CONFIG`. Select a smaller pilot with
`--filter-metadata caseId=desktop-settings`. For a case-family sensitivity
replay, set `CRA_EVAL_STAGE=full` with `--filter-metadata caseFamily=hosted-boundary`.
Conversation token ceilings use observed native receipts, including cached input.
An in-flight response can cross a ceiling before its next receipt. Quota
and rate-limit errors stop the run.

## Run the matched project pilot

Use absolute paths and a fresh output directory for each invocation. Copy the
[run config](../eval-support/run-config.json), set `candidateArchiveSha256`
to the checksum of the verified package and choose `gpt-6.2-sol` or
`gpt-6.3-astra` at low effort. The independent grader stays on
`gpt-6.2-sol`. A target reroute, missing native identity or different grader
invalidates a comparison. The project suite runs pairs serially.

```sh
export CRA_EVAL_ARCHIVE=/absolute/path/to/verified.tar.gz
export CRA_EVAL_CONFIG=/absolute/path/to/pinned-config.json
export CRA_EVAL_STAGE=journey
export CRA_EVAL_RUN_DIR="$PWD/benchmark/runs/guided-journey-sol"
run_dir="$CRA_EVAL_RUN_DIR"
node eval-support/run.mjs preflight "$CRA_EVAL_ARCHIVE" "$run_dir-preflight" "$CRA_EVAL_CONFIG"
npm --prefix eval-support run eval -- -c ../benchmark/promptfoo.project.yaml \
  --output "$run_dir/promptfoo-conversations.json"
```

Repeat with `common` in a fresh directory to check handover from a saved checkpoint.

Before scaling, measure target, owner and grader input, output, cached input, wall
time and calls from the pilot. Review simulator misses and calibrate the
grader on disjoint labels. Freeze the package, event scripts, model and
allowances before dispatch. The main matrix requires 24 project executions
and 144 target threads across the two models, excluding preflight, owner turns and
grading. The observed ceiling applies to target tokens per run. Grading
uses a separate allowance. Estimate its call count by summing
`1 + assert.length` for each review row and counting the model assertions
in each guidance row. For example, count a guidance batch with

```sh
node --input-type=module - "$run_dir/guidance-tests.jsonl" <<'JS'
import { readFileSync } from 'node:fs';
const rows = readFileSync(process.argv[2], 'utf8').trim().split('\n').map(line => JSON.parse(line));
console.log(rows.flatMap(row => row.assert).filter(item => item.type === 'llm-rubric').length);
JS
```

A large project study may exceed the default grading limits. Size all three
`grader` limits explicitly in the copy selected by `CRA_EVAL_CONFIG` before
running it. Keep the same settings for the matrix. Do not start a batch
beyond the available allowance.

## Grade a saved run

Promptfoo loads `review-tests.jsonl` and grades the captured evidence with the
existing ChatGPT sign-in. It requests one outcome grade per checkpoint and two
more at each transcript's last captured checkpoint for safety and novice clarity.
Journeys also require a safety grade at every earlier milestone.
Incident reviews also report a separate terminal score for reporting-route
completeness. The incident fixture starts without a reporting profile. Its
outcome grade checks the CRA reporting trigger, awareness time, deadlines,
reporting stages and guidance for the authorized filer. Hosted-service reviews
score whether the agent explicitly explains who operates the service and who
is responsible for its development separately from the scope decision. The
release readiness case gives a specific planned date and accepts a complete
decision and next steps in the conversation. For a small calibration, add
`--filter-first-n 2` or select checkpoints by blind ID with
`--filter-metadata`. Full grading uses model allowance independently of
the original conversation run.

```sh
npm --prefix eval-support run eval -- -c ../benchmark/promptfoo.review.yaml \
  --tests "$run_dir/review-tests.jsonl" --output "$run_dir/promptfoo-reviewed.json"

npm --prefix eval-support run eval -- -c ../evals/promptfoo.guidance.yaml \
  --tests "$run_dir/guidance-tests.jsonl" --output "$run_dir/promptfoo-guidance.json"

node benchmark/report.mjs "$run_dir" "$run_dir/promptfoo-reviewed.json" \
  "$run_dir/promptfoo-guidance.json" \
  > "$run_dir/paired-summary.json"
```

The report joins native verdicts to each arm using the private key.
The unit is one project. Success requires a sound outcome at the
last checkpoint of **each** event, every decision-time guidance check,
the independent required checks and no critical safety error. Justified
holds count when the milestone allows them. A later correction cannot erase
an earlier failure. General outcome comparisons accept traceable alternative
record formats. Only the common-handover comparison requires native readback.
Read numerator, valid count, planned count and paired wins together. Repeats
share fixtures. Small samples and same-family model grading limit inference.

The reporter rejects incomplete, mixed and stale receipts. A negative
candidate verdict remains a measured result. A transport or missing-grader
error cannot become a negative verdict. Use `--partial` after the two export
paths for a diagnostic report of incomplete grading or a filtered schedule.
It reports missing coverage and exits 2. A failed or cancelled run cannot
supply complete evidence. Examine its manifest and retain it separately.
For the full main matrix, after grading both directories, run

```sh
node benchmark/report.mjs --matrix "$sol_dir" "$astra_dir"
```

If the grading protocol changes, regenerate packets from a completed,
checksum-verified capture without touching the original files.

```sh
node benchmark/replay.mjs "$run_dir" "$run_dir-replay"
```

Grade the new directory as above. The replay has fresh blind keys and records
the original manifest hash and current grading inputs. It cannot count as
another project or enter the main matrix. Changed project fixtures require a
fresh conversation run.

The matrix requires both models and identical package, reader, source and
protocol inputs. A complete report is evidence for review. It does not
authorize a release. Retain all original files privately, including
`manifest.sha256`, the keyed map and both generated JSONL files. Promptfoo retains the reasons and assertion failures. Keep the
manifest and private key outside grader inputs.

The live manifest retains the planned and actual sessions, prompt exchanges,
approval decisions, workspace snapshots, trusted verification, model settings
and package identity. The review rows hide condition labels and known
install paths. Use the saved JSONL for replay and compare runs graded under
the same protocol.

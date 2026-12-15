# Evaluation maintenance

Use [npm run eval](../evals/) or [npm run benchmark](../benchmark/) from the root for routine work. See the [study design](METHOD.md) for case coverage, cost limits, reader calibration and how to interpret the results.

The [entry point](cli.mjs) prepares the package and calls the existing [local Promptfoo launcher](promptfoo.mjs). It disables sharing, remote generation, telemetry, update checks and result caching. It clears OpenAI, Codex and Promptfoo API keys for Promptfoo. Model prompts still go to OpenAI through signed-in Codex. Use synthetic data only. Keep the private mapping, transcripts, settings, exports and database inside the ignored run folder.

## What Promptfoo handles

| Responsibility | Implementation |
| --- | --- |
| Test selection, concurrency, retries, lifecycle, result storage | Pinned local CLI, suite YAML, test generators and Promptfoo hooks. Each matched group is one test row. |
| Owner, reader and grader inference | [Promptfoo Node API](https://www.promptfoo.dev/docs/usage/node-api-reference/) loads the built-in [Codex App Server provider](https://www.promptfoo.dev/docs/providers/openai-codex-app-server/). It runs the turn, handles cancellation and returns output and token receipts. |
| Execution checks and scoring | Promptfoo JSON Schema, named metrics and native `llm-rubric` assertions. Both reports read the local suite declarations and verify the exported checks and grader receipts before aggregating. |
| Cross-turn evidence | The [target adapter](native.mjs) verifies isolation, observes live tools, interrupts at an actual saved milestone and checks files before teardown. A final response alone cannot establish those facts. |
| Owner decisions | [Owner coordination](owner.mjs) limits the visible history and permitted facts. The [fixture policy](novice.mjs) controls approval, disclosure and scripted comparisons. |

The pinned [Simulated User provider](https://www.promptfoo.dev/docs/providers/simulated-user/#remote-generation)
requires hosted generation for its owner turns. It is excluded from these suites.
The [signed-in adapter](signed-in-provider.mjs) checks the active account and
effective model, rejects tools and reroutes and starts every owner or grader
turn in a fresh read-only directory. Two internal provider methods are
version-sensitive. Before upgrading Promptfoo, review those hooks, run
`node --test eval-support/signed-in-provider.test.mjs` with the evaluator
installed, and verify a small signed-in run. If a check fails the harness
stops that role without switching credentials or simulator.

## Recover interrupted grading

Open the folder printed by the command. Each suite has a subdirectory such as `core` or `common`. Keep the original files. Use the same checkout and a fresh output filename for each retry. A failed target or incomplete capture needs a fresh run. The evaluator stops captures over 100 files, 380,000 bytes per file or 750,000 bytes total. Resolve capture failures symmetrically before repeating a comparison.

From the repository root, set `run_dir` to the absolute suite subdirectory. Restore the recorded limits and select only the command for the failed grading step. Each grading invocation spends a separate allowance. Run one at a time. Promptfoo exit 100 can indicate a valid negative result. Do not retry a genuine failure to get a pass.

```sh
export CRA_EVAL_CONFIG="$run_dir/../config.json"
```

For equipped outcome grading, verify the frozen capture before running the assertions again.

```sh
node evals/report.mjs --verify-outcomes "$run_dir" &&
  npm --prefix eval-support run eval -- -c ../evals/promptfoo.outcomes.yaml \
    --tests "$run_dir/outcome-tests.jsonl" --output "$run_dir/regraded.json"
```

For benchmark outcome grading use the blind project records.

```sh
npm --prefix eval-support run eval -- -c ../benchmark/promptfoo.review.yaml \
  --tests "$run_dir/review-tests.jsonl" --output "$run_dir/review-retry.json"
```

For reader grading in either suite use the saved messages.

```sh
npm --prefix eval-support run eval -- -c ../evals/promptfoo.guidance.yaml \
  --tests "$run_dir/guidance-tests.jsonl" --output "$run_dir/guidance-retry.json"
```

Join the two relevant exports using `node evals/report.mjs "$run_dir" "$outcomes" "$guidance"` or `node benchmark/report.mjs "$run_dir" "$review" "$guidance"`. Use the original export for any successful step. Keep regrades separate from independent runs. The benchmark reporter accepts `--partial` for diagnosis only. A partial report exits 2.

## Capture limits

If a target stops, inspect `capture-diagnostic.json` and the manifest. For a per-session limit with usable evidence the benchmark also grades available checkpoints. A diagnostic preserves the individual outcomes, unanswered stages and stop reasons. It has no paired score. No additional inference starts automatically after a run-wide stop. A fresh run is a new observation.

## Custom runs

Use `--from` to repeat an eval or benchmark on the exact same archive. Pass the saved `config.json` in the printed run folder. For custom limits or a scripted owner, copy that file beside the original, edit the copy and pass its path. Keep the checksum unchanged. The live hook verifies the archive from the adjacent `build/` folder. Each run writes fresh results.

```sh
npm run benchmark -- journey --from "$base/config.json" --model gpt-6.3-astra
```

Avoid changing the working tree while collecting results.

The reserved main matrix uses 24 project executions and 168 target threads over two models, excluding owner turns and grading. Estimate usage on a journey first. Review needs at least 384 calls per model, plus follow-ups. Reader grading needs two calls per view, including the handover and the message before an edit. Estimate all three grader limits before setting them in a private `study.json` beside `config.json`. Freeze all settings except the target model.

```sh
npm run benchmark -- main --from "$base/study.json" --model gpt-6.2-sol
npm run benchmark -- main --from "$base/study.json" --model gpt-6.3-astra
node benchmark/report.mjs --matrix "$sol_dir/main" "$astra_dir/main"
```

Use the two printed run folders for `sol_dir` and `astra_dir`. After a protocol change, `node benchmark/replay.mjs "$run_dir" "$run_dir-replay"` regenerates blind review packets from a verified capture. Grade the new directory separately. Replays cannot enter the matrix. Changed fixtures require new conversations.

# Shared evaluation tooling

- [benchmark/](../benchmark/) contains the paired study's Promptfoo YAML,
  cases, assertions and saved-review configuration.
- [evals/](../evals/) contains the core regression's Promptfoo YAML, fixture
  and source behavior tests.
- This directory owns the pinned Promptfoo dependency, the native Codex
  conversation runner and isolation, simulated owner and evidence capture.

Install the tooling once with `npm ci --prefix eval-support --ignore-scripts`.
Run the suite-specific commands from the repository root using the existing
ChatGPT sign-in. [The launcher](promptfoo.mjs) disables sharing, remote
generation, telemetry, update checks and result caching. It clears OpenAI,
Codex and Promptfoo API keys for the child process. The evaluation runs
locally. Model prompts still go to OpenAI through signed-in Codex and
consume that account’s allowance.

## What Promptfoo handles

| Responsibility | Implementation |
| --- | --- |
| Test selection, concurrency, retries, lifecycle, result storage | Pinned local CLI, suite YAML, test generators and Promptfoo hooks. A pair is a single test row. |
| Owner and grader inference | [Promptfoo Node API](https://www.promptfoo.dev/docs/usage/node-api-reference/) loads the built-in [Codex App Server provider](https://www.promptfoo.dev/docs/providers/openai-codex-app-server/). It runs the turn, handles cancellation and returns output and token receipts. |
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

Run `npm --prefix eval-support run smoke` to check schedule selection, prompt
rendering and passing and failing evidence. The smoke uses echo and a fake
grader and makes zero model calls.

Keep generated run evidence under the selected suite's ignored `runs/`
directory. The Promptfoo database defaults to the ignored `eval-support/runs/` directory.


## Interpreting evidence

1. Run the [equipped checks](../evals/README.md) against the archive you intend to review. Keep its checksum, evaluation config, source snapshot and native receipts together. A passed conversation row confirms execution. Inspect each named check and the independent review before drawing conclusions.
2. Use the [decision grading instructions](../evals/README.md#grade-decision-time-guidance) for each visible message, including intermediate questions and approved proposals. Keep the factual and communication results separate. Calibrate on development examples first. Preserve original failures, record disagreements and repeat grading under a new identity after a rubric change. Keep the reserved set for validation.
3. For the [paired project](../benchmark/README.md#run-the-matched-project-pilot), retain the private manifest and blind mapping. Use the saved-review exports for scoring. Review every interruption, simulator gap and verification failure. A false positive in the measurement needs a separate replay or fresh run. Never edit a capture to turn it into a pass.

Use synthetic data only. Project threads share the exercise's product files within one arm. New threads have no earlier chat history. Each arm has a separate workspace. The signed-in grader receives the redacted exercise evidence. Grading still consumes model allowance with Promptfoo sharing disabled.

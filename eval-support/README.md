# Shared evaluation tooling

- [benchmark/](../benchmark/) contains the paired study's Promptfoo YAML,
  cases, assertions and saved-review configuration.
- [evals/](../evals/) contains the core regression's Promptfoo YAML, fixture
  and source behavior tests.
- This directory owns the pinned Promptfoo dependency, the native Codex
  conversation runner and isolation, simulated owner and evidence capture.

Install the tooling once with `npm ci --prefix eval-support --ignore-scripts`.
Run the suite-specific commands from the repository root. The [built-in
Codex App Server grader](codex-grader.yaml) uses the existing ChatGPT sign-in
and receives the captured product evidence in its prompt. The launcher
uses an empty temporary judge working directory and clears API credential
environment variables. The grader runs read-only with no approvals, shell,
web search, apps or plugins.

The actual source checks execute only in their dedicated disposable
sandbox. Native JSON Schema asserts observed receipts. Native `llm-rubric`
grades the assessment and communication directly from raw evidence.

Run `npm --prefix eval-support run smoke` to exercise the configurations with
passing and failing evidence. The smoke uses a fake grader for the wiring
check and makes zero model calls.

Keep generated run evidence under the selected suite's ignored `runs/`
directory. The Promptfoo database defaults to the ignored `eval-support/runs/` directory.

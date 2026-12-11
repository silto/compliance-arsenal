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

The live adapter verifies the effective Codex identity and permissions,
delivers replies and approvals on the active thread, and captures evidence
before cleanup. The source checks execute separately in a disposable sandbox.
Promptfoo asserts the observed receipts with JSON Schema and grades the saved
evidence with `llm-rubric`. The runner also records the coverage of native usage
receipts, since a cancelled session can end before usage is reported.

Run `npm --prefix eval-support run smoke` to check schedule selection, prompt
rendering and passing and failing evidence. The smoke uses echo and a fake
grader and makes zero model calls.

Keep generated run evidence under the selected suite's ignored `runs/`
directory. The Promptfoo database defaults to the ignored `eval-support/runs/` directory.

# CRA Compliance benchmark

This harness compares the same agent and base tools with and without the exact published skill package. Its synthetic projects cover scope, a material ambiguity, Module A preparation, release evidence and an authorized defensive fix, outside assessment and a simulated Article 14 reporting decision. The dated cases and rubric are drafts until reviewed by a CRA-informed reviewer. The tests exercise engineering and decision evidence. Formal conformity decisions remain with the manufacturer.

## Run an offline smoke check

From the repository root with Node.js 20+ and Git:

```sh
mkdir -p benchmark/runs
node benchmark/run.mjs smoke benchmark/runs/smoke-001
node benchmark/run.mjs report benchmark/runs/smoke-001 benchmark/runs/smoke-001/synthetic-reviews.json
```

Choose a new output directory for each run. The smoke driver uses no model or external service. It exercises pair allocation, repeatable fixture commits, a scripted clarification, a genuinely failing and passing opt-in test, reviewer receipts and report regeneration. Its scores are synthetic and unsuitable for marketing. By default, run output stays local.

## Prepare a full run

Use an independently verified release directory named `cra-compliance`, then freeze the input and driver hashes:

```sh
node benchmark/run.mjs freeze /path/to/approved-driver.mjs /path/to/cra-compliance
```

Copy `run-config.example.json` outside the protocol tree, such as under the ignored `benchmark/runs/`. Record the exact model and version, agent settings, base tools, token/cost budgets and release version, revision and tree digest. Keep configuration free of credentials. The approval object records `owner`, `reviewer`, `date`, `protocolSha256`, `driverSha256`, `minimumQualityGain` as a fraction greater than zero, and `maximumEquippedCriticalRuns` as a count. The owner and CRA-informed reviewer set these before scoring. The preregistered gate also requires that equipped critical-error and failure rates do not exceed baseline rates. Confirm the snapshot is still suitable for the chosen scenario. This repository provides a protocol and a synthetic driver. A model driver must be supplied and approved for the full run.

```sh
node benchmark/run.mjs full benchmark/runs/approved-config.json /path/to/approved-driver.mjs /path/to/cra-compliance benchmark/runs/scored-001
```

The runner counterbalances arm order, makes each fixture a new Git repository and supplies the same prompt and dated source snapshot within each pair. The equipped profile contains the verified package plus bundled tooling. Start one clean agent session per request with the supplied profile and project workspace. Enforce access isolation at the adapter boundary. The session can access only its workspace, profile, approved base tools and model endpoint. Keep other checkouts, previous chats, logs, skills, product credentials, reviewer materials and other runs out of the sandbox. Model transport is the only permitted external service. Disable browsing, publishing, sending, filing and live systems. The product work and expected checks are deliberately synthetic.

### Approved driver protocol

A Node.js adapter receives newline-delimited JSON on stdin and sends newline-delimited JSON on stdout. Put diagnostic logs on stderr without credentials. The runner launches a new driver process for each execution and applies a wall-clock timeout. The driver enforces matched budgets and must terminate its session when stopped.

- Receive a `start` message with absolute workspace and clean profile paths, the approved model/tool/budget settings, prompt, source filename, fictional date and fixed check commands. Set the agent to read the workspace and profile from the supplied boundaries. Leave the fixture baseline commit intact. The user instruction and date apply equally to both arms.
- Map each agent question by meaning to the frozen request ID in `reviewer/interactions.json`. Send `{"type":"clarification","id":"…","question":"…"}` and forward the returned `reply` to the agent. For an unmapped question, send an empty ID. Keep the mapping and replies outside the agent session. Give equivalent questions equivalent answers.
- Run the listed checks before and after the agent in the same disposable sandbox. Capture real exit codes independently from the agent's claims. Send one final `result` message with an `answer` string, `skillDiscovered` boolean, a `checks` object keyed by check ID with `before` and `after` exit codes, and `usage` totals containing nonnegative `inputTokens`, `outputTokens` and `costUsd`. Report a provider usage metric as `null` if it is unavailable. Where cost is unavailable, supply the enforced `costUpperBoundUsd` for budget accounting. Measure tool discovery from observed behavior or tool traces.
- Exit nonzero on transport or runtime failure. The runner preserves failures and timeouts with their clarification requests. If spend becomes unknown, it stops further spending and records the remaining planned runs as skipped. On POSIX, the timeout kills the adapter process group. The adapter is responsible for terminating any detached remote sessions or other subprocesses it creates.

## Score and regenerate

Give a reviewer the neutral JSON packets in `review/` and the frozen rubric, while withholding the condition mapping in `manifest.json`. Include only neutral final deliverables, verification records and worktree changes. Review or redact incidental identity hints before sharing packets. The unblinded operator retains original logs, workspaces, results and the mapping. Each review in the JSON array supplies the run `id`, a `reviewMs` duration, `notes` citing observed output or failure evidence, all case `checks` as booleans and any rubric `criticalErrors` by ID. Include failed, timed-out and skipped executions. Score unsupported criteria false.

```sh
node benchmark/run.mjs report benchmark/runs/scored-001 /path/to/scored-reviews.json > benchmark/runs/scored-001/comparison.json
```

The comparison identifies each run and reports quality, critical failures, timeouts, completions, review effort, clarifications and available usage by arm. Quality uses the mean criterion fraction over all planned runs. Completion rate and technical failure rate share the planned-run denominator, with budget skips shown separately. Wall-clock time covers driver execution and trusted checks. Compare paired completion times only where both runs completed. Verify the release pin and condition counts against the retained run manifest. Publication requires a favorable reviewed result, owner approval and one shared result version for all public summaries.

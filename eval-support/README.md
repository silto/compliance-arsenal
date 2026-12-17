# Local evaluation setup

Use macOS with Command Line Tools, Node 24.15 or later in the 24 series, and a signed-in Codex desktop CLI on PATH with access to GPT-6.3 Astra. Run from the repository root.

```sh
npm ci
npm ci --prefix eval-support
npm test
```

No API keys or environment variables are required. `npm run eval` and `npm run benchmark` spend Codex tokens. Model requests reach OpenAI and the candidate can perform live public web research. Use only synthetic data. The [launcher](promptfoo.mjs) disables Promptfoo sharing, remote generation, telemetry and caching.

## What runs

Promptfoo owns the provider matrix, filters, repeats, scheduling, JavaScript checks, rubric grading, local database and JSON export. The [target provider](target.mjs) keeps a real agent thread and captures the checkout. Its [macOS adapter](native.mjs) checks the sandbox, skill inventory, model, tools and account before sending a request. Network access from commands is blocked. The owner and judges use [Promptfoo's Codex provider](https://www.promptfoo.dev/docs/providers/openai-codex-app-server/) with separate tool-free threads. The hosted [simulator](https://www.promptfoo.dev/docs/providers/simulated-user/#remote-generation) is disabled. [Transport checks](signed-in-provider.mjs) depend on two internal provider methods. Recheck them when updating the pinned Promptfoo version.

Each run prints its private directory under the selected suite's ignored `runs/`. Start with `report.json`. Look at each row's assertion reasons and follow `response.metadata.record` for the inventory, turns and final files. Review packets contain selected command excerpts. A missing excerpt warrants checking the raw capture. A model verdict can be wrong. Treat provider errors, unavailable evidence and exhausted limits separately from a failed assertion. Promptfoo can exit 100 for completed runs with negative results.

A study uses local synthetic Git repositories with no remote. Temporary workspaces are removed after each session. The retained results include simulator facts, prompts, local paths and code. Do not share that folder or publish it with the skill.

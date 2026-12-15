# Test the skill

From the repository root on macOS, use Node 24.15+ (24.x), Command Line Tools and signed-in Codex. The first run installs missing dependencies. No API keys or environment variables are needed.

```sh
npm run eval
```

This builds and verifies the current skill, runs a synthetic desktop assessment and grades the work and explanations. Local Promptfoo uses your Codex allowance. The terminal prints the verdict and the path to `report.json` under `evals/runs/`.

| Optional command | What it checks |
| --- | --- |
| `npm run eval -- resume` | Can a new session pick up a saved assessment? |
| `npm run eval -- regression` | Eight read-only cases covering first use, refusals, direct questions and proportionate advice |
| `npm run eval -- all` | Core, resume and regression on one build |
| `npm run eval -- reader` | Can a novice identify the next action? Uses 12 readbacks and 12 judgments |
| `npm run eval -- smoke` | Is the harness wired correctly? No model calls |

Read the final summary. Exit 2 means a failed task or reader calibration mismatch. Exit 3 means the work passed but the reader found unclear decisions. Exit 1 means the run could not be verified. A model cannot prove that a novice understood.

[Compare with and without the skill](../benchmark/) · [How grading works](../eval-support/METHOD.md) · [Recover interrupted grading](../eval-support/README.md#recover-interrupted-grading)

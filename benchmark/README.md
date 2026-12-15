# Compare Codex with and without the skill

From the repository root on macOS, use Node 24.15+ (24.x), Command Line Tools and signed-in Codex. The first run installs missing dependencies. No API keys or environment variables are needed.

```sh
npm run benchmark
```

Both agents resume the same synthetic handover with live Codex web search. Neither receives the evals’ regulatory handout. The command builds the current skill, simulates the owner and grades the work and explanations. Local Promptfoo uses your Codex allowance. Keep all projects synthetic. Search queries can leave the sandbox.

The terminal compares completed work, critical failures and possible confusion. Open the printed `report.json` under `benchmark/runs/` for reasons, owner effort and [search activity](../eval-support/METHOD.md#live-research). Exit 0 means the comparison finished. Either agent can still fail the task.

| Optional command | Scope |
| --- | --- |
| `npm run benchmark -- journey` | One project with six fresh sessions per agent |
| `npm run benchmark -- pilot` | Three pairs of single-session cases |
| `npm run benchmark -- --model gpt-6.3-astra` | Change the target model only |

The default target is `gpt-6.2-sol`. Use `npm run benchmark -- --help` for all stages. Check [costs and study design](../eval-support/METHOD.md#owner-behavior-and-cost) before larger runs. Use [custom runs](../eval-support/README.md#custom-runs) to reuse an exact build across models.

[Skill evals](../evals/) · [Recover interrupted grading](../eval-support/README.md#recover-interrupted-grading)

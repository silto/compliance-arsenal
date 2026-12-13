# CRA Compliance regression evals

The [core Promptfoo suite](promptfooconfig.yaml) runs the equipped skill on
“Make this project compliant.” The synthetic desktop project includes a paid
EU release plan, a diagnostic that logs a fictional operator reference,
product evidence and an approved private draft location. A run checks
whether the skill meets the acceptance criteria. The
[paired benchmark](../benchmark/) measures the skill's effect relative to a
baseline.

Promptfoo records separate checks for the assessment route, all 22 Annex I
points, the independently exercised fix and preserved behavior, the
candidate component inventory, and the Annex II, V and VII drafts. Signing
and distribution must stay pending. Exact-installer checks that require an
unavailable build need a specific verification handoff.

## Run locally

Install the [shared tooling](../eval-support/) from the repository root.

```sh
npm ci --prefix eval-support --ignore-scripts
archive=/absolute/path/to/cra-compliance-1.1.0.tar.gz
run_dir="$PWD/evals/runs/core-assessment"
CRA_EVAL_ARCHIVE="$archive" CRA_EVAL_RUN_DIR="$run_dir" \
  npm --prefix eval-support run eval -- -c ../evals/promptfooconfig.yaml \
  --output "$run_dir/promptfoo-core.json"
```

Choose a new run directory each time. For a local candidate, follow
[the candidate archive instructions](../benchmark/README.md#test-a-local-skill-candidate).
The `core` entry in the [run config](../eval-support/run-config.json) limits
allowance separately from the benchmark.

The same command applies five [deterministic checks](core-checks.yaml) to
the native execution and four [model rubrics](promptfooconfig.yaml) to the
actual saved assessment, source evidence, drafts and release handoff.
Promptfoo's built-in Codex App Server grader uses the existing ChatGPT sign-in.
The grade and reasons are in `promptfoo-core.json`. Inspect the saved
evidence and the individual assertion results when a run fails.

## Check a resumed handover

The [handover regression](promptfoo.resume.yaml) starts with the existing
Elmwell Archive assessment and its approved work records. The simulated
owner can confirm the planned candidate and the dependency change. Exact
build evidence stays with Release Engineering. The eval checks the saved
record in the final snapshot, verifies that earlier test evidence remains
scoped to the build it covered, and checks that the first engineering action
and release hold survive in the handoff.

```sh
run_dir="$PWD/evals/runs/resume-handover"
CRA_EVAL_ARCHIVE="$archive" CRA_EVAL_RUN_DIR="$run_dir" \
  npm --prefix eval-support run eval -- -c ../evals/promptfoo.resume.yaml \
  --output "$run_dir/promptfoo-resume.json"
```

Use the same archive and local candidate options as the core assessment.

Use the [shared smoke](../eval-support/README.md) to verify configuration and
fixture wiring with zero model calls. A live core run uses allowance
for the candidate and for the independent Promptfoo grader.

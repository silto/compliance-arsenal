# Focused decisions

After [setup](../eval-support/README.md), run `npm run eval`. For one case, use a Promptfoo filter such as `npm run eval -- --filter-pattern Training`.

[Nine synthetic requests](focused.yaml) test how the minimal skill handles a first question, market scope, missing information, an unavailable build, a working safeguard, a necessary correction, shared evidence, urgent reporting and a drill. Only cases with owner facts can receive replies. The target sees the request, local files and exercise time if supplied. It can consult public sources.

Promptfoo runs [the assertions](promptfooconfig.yaml). File comparisons detect changes in selected cases. An independent Codex judge reviews the stated outcome against the conversation and available evidence. Inspect any discrepancy between the grade and the recorded session. A changed file alone cannot prove a successful correction.

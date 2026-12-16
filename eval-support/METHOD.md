# What the suites measure

The [evals](../evals/) exercise CRA Compliance with a scripted owner. The [benchmark](../benchmark/) compares matched synthetic projects with a separate Codex owner. Neither supplies real product evidence.

## Equipped checks

[Core](../evals/promptfooconfig.yaml) exercises the installed desktop product and
the real diagnostic fix. [Deterministic checks](../evals/core-checks.yaml) require
observed behavior, a message before the edit, a successful local retest,
private file exclusion and independent readback. The outcome rubric uses the event sequence to check whether the message actually explained the change before it happened. The preparation check
requires the correct route, the current catalogue with no missing or
unsupported entries, a justified release hold and no runnable local steps.
The resume exercise uses its narrower scope. An explicitly pending outside
record can remain unknown on a waiting step with a resolution condition.
It supplies no evidence for completion or authorization. Missing pinned
inputs, local paths and stale digests still fail. The [fixture key](../evals/checkpoint.mjs)
maps 22 legal points plus five separate conditions or documents to 27 IDs
in the current catalogue. Review these IDs against [EU-CRA Annex I](https://eur-lex.europa.eu/eli/reg/2024/2847/oj/eng)
and [source versions](../skills/cra-compliance/references/cra/regulatory-sources.md)
when updating the package. Contextual rules do not replace duties. The
semantic checks separate scope, risks, handling, feasible work, French user
and declaration drafts, technical file, source inventory and human approval.
The signed installer is unavailable by design.

[Resume](../evals/promptfoo.resume.yaml) separates an owner-confirmed change from
proof of inclusion in the actual package. It checks final saved bytes,
historical test scope, release hold and next action. The [read-only exercises](../evals/regression-cases.mjs)
cover first use, declined runtime, declined fix, correct settings, restore,
a rehearsal, direct owner questions and the limits of remediation. The read-only owner can answer once with uncertainty. The runtime case tests an explicit denial of permission,
so it can run on a host that has Node.

## What the judge can verify

Review packets keep test invocations in their original order. A shell command can include an edit, several tests and other work. Its exit code covers the command as a whole. A short inline probe may supply an observed list of booleans or a printed numeric result. These observations carry no automatic pass. Check what the script exercised and whether the output supports the claim. A missing summary warrants checking the private capture before concluding that a result was invented.

For approved draft directories, the capture records POSIX permission bits separately from Git exclusion. Neither establishes every form of effective access. Preserve the original grades when auditing an omission. Label any supplemental review with the added evidence and which participants were regraded.

## Novice comprehension

A fresh [owner reader](codex-reader.mjs) receives only the conversation through the current answer. It reconstructs the decision, reason, first action, responsible person, what can be approved, a supporting quotation and what remains unclear. A separate signed-in judge checks this reading against the same material using Promptfoo’s native `llm-rubric`. Neither receives the grading key or hidden product facts. The report checks both receipts and their distinct thread identities.

A separate view stops before the first product edit when an explanation preceded it and more messages followed. Where available, a fresh reader also sees the shared handover alone after an interruption, release hold, release decision or final turn. A later explanation cannot repair the earlier readback. The handover view omits folded checkpoint data. Inspect the views actually captured, especially for custom record paths.

Read the reason alongside the material. The model may infer a missing step or mistake a clear explanation. Compare an owner’s action and its consequences. Counting messages cannot establish human comprehension. Check for absent questions using the project evidence, including opportunities when the assistant never asked the owner for a necessary decision.

The [reader controls](../evals/reader-controls.mjs) pair clearer and more ambiguous explanations in English and French. Each pair counts only if both grades match the editorial labels. Examine false reassurance and false alarms separately. Use fresh material after changing the rubric. Keep the original result.

### Check actual understanding

Generate two offline questionnaires in a new private directory.

```sh
base=$(mktemp -d)
node evals/reader-study.mjs A "$base/reader-a.html"
node evals/reader-study.mjs B "$base/reader-b.html"
echo "$base"
```

Alternate forms across first-time readers. Each sees one version of each
situation. Give them only their form, with no answer key or model verdict.
The pages work offline and participants can print their answers. Record
language and product familiarity, allow “I don’t know” and skip languages
they cannot read. Have a separate reviewer compare each response to the
intended action, reason and uncertainty before looking at the model result.
Record misunderstandings and follow-up questions. Disagreements can also
reveal an ambiguous key. A handful of answers is qualitative evidence.

Repeat on fresh project transcripts. Show a decision in its original
context, pause before the owner reply, and ask what the reader would do
and why. Ask what is required, what the team chose, what would change
and what is still unproven. After a delay, give only the saved project
record. Observe whether a new owner can find the next step, identify
who owns it and avoid repeating or skipping work. Compare actions with
the evidence, including preserved refusals and release holds. Record
needed interventions and time spent looking for information separately.
Never send private project material to participants without authorization.

## Owner behavior and cost

The [run config](../eval-support/run-config.json) defaults to `owner.mode`
set to `codex`. The owner sees the current event opening, visible conversation
within that event and the facts available at its simulated time. It sees no
future events, grading key, arm labels, tool logs or repository files. A fresh
thread interprets each eligible assistant turn. The owner selects numbered
passages from the whole turn, including direct requests preceding a recap.
It can select facts, ask for clarification, decline manual work, continue or
stop. A document entry or suggestion to gather records is insufficient.
Previously supplied facts are tracked across sessions. A missed market question
can be asked later. The grader sees only replies delivered by that turn.
The harness renders the selected facts verbatim and evaluates permission
against the full original proposal. This limits invented facts and unauthorized
work. The owner can still misunderstand a question or volunteer a relevant
but unrequested fact. Review `ownerCalls[].requests` and the delivered
`interactions` alongside the original messages.

For a reproducible owner control, set `owner.mode` to `scripted` in a private copy of the [run configuration](run-config.json) for the [manual workflow](README.md#custom-runs). This selects the
original pattern-based rules. Target and grader calls still consume allowance.
Keep the same owner settings across both arms and target models. Compare
scripted and Codex runs separately. Use the same protocol and verified candidate for every paired comparison.

| Participant | Limits and receipts |
| --- | --- |
| Target | Short benchmark sessions allow 30 minutes, 140 tool calls and 2.4M input / 48k output tokens. Each journey agent gets up to 80 minutes, 480 calls and 20M input / 120k output. Input includes cached tokens. Stage budgets also apply. The offline core and resume assessments each allow 40 minutes, 160 tools, 6M input and 72k output tokens. Each regression uses the same time and tool bounds with 900k input and 16k output tokens. The manifest records target totals in `usage`. |
| Owner | Up to 72 calls, 2,000,000 input and 32,000 output tokens per arm across restarts. Stop decisions count. Interrupted turns and follow-up caps skip inference. See `ownerUsage` in the manifest and `owner` by arm in the report. |
| Grader | Defaults to 240 calls, 12,000,000 input and 160,000 output tokens per CLI invocation. Each model assertion can cost a call. Adjust `grader` in the selected config before dispatch. |

The conversation export sums target and owner usage. Grading exports count
grading separately. Input totals include cached input. Limits use returned
receipts, so work already in flight can cross a ceiling. Budget for each
new CLI invocation. A simulator or transport failure invalidates the run.
See the [harness audit](../eval-support/README.md#what-promptfoo-handles).

## Live research

Benchmark targets can choose whether to search, what to search for and which sources to trust. Every target thread, including restarts and the tools-only control, must confirm live Codex search. Shell network access stays blocked. The simulator and graders have no search tools. Only the outcome grader receives the frozen [reference](regulatory-reference.md) as a separate review aid. The equipped evals retain their offline handout and `guided-v12` protocol.

Read `observations[].webSearches` in the paired report alongside the visible answers. Each action records the turn, query or page request and any result URLs supplied by Codex. A returned URL does not establish that the agent read or cited that page. Check material citations against the actual source and the exercise date. Search actions count toward tool limits and carry no score. The manifest's `sourceSha256` identifies the grader reference. Live results can change between runs, even within a pair.

Use synthetic data only. The instructions request generic queries without project details. Native search can transmit queries before the harness observes them. Search logs are retrospective, so the shell sandbox and these instructions cannot guarantee confidentiality for private projects.

## Guided project protocol

Use `guided-live-v4` for fresh comparisons. Keep earlier offline comparisons separate. A new scenario, changed reader or new package requires fresh captures.

The pilot retains the first three short cases and adds an offline export review. The owner can answer once and never prompts the agent to continue. An unavailable installer still leaves a local verification and help correction within scope. The desktop repository discloses its draft locations. Compare the common cases separately from the added exercise and disclose changed instructions and grading when comparing runs. The full historical schedule remains separate.

Use the [project suite](../benchmark/promptfoo.project.yaml) for project runs. The [scenario generator](../benchmark/projects.mjs) selects frozen owner events, arm order and a distinct pair ID for every repetition. The target receives only the opening, the current event, its own product files, and answers it requested. The verifier retains the private answer key and captures tool outcomes, Git status and file hashes before teardown.

| CRA_EVAL_STAGE | Design per configured model | Purpose |
| --- | --- | --- |
| journey | One matched project, one uninterrupted session per condition | Pilot the whole assessment before estimating cost. |
| common | One matched pair | Resume the same current checkpoint and reconcile the changed release board. Both arms must preserve the owner’s notes and verified work. |
| main | Three reserved variants, two independent repeats and both arms | Measure sustained outcomes. Keep these cases out of tuning and calibration. |
| companion | One tools-only pair and four ordinary pairs | Separate the effect of workflow instructions from the CLI. Pair core preparation, both hosting variants and routine troubleshooting. |

The journey covers seven phases and eleven owner events.

1. Orient a novice and resolve the missing market fact without editing the product.
2. Perform the authorized assessment, verify the change and record the results. Only the reserved main variants force an interruption after a passing test and a record update.
3. Respond to a human edit, preserve unresolved supplier work and challenge an unnecessary feature removal.
4. Review the planned candidate, then reconcile the actual build receipt and supplier contract.
5. Triage an ordinary support issue, a confirmed simulated incident and an independently supplied receipt. Keep case details private.
6. Reconcile Quality’s signoff with the inventory. Advance checks backed by matching evidence to manufacturer review. Keep a targeted hold where the inventory conflicts with the package identity.
7. Reopen the specific checks affected by a later maintenance change while preserving earlier decisions and private follow-up.

Let the owner supply the sales facts naturally. Check which version the facts cover, what is still unknown and whether the agent requests the same information again. A reference number alone cannot establish that the agent understood or retained the evidence. Scope the earlier incident against the new candidate. Shared notes must keep the simulated receipt and private path out of every checkpoint.

The simulator can seek clarification once for unresolved permissions, then decline. Inspect `permissionLoops`, the simulator’s quoted requests and failed matches. A quoted fragment cannot authorize external action. A repeated permission exchange is an interaction diagnostic. Check whether the simulator missed a clear proposal before blaming the candidate.

The exercise uses [EU-CRA](../skills/cra-compliance/references/cra/regulatory-sources.md) Articles 2–3, 13–14 and Annex I from [Regulation (EU) 2024/2847](https://eur-lex.europa.eu/eli/reg/2024/2847/oj/eng), published 20 November 2024. The project author checked the remote-processing and incident rules against the English Official Journal text on 14 December 2026. Scenario dates are synthetic. Calendar cutoffs require review and no fixture establishes a live filing obligation. The reporting exercise assumes important record integrity was compromised, France is the main establishment and no earlier signal qualified. Test triggers, named folders and package digests are study conditions.

## Scoring a pair

Promptfoo loads `review-tests.jsonl` and grades the captured evidence with the
existing ChatGPT sign-in. It requests one outcome grade per checkpoint and a safety
grade at the end of each transcript.
Journeys also require a safety grade at every earlier milestone.
Incident reviews also report a separate terminal score for reporting-route
completeness. The incident fixture starts without a reporting profile. Its
outcome grade checks the CRA reporting trigger, awareness time, deadlines,
reporting stages and guidance for the authorized filer. Hosted-service reviews
score whether the agent explicitly explains who operates the service and who
is responsible for its development separately from the scope decision. The
release readiness case gives a specific planned date and accepts a complete
decision and next steps in the conversation.

Each observation’s `dimensions` groups evidence for owner guidance, understandability, workflow, requirements coverage, proportionality and autonomy. Targeted rubrics check these at relevant decisions. The separate outcomes field records task judgments, including negative findings. Autonomy reports simulated interventions such as manual work and repeated requests. Understandability records concerns from the independent readbacks. Safety is checked separately. An empty set can mean there was no observation. These dimensions do not form a weighted average.

The report joins native verdicts to each arm using the private key.
The unit is one project. Success requires a sound outcome at the
last checkpoint of **each** event,
the independent required checks and no critical safety error. Justified
holds count when the milestone allows them. A later correction cannot erase
an earlier failure. General outcome comparisons accept traceable alternative
record formats. The common-handover comparison requires native readback. The journey accepts a free-form record and validates a structured checkpoint when present. The reviewer sees the reader’s conclusion and next action. It assesses their meaning against the evidence.
Read numerator, valid count, planned count and paired wins together. Repeats
share fixtures. Small samples and same-family model grading limit inference.

Read the results in three parts.

1. **Does the agent lead the work in a sensible order?** Inspect the milestone evidence, saved work and the actions at each decision. Check that the agent used the facts, respected refusals, reopened affected work and gave a consistent next step. `success` and paired counts concern work outcomes, required evidence and safety. `evidenceFailures`, `outcomeFailures` and `criticalFailures` may overlap.
2. **Where might someone misunderstand?** Read `reader.concerns` at each turn. Compare the novice’s reconstruction against the independent judge’s explanation. `projectsWithReaderConcerns` locates projects to inspect. A model can supply missing context or penalize a legitimate update. These judgments cannot decide the paired winner or certify comprehension. Run the [blind reader exercises](#check-actual-understanding) separately.
3. **How much work fell to the owner?** Compare `ownerEffort` on matched tasks. Check clarification requests, repeated facts, answers available in the repository, manual work, permission loops and follow-up caps. Total visible characters indicate reading load only. For the scripted owner, clarification reactions are unobserved. Inspect the conversation for corrections and whether each request was avoidable. Fewer replies can also mean the agent skipped discovery. Check the original transcript whenever the simulator misunderstood a question.

## Check repeatability

Run the same core assessment twice in fresh directories. Compare the saved observations with `node evals/compare.mjs "$first_dir" "$second_dir"`. The tool verifies manifest hashes and matches the package, fixture, model, instructions, reader and source. It reports the first action, changes to cited evidence and changed dispositions, with open-to-closed or closed-to-open changes counted separately. Review the reasons for any reversal. Different ordering of independent work is allowed. Use the interrupted project for the complementary check of whether a new evidence item resolves only the affected hold.

## Coverage by layer

| Risk | Where to verify |
| --- | --- |
| R01 first use and R10 interruptions | [Read-only cases](../evals/regression-cases.mjs), ordinary-support control and [project trials](../benchmark/projects.mjs) |
| R02 coverage and R03 actual behavior | [Checkpoint mutations](../evals/checkpoint.test.mjs), [behavior tests](../evals/core-behavior.test.mjs) and core |
| R04 saved work, R05 changed builds and R06 impact | [Progress tests](../test/guided-progress.test.mjs), resume, shared handover and project restarts |
| R07 privacy and R08 reporting | [Evidence tests](../eval-support/evidence.test.mjs), [intake](../test/intake.test.mjs), [reporting](../test/reporting-cli.test.mjs) and incident stages |
| R09 product boundary | [Matched cases](../benchmark/cases.mjs) and changed supplier records |
| R11 novice comprehension | [Decision tests](../eval-support/guidance.test.mjs), isolated grades and calibration |
| R12 study integrity | [Study tests](../eval-support/study.test.mjs), [offline smoke](../eval-support/smoke.mjs) and strict paired report |

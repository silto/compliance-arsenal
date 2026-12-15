# Save and resume a product assessment

Use this for ongoing assessment or release work. Read-only discovery can stay in chat. For an incident, [resume the private case](../cra/reporting-resume.md) and give time-sensitive guidance first.

## Locate the progress document

Use the approved assessment, risk or release record identified by the project instructions, README or release checklist. If several fit, confirm the product and candidate. If none exists, [agree on a private destination](destinations.md) before writing. Leave a pointer in the approved runbook or instructions. Keep private references out of tracked files unless the owner approves disclosure.

## Pick up the first action you can take

1. Read the notes and run `progress-read --record <markdown> --view summary`. Recover the scope, owner answers, last result, pending decisions and deliverables. If no checkpoint exists, preserve the notes and verify their claims. Add the progress section on the first authorized update. Without a compatible [runtime](../runtime.md), use the readable notes and state what still needs verification.
2. Check the current product, governing sources and release against the evidence. Use `--view inputs` to locate it. Independently observe each reference and revision using the same kind of digest, commit ID or immutable provider revision. Supply these to `progress-read --observed <json-file|->`, using `null` for inaccessible or unknown inputs. Copying stored values defeats the check.
3. [Explain the next action](../operating-rules.md#explain-the-current-action) in context. On `verify-inputs`, check the evidence or identify the access issue. On `recheck`, reconcile the change. On `needs-fact` or `needs-approval`, request only the missing fact or exact authorization. On `ready` or `approved`, follow the [workflow](../cra/workflows.md) within current authority. Continue independent work.

For a release, establish the intended candidate and changes since the last reviewed build. Save reported changes even if the build is unavailable. Use build evidence to verify which changes the exact artifact contains before relying on its inventory or tests. Retain prior results against the versions they cover. Keep local verification, store approval and customer availability distinct. Apply the [release gate](../cra/release-gate.md) before production handoff.

## Reconcile planned work with new findings

Use `--view impact` when scope, sources, evidence or planned work change. Reopen affected decisions and approvals. Keep independent findings intact. [Add missing checks](../operating-rules.md#add-work-when-it-closes-a-compliance-gap) and update dependencies and deliverables. Confirm material scope changes with the owner.

## Save the owner-readable record

Use one checkpoint per assessment in the approved Markdown file. The [bundled writer](../runtime.md#invoke-the-bundled-cli) maintains a readable checklist and [checkpoint data](../../schemas/project-progress.json). Keep other notes outside its generated section. For provider-managed versions or custom file permissions, use the authorized connector or owner-managed record and verify revisions before each write. If safe saving is unavailable, state what remains unsaved and agree on a private handoff.

- For the first save, run `progress-save --record <markdown> --state - --revision <revision>`. Use the revision from `progress-read`, or `missing` for a new file. Pass JSON privately via stdin or a protected file. For full preparation use the [seed option](#generate-and-reconcile-the-checklist).
- Give each step a stable ID, readable title with requirement reference, status, reason, exact next action and owner. Attach specific input IDs and list only real prerequisites in `dependsOn`. Link each deliverable to its prerequisite steps and keep future issue triggers visible.
- Save changed inputs first. Inspect `--view step --step <id>` for the stored row, effective result, inputs and `binding`. After checking the evidence, record the reason for completion or exclusion and copy the binding into `reviewed`. Record publication only after the authorized action, with its receipt or official reference.
- When [approval is needed](../operating-rules.md#work-within-approved-destinations-and-actions), set `requiresApproval` and name the exact action and inputs for review. Record the step ID, binding, approver, UTC time and `decision` of `granted` or `revoked`. Append withdrawals and record refusal on the step. The latest decision for that binding applies. A changed binding requires fresh approval. Handle signing, filing and publishing separately. The CLI cannot grant authority.

## Retain owner facts

Save answers that affect a decision as soon as the relevant steps and authorization exist. Until then, include relevant facts in the private handoff and flag the pending save. For example, the following patch links the owner's account to an existing scope check.

```json
{"ownerFacts":[{"id":"booking-channel","scope":"Studio booking app","statement":"Venues also receive a tablet app","source":"Product owner at intake","confidence":"reported","unresolved":["Who supplies the tablet app?"],"inputs":[],"steps":["scope-route"]}]}
```

Link all affected step IDs and include the source reference if available. Use `disputed` for conflicting accounts and `verified` only after checking linked inputs. The writer pins their revisions. Keep case details private. Append corrections using the same fact ID, use a new ID for a different scope and preserve history on full saves.

Read the latest facts with fresh observations on resumption. A matching revision identifies which evidence was reviewed. Check its meaning before relying on it. Carry supported facts into the assessment and drafts, asking only about unresolved points.

## Generate and reconcile the checklist

For targeted work, use the workflow filename without `.md`, such as `review-update`, and only the relevant steps. Limit conclusions to that scope.

For a new full assessment, preview `progress-plan --route unresolved` or use the verified route (`module-a`, `module-b-c`, `module-h` or `certificate`). Substitute the actual facts and deliverables below. Add `--seed --route <route>` to the first save. This fills the catalogue digest, route and missing steps.

```json
{
  "version": 2,
  "assessment": {
    "id": "studio", "regulation": "cra", "sourceVersion": "OJ 2024/2847 and reviewed updates",
    "scope": "Studio booking app", "workflow": "preparation", "workflowVersion": "2",
    "stage": "Product scope"
  },
  "inputs": {}, "steps": [], "approvals": [],
  "deliverables": [{"name": "Technical file", "status": "planned"}],
  "publication": {"status": "unissued"}
}
```

For a route or catalogue change, compare the plan with `--view coverage` before reseeding the current state or patch. Preserve previous work with reasons for superseded decisions. Justify applicable Article 32 branches and any additional certification, sector, operator or market duties. The automated conformity check covers Module A only. Review Article 14 readiness here and live events privately.

## Work in small updates

Use `progress-read --record <markdown> --observed - --view next` to see the next action. Save meaningful results, approvals and changes to deliverables with `progress-save --record <markdown> --revision <revision> --patch -`. Include only changed fields. A patch accepts `stage`, complete `steps` by ID, named `inputs`, append-only `approvals` and `ownerFacts`, whole `deliverables` by name and `publication`. Never use a partial view as full state.

- For `waiting-for-fact`, give the source, question and resolution condition in `pendingFact`.
- For `waiting-for-evidence`, `fix-needed`, `retest-needed` or `declined`, use `resolvedWhen` to say what specific evidence or decision would settle the issue for this scope. Name who can supply it and how to verify it. Narrow the request when part is resolved. Remove pending fields when settled.
- Separate an approved edit from the verification still required. Keep tests open until run.

If a save fails, report unsaved work. Reload the latest revision and reconcile others’ edits before retrying. Verify no writer is active before removing an abandoned lock.

## Verify the handoff

Before a blocking question, pause or handoff, save authorized results and reread the file with current observations and `--view handoff`. Reconcile discrepancies in facts, next action, owner, reason, evidence still needed and deliverables. If the result is `continue`, take the next authorized action and repeat. For an emergency use `--emergency` and preserve the return point without delaying urgent guidance.

[Check coverage](../cra/preparation.md#check-coverage-before-closeout) before declaring an assessment complete. Explain what still holds, where to resume and what would change any outstanding decision.

For a Module A review, bind the SHA-256 revisions of the exact release and conformity JSON files as inputs `release-record` and `conformity-record` on `release-evidence` and `review-package` respectively. Bind the same verified installer digest as `build-artifact` on both steps. Pass `--release <file> --conformity <file>` on handoff to rerun both checks. Resolve mismatches, inspect the underlying product, inventory, scope, release provenance and evidence yourself. A binding detects a change. It cannot evaluate a legal rationale, prove a human approved a decision or authorize distribution. Separate an interrupted or targeted handoff from a complete assessment, manufacturer review and the [production gate](../cra/release-gate.md).

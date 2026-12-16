# Save and resume a product assessment

Keep read-only discovery in chat. For an incident, [resume the private case](../cra/reporting-resume.md) and give time-sensitive guidance first.

## Locate the progress document

Use the approved assessment, risk or release record identified by the project instructions, README or release checklist. If several fit, confirm the product and candidate. If none exists, [agree on a private destination](destinations.md) before writing. Leave a pointer in the approved runbook or instructions. Keep private details out of shared notes.

## Pick up the first action you can take

1. Read the owner notes and visible handover. Run `progress-read --record <markdown>` for a summary. If there is no checkpoint, preserve existing notes and verify their claims. Without a compatible [runtime](../runtime.md), use the readable notes and state what remains unverified.
2. Use `--view inputs` to locate evidence. Independently observe each reference and revision using the original digest method, commit ID or immutable provider revision. Supply `--observed <json-file|->` to subsequent reads. Map each input ID to `{"reference":"…","revision":"…"}` or `null` if inaccessible. Copying stored values defeats the check.
3. Check `decision` alongside `next`. When a decision matters now, first check existing answers and evidence. **Ask the remaining question directly in chat.** [Explain the requirement](../operating-rules.md#explain-the-current-action), why the answer matters and who can help if needed. Recording a question does not ask it. Keep independent work moving.
4. On `verify-inputs`, check the evidence or identify the access issue. On `recheck`, reconcile the change. On `ready` or `approved`, follow the [workflow](../cra/workflows.md) within current authority.

Use the smallest relevant view. Summary and handoff show up to five recent answers and five blockers, with counts. Use `--view facts` for all current answers, `--view queue --offset 0` for eight pending actions at a time and `--view step --step <id>` for one decision and its evidence. Use `--view full` only for a complete export or audit. Avoid reading or rewriting the folded data by hand.

## Reconcile planned work with new findings

Keep `assessment.id` stable for this product boundary. Use separate records for distinct assessments. The scope description and stage are display text. **Record substantive changes as specific owner facts or evidence inputs**, then check `--view impact`. Confirm material scope changes with the owner. [Add missing checks](../operating-rules.md#add-work-when-it-closes-a-compliance-gap) and update affected decisions, approvals and deliverables.

Link an input to a step only if a change to that input could change its conclusion. A release plan belongs on the candidate check. A local test depends on source and test revisions. Evidence of installed behavior depends on the exact artifact. A support decision can cover multiple builds. Avoid attaching general background to every step.

When the release changes, establish both which version is planned and what changed since the last review. If the records leave a gap, ask the owner what they know. Explain which earlier checks might need repeating and why. Save reported changes even before the build exists. Keep earlier results against the versions they cover. Verify inclusion, inventory and affected tests against actual release evidence. Keep local verification, store approval and customer availability distinct. Apply the [release gate](../cra/release-gate.md) before production handoff.

## Save the owner-readable record

The [bundled writer](../runtime.md#invoke-the-bundled-cli) maintains a short handover and the detailed register together in one Markdown file. The writer stores catalogue defaults by reference. Keep owner notes outside the generated section. For provider-managed versions or custom permissions, use the authorized connector or owner-managed record and verify revisions before each write. If safe saving is unavailable, state what remains unsaved.

Use `progress-save --record <markdown> --state - --revision <revision>` initially. Pass the revision from the read, or `missing` for a new file. Pass [state](../../schemas/project-progress.json) privately via stdin or a protected file. For full preparation use the [seed option](#generate-and-reconcile-the-checklist).

Give each new check a stable ID, readable title with requirement reference, status, reason, action, owner, input IDs and genuine prerequisites in `dependsOn`. Link each deliverable to its prerequisite steps and retain future issue triggers.

## Retain owner facts

Save material answers as soon as the relevant steps and authorization exist. Until then, include relevant facts in the private handoff and flag the pending save. For example, patch the owner's answer onto the affected scope check.

```json
{"ownerFacts":[{"id":"booking-channel","scope":"Studio booking app","statement":"Venues also receive a tablet app","source":"Product owner at intake","confidence":"reported","unresolved":["Who supplies the tablet app?"],"inputs":[],"steps":["scope-route"]}]}
```

If a fact has `needsReconciliation`, all its linked checks have a disposition. Review the earlier question against that evidence. Append a correction with the same fact ID, update `unresolved` and recheck affected conclusions. If a separate question is still live, link it to its own pending check. Never infer an answer just because the other work is complete.

Link all affected steps. Use `disputed` for conflicting accounts and `verified` only after checking linked inputs. The writer pins their revisions. Append corrections using the same fact ID. Use a new ID for a different scope. Retain the source and explain what the answer established.

## Generate and reconcile the checklist

For targeted work, use the workflow filename without `.md`, such as `review-update`, and only the relevant steps. Limit conclusions to that scope.

For a new full assessment, add `--seed --route unresolved` to the first save or use a verified route (`module-a`, `module-b-c`, `module-h` or `certificate`). This fills the catalogue digest, route and missing checks. Substitute actual product facts and deliverables.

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

For a route or catalogue change, compare `progress-plan --route <route>` with `--view coverage` before reseeding. The plan lists IDs by default. Keep earlier work with reasons for superseded decisions. Justify applicable Article 32 branches and any additional certification, sector, operator or market duties. The automated conformity check covers Module A only. Review Article 14 readiness here and live events privately.

## Use one result for several checks

Before requesting another report or test, identify which decisions the current evidence could settle. Compare its product, date, build and actual observations with each requirement. Save the input once. For example, a test of installation and reset could also inspect which fields are transmitted after opt-in. The same report can support two different findings.

To link it to existing steps, use a patch like this after registering the report as `lab`.

```json
{
  "sharedInputs": ["lab"],
  "steps": [
    {"id":"annex-i-part-i-2-b","status":"open","reason":"Sharing stayed off on first launch and after reset. Check the remaining defaults."},
    {"id":"annex-i-part-i-2-g","status":"open","reason":"Only a status flag was observed after opt-in. Verify whether the service needs that flag."}
  ]
}
```

Give each check its own finding and status. Shared links extend existing inputs and preserve prerequisites. Supply separate patches for different evidence sets. Read the affected rows with current observations, then close only those supported using each row’s own `reviewed` binding. If a report changes, use `--view impact` to recheck the affected decisions. Explain the distinct conclusions together to the owner.

## Work in small updates

Use `progress-save --record <markdown> --revision <revision> --patch -`. Send only changed fields. A patch accepts `stage`, `scope`, named `inputs`, step changes by ID, append-only `approvals` and `ownerFacts`, whole `deliverables` by name and `publication`. Never save a partial view as full state.

- Supply only changed fields for an existing step, for example `{"steps":[{"id":"release-evidence","owner":"Release manager","inputs":["candidate"]}]}`. Arrays replace previous lists. A status change clears prior completion and waiting fields.
- For `waiting-for-fact`, give source, question and resolution condition in `pendingFact`. For `waiting-for-evidence`, `fix-needed`, `retest-needed` or `declined`, use `resolvedWhen` for what would settle the specific issue. Name who can supply it and how to verify it. Leave uninvestigated checks open.
- Save changed inputs first. Read the affected step. If `row.staleWait` remains after reconciling new evidence, close the supported work or narrow the request. To retain a justified wait, patch its condition with `"renewWaits":{"<id>":"<row.evidenceBinding>"}`. Rewording alone cannot renew it.
- After verifying the evidence, record the reason for completion or exclusion and copy the current `row.binding` into `reviewed`. Keep unrun tests open.
- For [approval](../operating-rules.md#work-within-approved-destinations-and-actions), set `requiresApproval` and name the exact action and inputs. Record the step ID, binding, approver, UTC time and `decision` of `granted` or `revoked`. Append withdrawals and retain refusals. A changed binding requires fresh approval. Handle signing, filing and publishing separately. Record publication only with its receipt or official reference.

If a save fails, report unsaved work. Reload the latest revision and reconcile others’ edits before retrying. Verify no writer is active before removing an abandoned lock.

## Verify the handoff

On each batch, inspect the next available work. The queue prioritizes active checks, then untouched catalogue items, then blocked work. Use `coverage.unassessed` to identify untouched rows. Group related checks and investigate them, even if distribution is blocked. A catalogue entry alone cannot establish a product defect.

Before a pause or handoff, save authorized results and reread with current observations and `--view handoff`. Confirm the owner answers, next action, responsible person, reason, evidence still needed and deliverables. Continue available authorized work. For an emergency use `--emergency` and preserve the return point without delaying urgent guidance.

[Check coverage](../cra/preparation.md#check-coverage-before-closeout) before declaring an assessment complete. Tell the owner what still holds, what they need to decide now and where to resume.

For a Module A review, bind SHA-256 revisions of the exact release and conformity JSON files as inputs `release-record` and `conformity-record` on `release-evidence` and `review-package` respectively. Bind the same verified installer digest as `build-artifact` on both. Pass `--release <file> --conformity <file>` on handoff to rerun both checks. Resolve mismatches and inspect the underlying product, inventory, scope, provenance and evidence. A binding detects a change. It cannot evaluate a legal rationale, prove human approval or authorize distribution.

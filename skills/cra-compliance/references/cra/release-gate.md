# Release gate

Open the [saved assessment](../shared/resume.md) before a production build handoff, signing a build for customer distribution, a store submission, moving a production branch or deploying. Identify the affected product, release components, channels and input revisions. Use the agreed rollout scope, including early conformity work the owner wants completed in that release. Record its agreed completion point and legal due date separately. Obtain an explicit owner decision for any change to the agreed early-work scope and record consequences for later releases. Applicable legal duties and urgent security actions keep their own deadlines.

When a separate deployment takes place during the review, verify whether it changes the assessed components, a shared dependency or setting, or any of the candidate's assumptions. Record its evidence with that deployment. If assessed inputs change, reopen the affected rows and approvals. Evidence from an independent deployment does not move the coordinated rollout forward.

## Resolve the checks before build handoff

[Check coverage against the applicable requirements](preparation.md#check-coverage-before-closeout). Record the candidate source revision, the in-scope checklist and the gate result in the checkpoint. Each row needs verified evidence, a fix with a passing check for that candidate, or a supported decision of inapplicability. If a necessary fact, fix, or retest remains open, record **Release on hold**. Show the first blocker, why it matters and the next check or owner decision. Continue authorized local or preview work.

## Verify the frozen candidate

1. When the pre-build checks are resolved, record **Ready to build for release**. Freeze the reviewed source revisions and settings for the affected components. Record the release identity and planned channel sequence. Bind approval to the specific production build or handoff action and its frozen inputs.
2. Verify the actual builds, settings, component inventories and their source links. Use the [build record](release-evidence.md#keep-a-build-record-for-the-next-release) and [release check](release-evidence.md#check-the-record-before-you-rely-on-it). Check provenance and coverage separately from file fingerprints. Link the build identities and evidence to the frozen candidate. If the build or evidence exposes a gap, record **Release on hold**, reopen its affected rows and approvals and retain unaffected results.
3. Before any customer distribution, review the exact artifacts, targets and channel sequence with the owner. Complete the applicable [pre-distribution conformity steps](signing-and-publication.md), including customer information, signature and CE marking, for the release where they are required. Obtain scoped authorization for production actions and record it against the artifacts, release evidence, target and action. Recheck those bindings when resuming. Record separately which channels are still pending.

Compare new evidence with every condition it could settle. Distinguish reviewer attestations from independent checks. Reconcile the checklist, [open questions](../shared/resume.md#retain-owner-facts) and any [private impact review](reporting-resume.md#return-to-an-interrupted-assessment). Preserve evidence history and keep case details private.

When the evidence is sufficient, advance the package to manufacturer review. Explain the [recommended assessment route](applicability.md#explain-scope-timing-and-the-assessment-route) for this product. Tell the owner who can decide for the manufacturer, which evidence to review and what accepting or declining would change. Ask who has authority if unclear. A completed review alone cannot authorize signing or shipment.

## Verify what customers can access

For each approved release action, open the original store or provider record. Verify customer availability and that the app, platform, channel, version and build match the reviewed release. Retain the receipt with the exact build and verify it through the [release evidence workflow](release-evidence.md). Treat upload, store review approval and customer availability as separate states. Continue tracking pending channels until there is evidence of their outcome.

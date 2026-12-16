# Prepare my product for CRA conformity

Start with the exact product or release and the result the user wants. Reuse an existing assessment or [preliminary review](applicability.md). Confirm the manufacturer, scope, applicable timing and proposed conformity assessment route from the evidence. Pause any route-specific work if a missing fact changes that route. Keep live incidents and Article 14 reporting on their own timeline, and use [incident intake](incident-intake.md) for a live concern.

## Brief the manufacturer before reviewing requirements

For a conformity assessment, explain the proposed route, why it fits and who decides. With Module A, the manufacturer reviews the evidence and takes responsibility for the conformity decision. When an external assessment is required, use the [external assessment handoff](applicability.md#hand-off-an-external-assessment) and explain which work the assessor owns.

Introduce each deliverable by purpose and reader as it becomes relevant. Reuse agreed locations and languages. Confirm a new destination before writing. For language choices, [check the applicable requirements](regulatory-sources.md) for each document and market first. Tell the owner which readers need which language and why. Recommend a drafting language. Ask only about remaining choices, such as which language the team uses to maintain its internal evidence.

| Deliverable | What it does and who uses it |
| --- | --- |
| Technical file and supporting evidence · Annex VII | The manufacturer keeps the description, cybersecurity risks, safeguards, checks and evidence for the assessed release. Link the release's software bill of materials, the list of components used for vulnerability handling. |
| Information for users · Annex II | Users need instructions to use and update the product securely, report a problem, and find support and conformity information. Identify which information will accompany the product when due. |
| EU Declaration of Conformity · Annex V | The authorized manufacturer representative reviews the full declaration for the exact product and release and signs it when formal issue applies. If a simplified declaration will accompany the product, identify its link to the full one. |
| Maintenance and reporting handoff | The named lead maintains the records, handles vulnerability alerts and incident reports, and reviews when applicability changes. Explain any reporting or user communication triggered by a real event. |

Use current official sources and the product's EU supply and modification evidence to explain which of these outcomes fits the release.

- **Early preparation.** Produce an internally reviewed evidence set and a complete, printable Annex V declaration marked unsigned and unissued, with the issue and signature fields blank. Explain which future applicability event and manufacturer decision would trigger formal issue, publication or CE marking. [Finish early preparation](signing-and-publication.md#finish-early-preparation)
- **A product covered by the transition rule.** Explain why and when a substantial modification would change the result. Use project evidence to distinguish an agreement to finish early work from a legal deadline. Keep Article 14 and applicable timing visible.
- **Formal conformity due for this release.** Explain which assessment, documentation, signature, accompanying information and CE steps fall before the relevant placement on the market. Hand signing and formal release approval to the authorized manufacturer. [Record signature and publication](signing-and-publication.md#record-signature-and-publication)

## Start the assessment

[Save the briefing in the approved progress document](../shared/resume.md#save-the-owner-readable-record). Carry forward the confirmed scope, route, expected deliverables and any future formal-issue trigger, evidence references, open decisions and next action.

Continue authorized checks and fixes while dossier location or language decisions are pending. Keep engineering findings in the project's approved workspace using its normal evidence records. For private drafts, [confirm a new or changed destination](../shared/destinations.md) before writing there.

Agree on the versions, components, channels and rollout covered by the work. Reuse an existing version where its safeguards and evidence suffice. Coordinate necessary changes across the affected components.

## Work through the requirements

For a full assessment, [seed the plan](../shared/resume.md#generate-and-reconcile-the-checklist) or reconcile an existing one against the catalogue. Include the document and conformity requirements for the route and every `duty` or `document` in [both parts of Annex I](catalogue.md#list-the-annex-i-checks). Keep conditional items open until reviewed. Address urgent issues first. Group related checks and [explain the finding](../operating-rules.md#explain-the-current-action) in terms of its effect on the product.

Read each cited provision and its conditions. Keep a separate conclusion per ID covering each material clause. For Part I point 2, link each decision to the relevant risk or the evidence that the condition is absent. Check details such as automatic updates, notification and postponement under (c), access protection and reporting under (d), and activity recording and opt-out under (l). For Part II, check vulnerability handling throughout support even if no flaw is known. Under Part II(4), cover disclosure, justified delay and the chance to patch.

1. **Investigate a group of checks.** Use the [queue](../shared/resume.md#pick-up-the-first-action-you-can-take) to group checks that use the same evidence. Inspect existing safeguards and [add only necessary work](../operating-rules.md#add-work-when-it-closes-a-compliance-gap).

   - **Product behavior.** Establish the baseline. Run a focused authorized check, including failure conditions or limits relevant to the risk. Avoid invented thresholds. Before editing, explain the gap, why this change addresses it and how you will verify it. Then [bind required approval](../shared/resume.md#save-the-owner-readable-record) and keep the finding open until retested. Verify the correction and behavior that should stay intact.
   - **Procedures.** Distinguish commitments, adoption and verified operation. Name who must adopt a draft. Check each instruction against [current sources](regulatory-sources.md) before saving or advising. For a reporting procedure, verify each trigger, time origin, deadline, exception and recipient using [incident intake](incident-intake.md#guide-the-next-reporting-action). Flag any unverified rule for review.
   - **External checks.** Keep local results separate from pending installation, deployment and operational checks. For each gap, identify the proof needed, who can supply it and how to verify it. Use a dependent step for different prerequisites.

2. **Reuse the result.** Find every requirement the evidence supports. [Link the result once](../shared/resume.md#use-one-result-for-several-checks) and explain what it proves for each check. For example, an update test can show both that a modified package was rejected and that the previous version kept working. It cannot establish how long updates will be offered. Leave unsupported parts open. Tie conclusions to the actual build, settings and inputs that could change them.

3. **Repeat after each batch or owner reply.** Update the approved record and perform the next available check. If a team cannot supply a build, defer installed tests and review available risks, instructions or procedures now. Investigate untouched requirements before assigning work to others. Keep interim deployments separate from the [frozen candidate](release-gate.md#verify-the-frozen-candidate) used for final documents and inventories.

## Check coverage before closeout

1. [Reread the saved assessment](../shared/resume.md#verify-the-handoff) with independent observations. Compare `--view coverage` with the expected catalogue IDs. Add missing work. Check each clause for candidate-specific evidence or a reasoned exclusion, including dependencies, links and deliverables. Reconcile conflicting conclusions on unchanged evidence.
2. Compare drafts and open questions with the decisions. Mark superseded requests resolved. Continue any work that can proceed. Distinguish unexamined work from verified gaps and actual release blockers. For anything still blocked, tell the owner what is missing, who can supply it and which decision it unlocks.

## Review and close the release

Apply the [release gate](release-gate.md) before production handoff. Use [release evidence](release-evidence.md) to verify the exact artifacts and settings, including changed third-party data flows. Where formal issue applies, follow [signing and publication](signing-and-publication.md) before distribution. Keep time-sensitive reporting and security fixes on their own clocks.

Compare the retained documents, release evidence and owner handoff with the original briefing. In early preparation, [retain the complete unsigned and unissued dossier](signing-and-publication.md#finish-early-preparation) in the approved maintained location. After an approved rollout, [verify customer availability and attach actual receipts](release-gate.md#verify-what-customers-can-access) for the exact reviewed versions. Update checkpoint deliverables with their retained references, any remaining work and who acts next. Use [closeout](../shared/cleanup.md) once the maintained evidence is accessible.

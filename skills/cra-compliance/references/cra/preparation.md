# Prepare my product for CRA conformity

Start with the exact product or release and the result the user wants. Reuse an existing assessment or [preliminary review](applicability.md). Confirm the manufacturer, scope, applicable timing and proposed conformity assessment route from the evidence. Pause any route-specific work if a missing fact changes that route. Keep live incidents and Article 14 reporting on their own timeline, and use [incident intake](incident-intake.md) for a live concern.

## Brief the manufacturer before reviewing requirements

For a conformity assessment, explain the proposed route, why it fits and who decides. With Module A, the manufacturer reviews the evidence and takes responsibility for the conformity decision. When an external assessment is required, use the [external assessment handoff](applicability.md#hand-off-an-external-assessment) and explain which work the assessor owns.

Introduce each deliverable when it becomes relevant. Explain its purpose and intended reader. State where the agreed copy will live, or propose a location and confirm it before writing. Confirm and record the team's chosen working language for the internal dossier. Agree on the languages for the declaration and customer information based on the intended readers and markets. Reuse an existing choice.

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

Inspect existing safeguards and [add only necessary work](../operating-rules.md#add-work-when-it-closes-a-compliance-gap). Record why each conclusion follows from the specific source, test, procedure or other evidence and what release and settings it covers. Reuse evidence across rows where appropriate.

- **Product behavior.** Establish the baseline. Run a focused authorized check, including failure conditions or limits relevant to the risk. Avoid invented thresholds. Explain proposed fixes before editing, [bind required approval](../shared/resume.md#save-the-owner-readable-record) and keep the finding open until retested. Verify the correction and behavior that should stay intact.
- **Procedures.** Distinguish commitments, adoption and verified operation. Draft missing steps within scope and name who must adopt them.
- **External checks.** Keep local results separate from pending installation, deployment and operational checks. For each gap, identify the proof needed, who can supply it and how to verify it. Use a dependent step for different prerequisites.

Use the compact queue to work through related risks. Link a check only to inputs that would change its result. A release schedule may identify a new candidate. It cannot verify an unrelated support decision or an operating procedure. Keep stable product facts separate from build receipts. Leave untouched catalogue entries open until you investigate them. Avoid turning every unvisited entry into a request for evidence.

Save each batch against its actual source revision or build. Keep interim deployments separate. Prepare final documents and inventories against the [frozen candidate](release-gate.md#verify-the-frozen-candidate).

## Check coverage before closeout

1. [Reread the saved assessment](../shared/resume.md#verify-the-handoff) with independent observations. Compare `--view coverage` with the expected catalogue IDs. Add missing work. Check each clause for candidate-specific evidence or a reasoned exclusion, including dependencies, links and deliverables. Reconcile conflicting conclusions on unchanged evidence.
2. Compare drafts with the saved decisions. A release hold can coexist with authorized local work. Continue at the first check that can run. When blocked, leave unresolved rows open and hand off the specific remaining actions, owners and prerequisites.

## Review and close the release

Apply the [release gate](release-gate.md) before production handoff. Use [release evidence](release-evidence.md) to verify the exact artifacts and settings, including changed third-party data flows. Where formal issue applies, follow [signing and publication](signing-and-publication.md) before distribution. Keep time-sensitive reporting and security fixes on their own clocks.

Compare the retained documents, release evidence and owner handoff with the original briefing. In early preparation, [retain the complete unsigned and unissued dossier](signing-and-publication.md#finish-early-preparation) in the approved maintained location. After an approved rollout, [verify customer availability and attach actual receipts](release-gate.md#verify-what-customers-can-access) for the exact reviewed versions. Update checkpoint deliverables with their retained references, any remaining work and who acts next. Use [closeout](../shared/cleanup.md) once the maintained evidence is accessible.

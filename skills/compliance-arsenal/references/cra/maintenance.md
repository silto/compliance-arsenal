# Refresh CRA records

Use this route for an explicit request to refresh or maintain an existing CRA assessment. Start with the approved assessment, supporting documents, known changes and release-linked inventories. If an earlier record is missing, ask for its location or open [applicability](applicability.md) when a fresh assessment is needed.

1. Confirm which product versions or releases the review covers. Compare intended use, security risks, support commitments, enabled integrations and applicable sources with the saved decisions. Identify the affected requirements and which evidence can still support the others.
2. Reuse inventories and results from existing builds or CI when they identify the reviewed release and cover the relevant components. Flag missing or mismatched evidence and assign the next check. Keep routine inventory collection independent of the lead's document review. [Release evidence](release-evidence.md).
3. Update affected decisions and evidence references in the approved record within the agreed scope. Reopen [applicability](applicability.md) for changes that could affect the rules or route. Keep live incident deadlines on their own timeline and route credible incident evidence to [incident intake](incident-intake.md).
4. For a pending shipment, use [update review](review-update.md) and apply the [release gate](release-gate.md) before production handoff. Apply [signing and publication](signing-and-publication.md) when new documents or formal issue are required. Obtain the manufacturer's scoped decisions and approvals.

Summarize what changed, what remains supported, what needs new evidence, and who owns the next action. Use the project's recurring review cadence or agree when new evidence should trigger a review. For approved removal of superseded material, follow the [cleanup checklist](../shared/cleanup.md).

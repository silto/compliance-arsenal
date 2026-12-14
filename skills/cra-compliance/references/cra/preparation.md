# Prepare my product for CRA conformity

Start with the exact product or release and the result the user wants. Reuse an existing assessment or [preliminary review](applicability.md). Confirm the manufacturer, scope, applicable timing and proposed conformity assessment route from the evidence. Pause any route-specific work if a missing fact changes that route. Keep live incidents and Article 14 reporting on their own timeline, and use [incident intake](incident-intake.md) for a live concern.

## Brief the manufacturer before reviewing requirements

For a conformity assessment, explain the proposed route, why it fits and who decides. With Module A, the manufacturer reviews the evidence and takes responsibility for the conformity decision. When an external assessment is required, use the [external assessment handoff](applicability.md#hand-off-an-external-assessment) and explain which work the assessor owns.

For each planned deliverable, explain its purpose and intended reader. State where the agreed copy will live, or propose a location and confirm it before writing. Confirm and record the team's chosen working language for the internal dossier. Agree on the languages for the declaration and customer information based on the intended readers and markets. Reuse an existing choice.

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

Show progress through the requirement checks, candidate review and closeout. Look at the release workflow and agree which product versions, components and channels the work covers. Record the expected rollout and its relationship to the promised documents. Reuse an existing version when its controls and evidence suffice. If fixes are needed, plan one coordinated release for the affected components.

## Work through the requirements

Use one approved progress document. For a new full assessment, [seed the plan](../shared/resume.md#generate-and-reconcile-the-checklist) with the verified route, or keep the route unresolved. For an existing record, compare the coverage view before renewing any decisions. Keep generated conditional steps open until each has a supported disposition. Always inspect the underlying provision and record any additional work the product requires. Before assessing Annex I, [load the packaged Annex I entries](catalogue.md#list-the-annex-i-checks) and seed the checklist with every `duty` or `document` ID in both parts. Add the document and conformity requirements for the selected route. Start unreviewed rows at **To check** and review them in catalogue order unless an urgent issue takes priority. Reuse an existing assessment by reconciling its rows with the same list.

Use one saved disposition per ID, including any separately listed conditional item. Related rows can cite the same evidence. For each, explain which fact, test or control supports its own conclusion. Link each Part I point 2 decision to the relevant product risk or documented absence of the condition that would make it apply. For Part II, check how the manufacturer handles vulnerabilities throughout support, even when there is no known vulnerability to remediate today.

Read each entry's summary, conditions and cited provision as you work. Where a point contains several checks, record a conclusion for each material clause in the row. For example, check update notification, temporary postponement and the applicable automatic-update settings under Part I(2)(c). Check protection and reporting of possible unauthorised access under (d), and security-relevant activity and user opt-out under (l). For Part II(4), check public disclosure when a security update is available, who can justify a delay when publication would do more harm than good, and when users have had the chance to patch.

| Requirement | Product risk or condition | Check status | Evidence or next action |
| --- | --- | --- | --- |
| `annex-i-part-i-2-h` · Keep essential functions available | An interrupted import could make saved appointments unavailable. | Evidence recorded | Isolated recovery reopened the synthetic appointments on the reviewed source. |
| `annex-i-part-i-2-g` · Collect only necessary data | Diagnostics collect an analytics identifier. | Needs an answer | Determine what the identifier is used for. |

Use **To check**, **Needs an answer**, **Fix and retest**, **Evidence recorded**, or **Does not apply**. Mark a row complete when its evidence or reason for inapplicability is recorded. Tie evidence to the release, setting or test it covers. After a row or group sharing evidence, explain the finding and next check. Update milestone counts without printing the entire catalogue. Explain every question or proposal separately before the decision.

At the start of the row, [explain the requirement](../operating-rules.md#explain-the-current-action) and inspect the product's existing safeguard. For each material gap, identify what can settle it and take the corresponding action before advancing.

- **Source or local behavior.** Run the smallest authorized check on the current checkout and save its result. For example, when a file import raises an availability concern, exercise normal, invalid and quiet cases, plus a bounded case crossing a documented limit when one exists. If no product limit exists, exercise a safe representative larger input, explain the observation and leave capacity acceptance open. Never invent a threshold. A source finding that needs a fix stays open until a retest supports the disposition.
- **Product procedure.** Record the candidate-level decision from the code and agreed procedures. For example, for access reporting or monitoring, identify the relevant events, what the product can observe, how a user escalates a concern, and applicable recording and opt-out controls. If the procedure is missing or leaves a required condition unspecified, draft the missing steps within scope and name the adoption decision. For an unresolved fact that changes the disposition, ask one focused question and continue independent work.
- **External verification.** Keep the local conclusion and the pending installer, deployment or operating check visible separately under the applicable ID. Name the missing input, why the current candidate cannot establish it, who provides it, and how to verify it. Use a dependent step in the [checkpoint](../shared/resume.md#save-the-owner-readable-record) when the work has different prerequisites.

Attach only the inputs that support each conclusion or next check, down to the relevant test result, code location or procedure section. [Add only the work the assessment needs](../operating-rules.md#add-work-when-it-closes-a-compliance-gap).

Group necessary fixes that share a candidate or verification step. Establish the affected behavior, baseline and focused retest, then apply the [authorization rules](../operating-rules.md#work-within-approved-destinations-and-actions). When the owner needs to approve a proposal, show those details and bind the approval in the [checkpoint](../shared/resume.md#save-the-owner-readable-record). Save the verified result against the actual source revision or build and reopen dependent decisions when the result changes.

Use local and preview runs to verify individual fixes. Keep those findings and evidence references in the checkpoint as work accumulates. Generate the final dossier and its release inventories when the [reviewed candidate is frozen](release-gate.md#verify-the-frozen-candidate). Keep any interim deployment and its evidence separate from the coordinated release record.

## Check coverage before closeout

1. Reread [coverage and handoff](../shared/resume.md#verify-the-handoff) with independently observed revisions. Compare the expected catalogue IDs with the IDs in the **saved** checklist. Identify missing entries and entries without a supported conclusion. Recheck that each covered clause has candidate-specific evidence or a reasoned inapplicability decision, then verify the evidence links and the deliverables for the selected route.
2. Read the open rows before handing off drafts. A seeded list only confirms that the checks are present. For each batch, reconcile draft findings with the saved rows. Verify justifications and input bindings for completed work. Work through each remaining local check even when a missing installer blocks shipment. For example, the team can still document when early disclosure would put users at risk and how it reviews that risk. Never mark a batch as waiting merely to clear the queue. Resume at the first check that can still run within scope. When the remaining work requires a specific input, approval or artifact, hand off the remaining actions with their owners and prerequisites. Keep unresolved rows open.

## Review and close the release

Apply the [release gate](release-gate.md) before production handoff. Use [release evidence](release-evidence.md) to verify the exact artifacts and settings, including changed third-party data flows. Where formal issue applies, follow [signing and publication](signing-and-publication.md) before distribution. Keep time-sensitive reporting and security fixes on their own clocks.

Compare the retained documents, release evidence and owner handoff with the original briefing. In early preparation, [retain the complete unsigned and unissued dossier](signing-and-publication.md#finish-early-preparation) in the approved maintained location. After an approved rollout, [verify customer availability and attach actual receipts](release-gate.md#verify-what-customers-can-access) for the exact reviewed versions. Update checkpoint deliverables with their retained references, any remaining work and who acts next. Use [closeout](../shared/cleanup.md) once the maintained evidence is accessible.

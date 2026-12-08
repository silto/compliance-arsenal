# Prepare my product for CRA conformity

Start with the exact product or release and the result the user wants. Reuse an existing assessment or [preliminary review](applicability.md). Confirm the manufacturer, scope, applicable timing and proposed conformity assessment route from the evidence. Pause any route-specific work if a missing fact changes that route. Keep live incidents and Article 14 reporting on their own timeline, and use [incident intake](incident-intake.md) for a live concern.

## Brief the manufacturer before reviewing requirements

After establishing the route and before starting the requirements review or proposing product changes, show the expected result in chat. Explain why the route fits and who decides. With Module A, the manufacturer reviews the evidence and takes responsibility for the conformity decision. When an external assessment is required, use the [external assessment handoff](applicability.md#hand-off-an-external-assessment) and explain which work the assessor owns.

For each planned deliverable, explain its purpose and intended reader. State where the agreed copy will live, or propose a location and confirm it before writing.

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

Preview and confirm unresolved [document destinations](../shared/destinations.md). [Save the briefing in the approved progress document](../shared/resume.md#save-the-owner-readable-record). Carry forward the confirmed scope, route, expected deliverables and any future formal-issue trigger, evidence references, open decisions and next action.

Show progress across scope, requirement checks, production handoff, distribution evidence and closeout. Plan a coordinated release if changes are needed. An unchanged version with sufficient evidence can be the assessed release.

## Work through the requirements

Keep one checklist in the approved product workspace. Start with the [manufacturer catalogue](catalogue.md#record-a-product-decision) and include the document and conformity requirements for the selected route. Review rows in catalogue order and record why any urgent issue takes priority. Share evidence across rows when it establishes the relevant safeguard for each one.

| Requirement | Applies when | Check status | Evidence or next action |
| --- | --- | --- | --- |
| `annex-i-part-i-2-h` · Keep essential functions available | Preparing early | Evidence recorded | Isolated recovery reopened the synthetic appointments on the reviewed source. |
| `annex-i-part-i-2-g` · Collect only necessary data | Preparing early | Needs an answer | Determine what the enabled analytics identifier is used for. |

Use **To check**, **Needs an answer**, **Fix and retest**, **Evidence recorded**, or **Does not apply**. Mark a row complete when its evidence or reason for inapplicability is recorded. Tie evidence to the release, setting or test it covers. After each row, explain the finding, show how many rows have decisions and state what the next check will establish.

At the start of the row, identify and explain the requirement using the [operating rules](../operating-rules.md#explain-the-current-action). As you find gaps, [add only the work the assessment needs](../operating-rules.md#add-work-when-it-closes-a-compliance-gap). Group related fixes for the same candidate, retest the affected checks and reopen them when the candidate changes.

## Check coverage before closeout

Compare the saved checklist with the applicable catalogue rows and the evidence and deliverables required by the selected route. Check that the recorded dispositions cover the actual product and candidate. Use current evidence for already reviewed areas and narrow further investigation to gaps that could change a disposition, deliverable or release decision. Resolve those gaps before calling the assessment complete.

## Review and close the release

Apply the [release gate](release-gate.md) before production handoff. Use [release evidence](release-evidence.md) to verify the exact artifacts and settings, including changed third-party data flows. Where formal issue applies, follow [signing and publication](signing-and-publication.md) before distribution. Keep time-sensitive reporting and security fixes on their own clocks.

After the reviewed rollout, verify what users can access and attach store or deployment receipts to the exact reviewed versions. Keep the final technical file, customer information and applicable declaration in the maintained location. Use [closeout](../shared/cleanup.md) to review retained evidence and approved cleanup.

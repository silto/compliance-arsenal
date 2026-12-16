# Resume a CRA report

Start with the existing case reference, product profile and approved storage. Recover the recorded stage and any approaching deadline before asking for new details. Follow [incident intake](incident-intake.md) if immediate triage is still needed. If the record is unavailable, ask where the team keeps it and use the facts and original timestamps already available to identify the urgent next action.

1. Reopen the case privately and separate the latest reviewed draft, confirmed submissions, affected-user communication and open questions. Reuse decisions and recorded timestamps. Confirm any changed facts against the evidence. Treat each reporting trigger independently.
2. When the authorized person confirms a submission, record the stage, actual time and private confirmation reference. If the next action is a filing, open the relevant [portal panel](enisa-reporting-portal.md) and have the authorized person continue the same case. The person responsible for reporting makes the filing decision and submits.
3. When records changed, use the [runtime guide](../runtime.md) to rerun `check` and `report` against the approved profile and case. Review the draft against the evidence. See [case record fields](reporting-records.md#use-your-own-case).
4. Report the most urgent next action, its owner and deadline, and the facts that could change it. Keep the current case status and references for the next handoff in the approved storage.

## Use an external case system

At incident time, read the project's selected storage mode and local destination reference privately. Prefer an authorized connector scoped to the intended destination. Confirm the exact target, access and intended audience before taking an action there. Use explicit authorization for external writes and verify the resulting location and access. A connector name helps locate an available connection. Use only permissions available for the approved task.

If the destination or approved access is unavailable, state what is missing and offer a manual handoff of the reviewed draft through a channel the authorized person approves. Keep the external system as the intended home for the incident. Real case records stay out of the product repository when external storage is selected.

The CLI can check an approved temporary JSON snapshot in an access-controlled location outside the repository. Include only the facts needed for reporting and opaque private IDs in `sourceReference`. Keep raw evidence in the approved system. Review the rendered draft before handing it to the authorized person, and clean up temporary files created for the check after the handoff. The local CLI reads the snapshot and leaves remote records untouched.

## Return to an interrupted assessment

Privately recover any [partial intake](reporting-records.md#before-a-profile-exists) first. Recheck actual submissions, confirmations, separate user communications and due actions against the current time. Identify the next human and deadline. Resume independent assessment work from the [saved handoff](../shared/resume.md#verify-the-handoff) as soon as the urgent action is covered.

Match the exact build and check whether it shares the affected component, service or configuration. A different version alone cannot settle exposure. Assign unresolved impact checks to a named owner and record what would clear each hold. When new evidence settles one, update the private case within authorization and lift only the matching hold. Preserve unrelated reporting tasks. In shared notes, record only a permitted neutral decision or next step. Keep case details, identifiers, private paths and links out of shared notes.

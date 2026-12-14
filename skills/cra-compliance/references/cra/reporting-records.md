# CRA reporting records

The reporting profile identifies the product, manufacturer, coordinating country, released versions and authorized roles. A case records what happened, the evidence and the reporting decisions for one event. Open [incident intake](incident-intake.md) for a live concern, [reporting setup](reporting-setup.md) for first-time configuration, or [case resumption](reporting-resume.md) to continue a report.

## Get ready

Ask one short question at a time. Show why it matters and what to do when the answer is unknown. Reuse an answer already recorded with its source and review date.

| What the user sees | What the answer supports |
| --- | --- |
| What does your product do? How do customers in the EU get it? Which online services does it need in order to work? | Product scope. Ask for a public listing or distribution record only if the answer needs confirmation. Keep unclear cases visible and refer them for human review. |
| What company makes the product and sells or supplies it under its name? | Who owes the duty. Explain that the law calls this the manufacturer, including where a company contracts someone else to develop the software. Ask for relevant terms or a brand agreement if identity is genuinely unclear. |
| In which EU country does your company mainly decide how to secure this product? | Which national team to select. Explain that the law calls this the main establishment for reporting. If the registered address is all the user has, check where decisions are made. Provide a guided branch for companies that are unsure or make decisions outside the EU. Verify the official list before naming a team. |
| Who receives a report from a customer or supplier? Who can decide and file for your company today? If that person is unavailable, who could relay an urgent message? Is anyone else authorized to file? | Intake, decision authority and coverage. Record a relay contact and a backup filer as separate roles. “No one yet” is a valid answer and shows a coverage gap. Capture only a company-approved private reference to contact details. |
| Can the person who files sign in to EU Login with a second sign-in check? Where will the company keep the case and receipts? | Access readiness and safe handoff. Explain that the sign-in belongs to an individual and can use their personal email or named work address. The company association happens separately in the reporting portal. Offer current official instructions. Record a yes/no/status and date. |

## Assess one event

Review the two triggers independently. Use the actual product and released versions. The authorized decision-maker confirms the result for each trigger and the evidence it rests on.

| Trigger | Facts that help establish it |
| --- | --- |
| Actively exploited vulnerability | Reliable evidence of actual malicious use of a weakness in the released product. For a scanner alert, establish whether affected code is in the build, whether the weakness applies there and whether available evidence shows use. |
| Severe incident affecting product security | Actual or potential impact on the product’s ability to protect the availability, authenticity, integrity or confidentiality of important or sensitive data or functions, or actual or potential introduction or execution of malicious code in the product or the user’s systems. Confirmed unauthorized changes to important records can support a severe-incident assessment while the cause is unknown. |

Use **Yes, with evidence** (`met`), **No, based on current evidence** (`not-met`) or **Unclear, needs investigation** (`under-assessment`). For an unclear trigger, name the specific missing fact, who can check it and when to review it. Verify the applicable text for a live event through the [regulatory sources](regulatory-sources.md). [CRA Articles 3 and 14](https://eur-lex.europa.eu/eli/reg/2024/2847/oj/eng#art_14)

Keep signal arrival, first review, awareness and sign-off distinct. For a message read later, consider when it arrived, when it was first seen, what it contained and what the company already knew. A detailed message can establish awareness immediately when seen. A vague message can need a prompt initial check. For uncertain times, keep the estimate and its basis. Apply [the reporting clocks](incident-intake.md#guide-the-next-reporting-action) to the supported awareness and later trigger dates. [Commission guidance §9.1, paragraphs 213–215](https://publications.europa.eu/resource/cellar/dcbc848b-e227-11f1-aefc-01aa75ed71a1.0006.01/DOC_1#page=54)

## Use your own case

Use the approved product profile and case location. For a rehearsal use the [fictional workflow](practice-case.md). The [profile schema](../../schemas/article-14-profile.json) and [case schema](../../schemas/article-14-case.json) define the exact fields.

- Match the product ID to the profile. Affected releases and any release named by the evidence must refer to IDs in that profile. For a different release or brand, save an approved private version of the profile with its verified identifiers. When a shared event affects several products, link their records to the common timeline.
- Use `real` for an actual case. Separate confirmed facts, reports from others and interpretations. In `sourceReference`, use an approved private case ID or link to evidence already in the case system. The CLI leaves those links unopened. Local evidence paths are relative to the case file and can include a SHA-256 digest. For external records, see the [case-system handoff](reporting-resume.md#use-an-external-case-system).
- Record UTC times, evidence and a decision for each trigger. Keep source and review date for the manufacturer's coordinating country and verify its team against the [official list](https://www.enisa.europa.eu/topics/product-security/vulnerability-services/eu-incident-response-and-cyber-crisis-management/single-reporting-platform-srp/list-of-csirts-designated-as-coordinators). Record actual submission times and private confirmation references after submission.
- Keep case records and drafts in approved private storage. Keep authority submission and affected-user communication separate. Record the communication, channel and time, including the specific action users can take and any material uncertainties. [CRA Article 14(8)](https://eur-lex.europa.eu/eli/reg/2024/2847/oj/eng#art_14)

## Run reporting checks

Use the [runtime guide](../runtime.md) and run these POSIX commands in the installed skill directory. Set `CRA_PROFILE` and `CRA_CASE` to the approved files.

```sh
node src/cli.mjs check --profile "$CRA_PROFILE" --case "$CRA_CASE"
node src/cli.mjs report --profile "$CRA_PROFILE" --case "$CRA_CASE"
```

`check` writes JSON and `report` renders the same assessment as Markdown. The CLI validates the input structure and compares recorded dates. It runs offline and exits with an error for invalid inputs. A successful command can identify missing facts, pending decisions and preparation gaps.

## Review report outputs

Review reported counts, suspected causes, evidence of impact and recommendations against the case. Show the next action, responsible person and timing. Keep reviewed wording, submission receipts, intermediate requests and user communications separately in the case. A rehearsal record identifies demonstrated steps. Access to a real filing portal is a separate readiness fact.

Show the exact early warning and follow-up limits from the tool. Treat final-report dates as planning dates and confirm the applicable calendar cutoff for real cases. Use the product's recorded coordinating country and the [ENISA walkthrough](enisa-reporting-portal.md) to follow the current screen or an approved outage fallback. A human with filing authority approves disclosure and submits. [Commission reporting obligations](https://digital-strategy.ec.europa.eu/en/policies/cra-reporting) · [ENISA FAQ, questions 8 and 25–26](https://www.enisa.europa.eu/topics/product-security/vulnerability-services/eu-incident-response-and-cyber-crisis-management/single-reporting-platform-srp/frequently-asked-questions)

## Before a profile exists

Lead with the immediate action, responsible person and timing. Explain the specific Article 14 trigger and why the observed impact or evidence leaves it open. Protect the record while the team establishes the filing route. Reuse an approved private destination. Check actual ignored and untracked status, including staged files, even for an existing local choice. If storage is missing or refused, explain why the reviewer needs a confidential timeline and ask privately about an exact destination only where needed. Respect a refusal. Give a minimal handoff and identify what remains unsaved. Never put case facts in the ordinary project record.

Use `intake --case - --as-of <UTC-timestamp>` with authorized private input. This reads JSON from standard input without creating files. Use the actual current instant or the explicit clock for a simulation. Start with `{"mode":"simulation","summary":"A fictional stock display looks wrong."}` for practice only. Use `real` for a real case. Add known fields from the case schema, with private evidence references instead of artifact paths. Omit unknown times. Optional intake-only fields are `reviewer` (role), `drafts` (private reference strings) and `returnPoint` (an assessment and build reminder). Keep them in private notes when completing the standard case. Add facts about each trigger separately, with evidence, awareness basis, open questions, drafts, actual submission times, receipts and user communication. Preserve uncertainty and check legal calendar cutoffs, including overdue or unconfirmed stages. Neither a draft nor approval proves submission.

Review the earliest outstanding action and every parallel trigger. If the profile or runtime is unavailable continue manual triage and explain what remains unverified. Complete the profile and standard case privately when possible, reconcile release IDs and rerun `check` and `report`. Compare the results with the intake timeline. Return through [case resumption](reporting-resume.md).

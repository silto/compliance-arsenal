# Work through one product security risk

Pick one thing users depend on. Ask, “What would happen to users if someone saw it without permission, changed it, or made it unavailable?” For a scheduling app, losing saved appointments could leave users unsure whom to expect tomorrow. A risk assessment records what could go wrong, what you do about it and how you checked.

If something may already have happened, record what you observed and when, then follow the [incident guide](CRA-REPORTING.md#what-brings-you-here).

## Record what could happen and what protects users

Keep one short record per risk in your approved product workspace. Start with what people use your product for, how they use it in practice and how long they are likely to depend on it. If you have a product profile or earlier assessment, reuse its verified facts. If you work with an agent, have it read those records first and ask for the next missing fact in plain language.

| Record                | What to write                                                                                                                                                                        |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| What users rely on    | Name the product, feature and data or service involved. Include the app version and the service or environment under review if known.                                                |
| What could go wrong   | Describe one event and whom it would affect. Give a short reason for how likely it seems and a separate reason for how harmful it would be. Mark unknowns so you know what to check. |
| What reduces the risk | Name the safeguard already in use or the one you plan to add. For example, backups can reduce loss after accidental deletion. Safeguards are also called controls.                   |
| How you checked       | Record the date, exact version or environment, method, result and a private reference for the supporting record. State what the check covers and what remains unverified.            |
| What remains          | Note the harm that could still occur and any missing evidence. Give the next action or decision to a named person or role and record when to revisit it.                             |

## Choose a proportionate response

Check what the product actually exposes, what users rely on and how serious a plausible failure would be. Reuse an existing safeguard and its dated evidence when they cover the requirement. Where evidence is missing, choose a focused check that can change the decision. Fix applicable requirement gaps and address known vulnerabilities promptly in line with their risk. A small customer count can inform likely exposure. Consider the sensitivity of the data and what each customer could lose as well. [CRA Article 13(2), (3) and (7) and Annex I](https://eur-lex.europa.eu/eli/reg/2024/2847/oj/eng#art_13).

For example, a small app already has a monitored way to receive security reports. Its optional signed-in form sends mail in the background so the app stays responsive. Verify the advertised security contact and record who reads it. Consider extra work on the signed-in form if people rely on it for timely reports or there is evidence of missed reports. Keep a short record of the current safeguard and what would make you revisit the decision.

## Check that the safeguard works where users need it

In the fictional scheduling app, a provider’s dashboard shows daily snapshots of the database. That confirms the backup setting. To check recovery, the maintainer restores fictional appointments in an isolated test environment and verifies that the app can open them. If appointment attachments live in another service, the maintainer also restores a matching sample file and checks that the right user can open it. Record the test result for that environment. Keep real recovery time or missing file coverage open until you have evidence. Before reopening service after a restore that might bring back erased personal data, use the [restore check](DATA-ERASURE.md#check-a-restore-before-reopening).

When two products share code or a provider, link to the same evidence for the part you verified once. Record each release’s configuration and access separately. For example, one test can establish that shared code reads a restored record. Each deployed app still needs evidence of where it connects and which records its service account can access.

A service account is the login an app or job uses to reach another system. If several services use one login, list those services and compare the login’s permissions with what each service needs. Check the provider settings first. Use fictional records to test changes to access in an isolated environment.

## Check what you can detect and report

Pick a realistic event, such as someone changing a shared record without permission. Identify the signal you would have, what it proves and which users could be affected. A failed request log can help locate the time of an event. A record history can show a change and its recorded actor. Check who can verify a suspected event and how they could reach users who cannot sign in. Use the [reporting guide](CRA-REPORTING.md#give-the-user-a-useful-result) for communication and reporting decisions.

When assessing Annex I Part I point 2(l), document whether recording and monitoring security-relevant activity applies to the product. If it applies, record which events the product captures, who can access that information, how long it is kept, and how the user can opt out. Test the choice with fictional records before marking the requirement covered. Keep the purposes of operational diagnostics, normal product history and usage analytics visible when reviewing the evidence. Reuse an existing control where its tested scope covers the requirement. [CRA Article 13(2)–(3) and Annex I Part I points 2(d), 2(f) and 2(l)](https://eur-lex.europa.eu/eli/reg/2024/2847/oj/eng#anx_I).

## Save the next step and return to it

Start with risks that could cause serious harm. For each, save the next practical action, such as checking where attachments are kept, running a recovery rehearsal, or asking the product owner to decide how to address the remaining harm. When you return, open the same record, find the next unresolved action, and review whether a new release, supplier or way of using the product changes the result. Take the reviewed assessment and its evidence references into the product’s technical documentation.

Article 13 of the CRA calls for a documented assessment that informs product decisions and is updated as appropriate during support. Use the catalogue to link the safeguards and evidence back to the product requirements that apply. For example, the catalogue entry on keeping essential functions available is `annex-i-part-i-2-h`. Record why a requirement applies or is inapplicable and leave any gaps visible for the manufacturer’s review. [Manufacturer catalogue](CRA-CATALOGUE.md#record-a-product-decision) · [Regulatory source registry](REGULATORY-SOURCES.md).

# CRA manufacturer obligation catalogue

Use the catalogue to find a Cyber Resilience Act rule and record whether it applies to a particular product. The output helps you decide what to check, which facts are still missing and what evidence to collect.

Start with a description of what your product does, who offers it and how customers get it. An agent can use those facts to find relevant rules and explain each decision in plain English. For example, knowing that customers install a mobile app tells you to check that app and the online functions it relies on. If a necessary fact is unclear, record the open question before proceeding. When you need to deal with a possible incident now, start with the [incident guide](incident-intake.md).

## Read the catalogue

Run the catalogue from the installed skill directory with a compatible Node runtime.

```sh
node src/cli.mjs catalogue
node src/cli.mjs catalogue --section manufacturer
```

Choose `manufacturer` for manufacturer duties, incident reporting and the essential cybersecurity requirements in Annex I. Choose `conformity` for the required documents, product categories and assessment procedures. Choose `transition-and-oversight` for dates, related roles and market surveillance.

Each entry identifies the action or rule, a stable ID, and the exact article or annex to consult. The output shows each cited source, its published date and whether it is law or interpretive guidance. Use `when` and `deadline` to identify the facts needed for a decision. A general start date comes from Article 71. A deadline such as time from awareness, availability of a fix, or actual submission has its own starting event. Under Article 69, check how the relevant software was supplied and whether it underwent a substantial change. [CRA transition and application](https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=CELEX%3A32024R2847) · [Commission guidance on software placement](https://publications.europa.eu/resource/cellar/dcbc848b-e227-11f1-aefc-01aa75ed71a1.0006.01/DOC_1#page=4).

### List the Annex I checks

Run `catalogue --section manufacturer` using the [bundled CLI](../runtime.md#invoke-the-bundled-cli). Filter `sections[0].entries` to IDs beginning with `annex-i-`. Read the same entries in the [packaged catalogue JSON](../../regulations/cra/manufacturer.json) when the CLI is unavailable.

Use the `duty` and `document` IDs as the checklist rows. Read the `rule` entries as context for the affected rows, including how Part I point 2 follows from the risk assessment and how the Part II point 4 disclosure delay works. If using a structured applicability record, pass it with `--assessment` to validate the references and see where applicability remains unresolved. Then compare the IDs against the saved evidence checklist. An applicability status records when a requirement applies. The checklist records how it is met or what remains to check.

## Record a product decision

Keep the assessment in the product’s approved storage. Use the [applicability schema](../../schemas/cra-applicability.json) for the file and record its product ID and the date of the assessment. Keep the toolkit revision with a reviewed assessment so you can reproduce the source snapshot. For each duty, document item or conformity route under review, use its catalogue ID and record the reason, along with private evidence references where useful. Ask only for the fact that would change an unclear decision.

When preparing the assessment file, use entries whose `kind` is `duty`, `document` or `route`. Link other entries, such as a rule that introduces a group of duties, in the written evidence review. Record product decisions for the individual duties in that group.

| Status | When to use it |
| --- | --- |
| `currently-applicable` | The facts and the legal timing show the requirement applies now. Track whether it has been met in the controls and evidence work. |
| `future` | The requirement is expected to apply, and its legal date or other condition is still ahead. Record the event or date. |
| `voluntary` | The manufacturer chose to adopt the requirement early or even where it would otherwise be inapplicable. Record the legal position and the reason for the choice. |
| `unresolved` | A product fact, a legal interpretation or the relevant evidence needs review. |
| `not-applicable` | The facts support a reason the requirement does not apply to this product. Record that reason and the evidence. |

Add the approving role and date after the authorized person confirms a decision. Try the [fictional assessment](../../examples/cra-applicability/workshop-ledger.json), then use the path to your own assessment.

Use the [requirement checklist](preparation.md#work-through-the-requirements) to track the result of the evidence check next to each applicability decision. For example, a rule can apply now while its safeguard still needs verification, or a team can verify a safeguard it is adopting early.

```sh
node src/cli.mjs catalogue --section manufacturer \
  --assessment examples/cra-applicability/workshop-ledger.json
```

Entries without a recorded decision remain unresolved. The command validates references and records, and accepts approved decisions as attributed human inputs. The output can contain private references and reasons from the assessment. Keep it with the approved case or product records. Product scope and conformity remain human decisions.

## Choose how to check conformity

Conformity assessment is how the manufacturer checks and documents that the product and its vulnerability-handling processes meet the CRA's security requirements. Start with what customers use the product for. Compare its main functions with the lists of important and critical products in Annexes III and IV. Use the actual features, instructions, terms and marketing as evidence. A supporting feature, such as a login screen, can belong in the security review without changing the product category. Check a component on its own if it is offered as a separate product. [CRA Articles 7–8](https://eur-lex.europa.eu/eli/reg/2024/2847/oj/eng) · [Technical descriptions of the listed categories](https://eur-lex.europa.eu/eli/reg_impl/2025/2392/oj/eng) · [Commission guidance on core functionality](https://publications.europa.eu/resource/cellar/dcbc848b-e227-11f1-aefc-01aa75ed71a1.0006.01/DOC_1#page=34).

**Before asking a classification question, explain why the answer matters.** Tell the user what you found, which decision or evidence it affects, and what you would do for each plausible answer. Ask about observable product behavior in words the user knows. Ask only for facts the records cannot establish. After the answer, explain what it changes, record the evidence and show the next unchecked step.

- **An old description may change what you need to document.** “The terms mention creating contracts, but the app I reviewed tracks financing cases. I’m checking what the app actually offers so the product description and security checks cover the right features. If users can create contracts, I’ll include that workflow and check whether it changes the product assessment. If the terms are outdated, I’ll use the current workflow and flag the wording for review. What can users actually do today?” Creating contracts is not itself a listed CRA category.
- **A main function can change who checks the product.** “I see a sign-in screen. If it only signs users into your own app, I’ll review it as a security feature. If customers use your product to manage identities or sign-ins for other apps, I’ll check whether it fits a listed category that can require an outside assessor. Which does your product do?”

**Give the user an assessment.** State the product category and recommended procedure in plain language. For example, “Your main function is case tracking. It does not match a listed category, so I recommend Module A. Your team can check and document the product's security in-house.” Use the `conformity` section of the catalogue to record the route, the product facts and the legal basis. If a missing fact could change the result, explain the likely route under each answer and ask for that fact. Work from the recommendation when preparing the dossier. Bring the supported conclusion and release evidence to the manufacturer for declaration review.

| Product category | How the assessment can work |
| --- | --- |
| No match in either list | **Module A** lets the manufacturer carry out its own checks, keep the supporting evidence and take responsibility for the result. |
| Important, Class I | Module A can cover requirements for which the manufacturer fully applies qualifying harmonised standards, common specifications or cybersecurity certification schemes under Article 27. For requirements without that coverage, use B followed by C, or H. Verify the official status and scope of each standard, specification or scheme. |
| Important, Class II | Use B followed by C, H, or a qualifying European cybersecurity certification scheme where available and applicable. |
| Critical | Check whether a European cybersecurity certification scheme is required under Article 8. When those conditions are unmet, use the Class II routes under Article 32(4). |

Qualifying free and open-source products listed in Annex III have a specific option under Article 32(5) if their technical documentation is public when they are first placed on the market. [CRA Articles 27 and 32 and Annex VIII](https://eur-lex.europa.eu/eli/reg/2024/2847/oj/eng).

A **notified body** is an independent organization officially authorized to carry out specific assessments. Under **Module B**, it checks the product type and design. **Module C** follows B and is the manufacturer's check that what it produces matches the approved type and meets the applicable requirements. Under **Module H**, a notified body assesses and monitors the manufacturer's quality system. [CRA Annex VIII](https://publications.europa.eu/resource/cellar/343ab8c4-d80e-11ef-be2a-01aa75ed71a1.0001.03/DOC_3#page=69).

If the proposed route needs a notified body, check the [live NANDO list of active CRA notifications](https://webgate.ec.europa.eu/single-market-compliance-space/notified-bodies/notified-body-list?filter=legislationId:167953,notificationStatusId:1). Open the body's listing and verify that it covers the product category and the procedure you need, B or H. If there is no matching body, or the register is unavailable, record the date, filters and result. Keep the outside assessment open and continue preparing the technical documentation and test evidence. Recheck NANDO and the [Commission's conformity assessment updates](https://digital-strategy.ec.europa.eu/en/policies/cra-conformity-assessment) before committing to a release that requires the assessment. An empty list does not make Module A available.

## Maintain the sources

Use the [regulatory source registry](regulatory-sources.md) when reviewing updates, including authentic language versions, corrigenda and later effective dates. The catalogue’s checked date records a review of the source snapshot. When a provision changes, retain the stable ID where its meaning is preserved and update its provision, source version, timing and conditions. When meaning changes materially, document what previous product decisions need to be reopened.

The [Article 14 workflow](reporting-records.md) carries the detailed steps and calculator for an actual incident. The catalogue links that duty to the rest of the manufacturer’s work.

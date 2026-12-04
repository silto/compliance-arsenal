# CRA manufacturer obligation catalogue

Use the catalogue to find a Cyber Resilience Act rule and record whether it applies to a particular product. The output helps you decide what to check, which facts are still missing and what evidence to collect.

Start with a description of what your product does, who offers it and how customers get it. An agent can use those facts to find relevant rules and explain each decision in plain English. For example, knowing that customers install a mobile app tells you to check that app and the online functions it relies on. If a necessary fact is unclear, record the open question before proceeding. When you need to deal with a possible incident now, start with the [incident guide](CRA-REPORTING.md#what-brings-you-here).

## Read the catalogue

Run the catalogue from the toolkit checkout after installing its dependencies.

```sh
node src/cli.mjs catalogue
node src/cli.mjs catalogue --section manufacturer
```

Choose `manufacturer` for manufacturer duties, incident reporting and the essential cybersecurity requirements in Annex I. Choose `conformity` for the required documents, product categories and assessment procedures. Choose `transition-and-oversight` for dates, related roles and market surveillance.

Each entry identifies the action or rule, a stable ID, and the exact article or annex to consult. The output shows each cited source, its published date and whether it is law or interpretive guidance. Use `when` and `deadline` to identify the facts needed for a decision. A general start date comes from Article 71. A deadline such as time from awareness, availability of a fix, or actual submission has its own starting event. Under Article 69, check how the relevant software was supplied and whether it underwent a substantial change. [CRA transition and application](https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=CELEX%3A32024R2847) · [Commission guidance on software placement](https://publications.europa.eu/resource/cellar/dcbc848b-e227-11f1-aefc-01aa75ed71a1.0006.01/DOC_1#page=4).

## Record a product decision

Keep the assessment in the product’s approved storage. Use the [applicability schema](../schemas/cra-applicability.json) for the file and record its product ID and the date of the assessment. Keep the toolkit revision with a reviewed assessment so you can reproduce the source snapshot. For each duty, document item or conformity route under review, use its catalogue ID and record the reason, along with private evidence references where useful. Ask only for the fact that would change an unclear decision.

When preparing the assessment file, use entries whose `kind` is `duty`, `document` or `route`. Link other entries, such as a rule that introduces a group of duties, in the written evidence review. Record product decisions for the individual duties in that group.

| Status | When to use it |
| --- | --- |
| `currently-applicable` | The facts and the legal timing show the requirement applies now. Track whether it has been met in the controls and evidence work. |
| `future` | The requirement is expected to apply, and its legal date or other condition is still ahead. Record the event or date. |
| `voluntary` | The manufacturer chose to adopt the requirement early or even where it would otherwise be inapplicable. Record the legal position and the reason for the choice. |
| `unresolved` | A product fact, a legal interpretation or the relevant evidence needs review. |
| `not-applicable` | The facts support a reason the requirement does not apply to this product. Record that reason and the evidence. |

Add the approving role and date after the authorized person confirms a decision. Try the [fictional assessment](../examples/cra-applicability/workshop-ledger.json), then use the path to your own assessment.

```sh
node src/cli.mjs catalogue --section manufacturer \
  --assessment examples/cra-applicability/workshop-ledger.json
```

Entries without a recorded decision remain unresolved. The command validates references and records, and accepts approved decisions as attributed human inputs. The output can contain private references and reasons from the assessment. Keep it with the approved case or product records. Product scope and conformity remain human decisions.

## Maintain the sources

Use the [regulatory source registry](REGULATORY-SOURCES.md) when reviewing updates, including authentic language versions, corrigenda and later effective dates. The catalogue’s checked date records a review of the source snapshot. When a provision changes, retain the stable ID where its meaning is preserved and update its provision, source version, timing and conditions. When meaning changes materially, document what previous product decisions need to be reopened.

The [Article 14 workflow](CRA-REPORTING.md) carries the detailed steps and calculator for an actual incident. The catalogue links that duty to the rest of the manufacturer’s work.

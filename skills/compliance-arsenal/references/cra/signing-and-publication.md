# Prepare the declaration and CE marking

The EU Declaration of Conformity is the statement the manufacturer signs to take responsibility for an identified product's conformity. This workflow covers Module A, where the manufacturer performs the assessment internally. Use the existing classification decision. If it requires a different route, explain what is needed and keep the sign-off step open. Early preparation produces a complete unsigned form and evidence package once the current review is complete. Recheck the applicable legislation and dates before making a formal declaration or marking the product. [CRA Articles 28–32 and 69](https://eur-lex.europa.eu/eli/reg/2024/2847/oj/eng#art_28).

Start with the candidate, market dates, classification, assessment and release records. If applicability is still open, start by [finding out which rules apply](applicability.md). Confirm the [private draft destination](../shared/destinations.md) before saving a review package. Apply the [release gate](release-gate.md) to the agreed product assessment. Use this workflow to finish early preparation or to complete formal conformity when it applies.

Show the steps that apply to the current review at the start and after each step. For early preparation, carry future formal steps into the handoff. Resume from the saved conformity record and the first applicable open item.

- [ ] Check the product, its market dates and the assessment route. Check the rules that apply to the named release.
- [ ] Collect the technical file, release records and component inventories. Draft the information users will receive, including the required languages.
- [ ] Generate the private review package and resolve blockers.
- [ ] If preparing early, review and retain the final unsigned documents and evidence package. Record ongoing obligations and when to review applicability again.
- [ ] When formal conformity applies, record the manufacturer's approval of the exact reviewed version. Have an authorized person sign, then retain the signed file and verify its link to the approved package.
- [ ] Obtain separate authorization to publish. Check where users can access the declaration and CE marking, then record what was published.

### Generate a private review package

Use the [fictional record](../../examples/cra-conformity/record.json) to see the required fields. Reuse the product's decisions and evidence when filling them in. Ask the owner for the facts required to resolve remaining questions. Keep the record in the private product workspace with file paths relative to it. Each input has a SHA-256 fingerprint, which lets the tool detect changes after review. Keep bulky originals in your approved evidence store with a retained reference. The package can include the technical document, Annex I evidence and risk decisions, customer information, and release inventories. Mark missing or partial coverage and record unresolved mandatory requirements under `blockers`.

To find a file's fingerprint yourself, run `shasum -a 256 path/to/file` and use the first value. When a decision changes, update the original product record. The exported `source-record.json` preserves the snapshot for that review.

Check the [runtime guide](../runtime.md), then run the command from the installed skill directory. Point it at your record and a new private directory inside the approved local destination. The command creates the directory, and any parent must already exist. For an external document destination, prepare the package locally and confirm the exact external write with the owner before sending it.

```sh
node src/cli.mjs conformity --record examples/cra-conformity/record.json
node src/cli.mjs conformity --record "$CONFORMITY_RECORD" --output "$PRIVATE_REVIEW_DIR"
```

Open the generated `README.md` for the checklist and the next step. Read `annex-vii.md` for the technical file and supporting evidence. Review the copied Annex II user information and open `annex-v-en.html` in a browser to read or print the English form. Supply human-reviewed translations for the languages required in the Member States where you supply the product. The package can also produce `annex-vi-en.html` when you elect to accompany the product with the simplified declaration. It needs the exact customer URL for the full declaration. [CRA Articles 13(18) and (20), 28(2), and Annexes II and V–VII](https://eur-lex.europa.eu/eli/reg/2024/2847/oj/eng#art_13).

Keep proposed wording and open questions in review. An incomplete package shows the proposed statement and omits the signing fields. A package that is `prepared-early` or `ready-for-signature` contains the complete Annex V form with blank signing fields. Keep translation drafts in the review material until the manufacturer has reviewed the wording.

### Finish early preparation

When the status is `prepared-early`, ask the manufacturer to review the finished package. Open `annex-v-en.html` and keep the HTML or save a PDF from the browser's print dialog. For each reviewed translation needed for the package, format the full Annex V text with the same fields and a visible unsigned and unissued notice in the language of the form. Check the print preview and leave all issue and signature fields blank.

Save the unsigned documents with the final technical file, release records, inventories, verification results and user information in the approved private location. Record the applicability decision for the named product and release. Continue applicable reporting and security maintenance, and record who will check changes in scope, evidence or applicability. When formal issue is due, use a fresh applicable review and obtain the separate approvals below. [CRA Articles 14, 28–32 and 69](https://eur-lex.europa.eu/eli/reg/2024/2847/oj/eng#art_69).

### Record signature and publication

Ask the manufacturer to review the product and release, identified legal obligations, evidence and declaration wording in one package. After their approval, record the approver's name, role and date under `approval`, with the returned `reviewSha256`. That fingerprint ties approval to the reviewed inputs. If the record or an input changes, verify the revision before relying on the earlier approval.

After recording approval, regenerate the package with `--output` pointing to a new private directory. When the result shows `ready-for-signature`, open the declaration in that directory. The authorized person completes the place and date of issue, name, role and signature. They can print the reviewed declaration for signing or use the company's approved signing process. Retain the full signed file and record its path, fingerprint, signatory, role, place, date and review fingerprint under `signedDeclaration`. Rerun the check. It verifies the retained bytes and the reference to the review. The manufacturer attests to the signature and the conformity decision. [CRA Article 28 and Annex V](https://eur-lex.europa.eu/eli/reg/2024/2847/oj/eng#art_28).

For another language, format the approved translation as a PDF or another document accepted by the manufacturer's signing process. Include the Annex V signing fields.

After separate manufacturer authorization, use the [official CE artwork](https://single-market-economy.ec.europa.eu/single-market/goods/ce-marking_en#how-to-reproduce-the-ce-mark). Keep the proportions and make the mark visible and legible. For software, place it on the full declaration or on an accompanying website in a section users can reach easily and directly. Check that the mark applies to the product and that the declaration covers any other legislation that also requires it. If you place the mark on the declaration, prepare the marked document with the signer so the retained and published file is the one the company approved. Use the full or simplified document route chosen in the record. Check access from a user's view and retain a receipt. Record that receipt's path and fingerprint, who approved publication and when, the publication date, and the fingerprints of the review and signed declaration under `publication`. [CRA Article 30](https://eur-lex.europa.eu/eli/reg/2024/2847/oj/eng#art_30) · [CE marking principles and proportions](https://eur-lex.europa.eu/eli/reg/2008/765/2021-07-16/eng).

Use the [conformity record schema](../../schemas/cra-conformity.json) for the exact field names. Update the record using the approvals and documents the manufacturer provided.

Keep the technical file and signed declaration available for the applicable retention period. Reopen this record when a release changes the scope, evidence or applicability decision. [CRA Article 13(13)](https://eur-lex.europa.eu/eli/reg/2024/2847/oj/eng#art_13).

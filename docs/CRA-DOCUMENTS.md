# Prepare draft compliance documents

When you start preparing documents for a product review, decide where the drafts will live. Both kinds need private storage while you work on them.

- **Private review package.** Keep the product description, decisions about which rules apply, security risks, test results and links to supporting evidence together. The owner uses this package to check what the team can substantiate and what still needs work.
- **Customer-facing drafts.** Prepare the information you expect to share with users, such as how to report a security problem and how long the product will receive fixes. The owner reviews the wording before anything goes out.

Keep records of actual or suspected incidents in the project's approved case system. [Find the incident storage instructions](CRA-REPORTING.md#select-private-case-storage).

## Preview and confirm the destination

With an agent, start with this checklist. Show it again after each step, mark confirmed steps complete and explain the next action. When picking up later, check the saved settings and resume from the first unfinished item. [Show progress as you go](CRA-GETTING-STARTED.md#show-progress-as-you-go).

- [ ] Check whether the project already has an approved destination.
- [ ] Preview the exact location for both sets of drafts.
- [ ] Confirm the location and save the choice for future drafts.

Reuse a destination the owner already approved for these drafts. If the project needs one, ask where the team wants to keep them and offer a private local folder or a restricted workspace the team already uses. Before saving, privately show the owner the exact path or workspace reference, then confirm who should be able to access it. Applying the choice saves `compliance/cra/document-destination.json` and adds a scoped Git ignore rule if needed. Use the saved choice in the drafting workflow below.

### Preview from the command line

From the installed skill directory, set `PRODUCT_REPO` to the product repository's absolute path. With a compatible Node runtime, check for a saved destination or see the suggested default. These examples use a POSIX shell.

```sh
node src/cli.mjs document-destination --repo "$PRODUCT_REPO"
```

For local storage, use an absolute path or a path relative to the product repository. The preview shows the resolved paths. Under the chosen folder, `review` is for the private package and `customer-drafts` is for materials awaiting publication review. This example previews the suggested `docs/discovery/cra-documents` folder. Choose a private folder with appropriate access and keep local drafts out of Git.

```sh
node src/cli.mjs document-destination --repo "$PRODUCT_REPO" \
  --storage local --destination docs/discovery/cra-documents
```

For external storage, choose one approved private destination for both sets of drafts. The connector name is optional. This example uses a fictional workspace reference.

```sh
node src/cli.mjs document-destination --repo "$PRODUCT_REPO" \
  --storage external --destination 'Example Company / Private product review' \
  --connector 'Notion MCP'
```

The external preview shows the storage mode and whether a connector is configured. Check the exact reference with the owner in the private setup review. To save either choice, repeat the command with the selected options and add `--apply` after the owner confirms the target. For a local choice, setup protects the settings file. Check the draft folders separately before writing.

For a future external write, confirm the destination, access and intended audience with the owner. Use an authorized connector only after approval for that write. If access is unavailable, agree on a private manual handoff and have the owner verify where the draft landed. Keep signing and publication for separate owner review.

## Change where future drafts go

Preview the new choice, confirm it with the owner and apply it using the same options. The change directs future drafts to the new destination. Keep the references to earlier drafts so the team can still find them. Treat any move or copy of existing drafts as a separate task for the owner's approval.

## Assemble the first review package

Start with one product. Open its existing [applicability decisions](CRA-CATALOGUE.md#record-a-product-decision), [risk assessment](CRA-RISK.md), [release records](CRA-RELEASE-EVIDENCE.md) and [security support decisions](CRA-VULNERABILITY-HANDLING.md). Reuse their verified facts. Confirm the saved destination and its access before saving the package. Mark each draft with its product, date and review status. Keep names and versions precise enough to find the corresponding build or deployment later.

Build the review package from the [requirement checklist](CRA-GETTING-STARTED.md#work-through-the-requirements) and the evidence for the release candidate. Where the CRA conformity requirements apply, complete the technical file and assessment before placing the product on the market. The signed declaration, CE marking and accompanying user information must be ready where applicable. After publication, add receipts and production verification to the same file. [CRA Articles 13, 30 and 31](https://eur-lex.europa.eu/eli/reg/2024/2847/oj/eng#art_13).

- [ ] Confirm which product and releases the drafts cover and where the drafts belong.
- [ ] Check that the draft locations are private and protected from accidental Git commits.
- [ ] Match each security requirement to the checks and records that support it.
- [ ] Assemble the technical file and note which checks still need evidence.
- [ ] Draft the information users will receive and flag wording that needs a decision.
- [ ] Review the proposed assessment route and open items with the manufacturer. Review declaration fields when a declaration is called for.

Show the checklist after each step. For each gap, record the missing evidence, who can resolve it and the next check. Use a short index for the owner with links to the drafts and evidence. When an assessment tool says an entry is unresolved, check whether you still need an applicability decision or have already identified a missing safeguard. Use the assessed requirements and supporting evidence to judge readiness.

Check what is due for each product before building the sign-off checklist. Use the available dated supply evidence and the planned changes to decide whether the general requirements apply or whether the team is preparing early. For a product supplied before 11 December 2027, review Article 69 and record what would cause you to review applicability again, such as a substantial modification from that date. Keep the current incident reporting duties visible. When preparing early, keep future signature, CE marking and publication steps with their trigger so the owner can finish the present review. [CRA Articles 69 and 71](https://eur-lex.europa.eu/eli/reg/2024/2847/oj/eng#art_69).

Use the [classification guide](CRA-CATALOGUE.md#choose-how-to-check-conformity) to recommend a route and explain what the manufacturer will need to do. Explain the implications of any open question before asking the owner for a fact. Use the supported route to assemble the draft package. When a declaration is called for, show the manufacturer why the route applies to the exact release and which checks remain. Track release verification, any required outside assessment and signing at that stage.

Before writing drafts inside a Git checkout, check both approved folders. From the project root, `git check-ignore -q -- <planned-file>` succeeds if Git ignores that file. Use `git ls-files -- <draft-folder>` to check for already-tracked files. If Git would pick up the drafts, tell the owner and offer a narrow private exclusion or an already protected destination. A checkout-local `.git/info/exclude` entry also needs to be set up and verified on a second machine. If Git already tracks files there, bring that fact to the owner before changing anything in the existing records. Recheck the protection when you change destinations or resume from another checkout.

For the evidence review, use the Annex I entries in the [catalogue](CRA-CATALOGUE.md). Annex I lists the CRA's security requirements for the product and duties for handling vulnerabilities. For each entry, record its catalogue ID, the affected product and release, what the evidence establishes and the next check. For example, a test of sign-in on a local build shows how that build behaves. To make a claim about a store release, trace the tested code and settings to the artifact that users receive. Products that share code can link to the same test and keep separate proof of where the tested control is deployed. Carry any open checks into the technical file. [CRA Annex I](https://publications.europa.eu/resource/cellar/343ab8c4-d80e-11ef-be2a-01aa75ed71a1.0001.03/DOC_3#page=61)

Label what the evidence already covers, what genuinely needs a decision or a test for this release, and what happens during maintenance or only when a real issue occurs. Group release blockers into a short action list with concrete checks. For a requirement that does not apply, record the reason in the risk assessment. An existing monitor can be evidenced by a test run, and the next scheduled run belongs to ongoing operation. An unverified required safeguard stays open until the team has evidence or a documented applicability decision. [CRA Article 13(2)–(4) and Annex VII](https://eur-lex.europa.eu/eli/reg/2024/2847/oj/eng#art_13).

| Draft | What to put in it and how to review it |
| --- | --- |
| Technical file | Describe the product, its purpose and exact versions, how its components work together, how it is built and monitored, and how vulnerabilities and updates are handled. Link the risk decisions, component inventories, support rationale, applicable specifications and test reports. Keep a local test, a build candidate and production evidence labelled by what each verifies. Include the declaration and any additional applicable records once ready. [CRA Annex VII](https://publications.europa.eu/resource/cellar/343ab8c4-d80e-11ef-be2a-01aa75ed71a1.0001.03/DOC_3#page=68) |
| Information users will receive | Explain how to identify, install, use, update and retire the product securely. Include the manufacturer and reporting contact, applicable security risks, support details, and the declaration link when applicable. Write for the users' language and verify instructions against the actual product. Leave an unknown end date or URL visibly open in review. [CRA Annex II](https://publications.europa.eu/resource/cellar/343ab8c4-d80e-11ef-be2a-01aa75ed71a1.0001.03/DOC_3#page=63) |
| Declaration review | Identify the product and manufacturer, the assessment route, and the fields and evidence required for the declaration. Leave approval, signature and issue date open for the manufacturer. If a simplified declaration will accompany the product, confirm the exact address for the full declaration before publishing. [CRA Annexes V and VI](https://publications.europa.eu/resource/cellar/343ab8c4-d80e-11ef-be2a-01aa75ed71a1.0001.03/DOC_3#page=66) |

An agent can assemble these Markdown drafts from your records. The local destination command saves the draft locations. The conformity command below assembles the reviewed inputs and generates the declaration forms.

For a readiness review, give the owner one short index with the decision, the evidence for each product and the follow-ups still open. Record who will handle each follow-up and when. If the private draft area is already an appropriate place to retain the preparation record, ask the owner to confirm it. That keeps the evidence links working. Before copying to a new location, check that the recipient will still be able to open the linked files and that the destination is private.

When a conformity declaration is due, preview where the signed package will be retained and where approved user materials will be published. Confirm those destinations with the owner. Keep a versioned copy of the signed record and a reference to the published version with its associated product release. [CRA Article 13(13), (18) and (20)](https://publications.europa.eu/resource/cellar/343ab8c4-d80e-11ef-be2a-01aa75ed71a1.0001.03/DOC_3#page=16)

## Prepare the declaration and CE marking

The EU Declaration of Conformity is the statement the manufacturer signs to take responsibility for an identified product's conformity. This workflow covers Module A, where the manufacturer performs the assessment internally. Use the existing classification decision. If it requires a different route, explain what is needed and keep the sign-off step open. Early preparation produces a complete unsigned form and evidence package once the current review is complete. Recheck the applicable legislation and dates before making a formal declaration or marking the product. [CRA Articles 28–32 and 69](https://eur-lex.europa.eu/eli/reg/2024/2847/oj/eng#art_28).

If you only have the packaged app, start by [finding out which rules apply](CRA-GETTING-STARTED.md#prepare-for-cra). Bring the resulting classification and release records to this checklist. Apply the [release gate](CRA-GETTING-STARTED.md#release-gate) to the agreed product assessment. Use this workflow to finish early preparation or to complete formal conformity when it applies.

Show the steps that apply to the current review at the start and after each step. For early preparation, carry future formal steps into the handoff. Resume from the saved conformity record and the first applicable open item.

- [ ] Check the product, its market dates and the assessment route. Check the rules that apply to the named release.
- [ ] Collect the technical file, release records and component inventories. Draft the information users will receive, including the required languages.
- [ ] Generate the private review package and resolve blockers.
- [ ] If preparing early, review and retain the final unsigned documents and evidence package. Record ongoing obligations and when to review applicability again.
- [ ] When formal conformity applies, record the manufacturer's approval of the exact reviewed version. Have an authorized person sign, then retain the signed file and verify its link to the approved package.
- [ ] Obtain separate authorization to publish. Check where users can access the declaration and CE marking, then record what was published.

### Generate a private review package

Use the [fictional record](../examples/cra-conformity/record.json) as a starting point. With an agent, describe the product and point it to your existing decisions and evidence. Ask it to fill in the record and explain any remaining questions. Keep the record in the private product workspace with file paths relative to it. Each input has a SHA-256 fingerprint, which lets the tool detect changes after review. Keep bulky originals in your approved evidence store with a retained reference. The package can include the technical document, Annex I evidence and risk decisions, customer information, and release inventories. Mark missing or partial coverage and record unresolved mandatory requirements under `blockers`.

To find a file's fingerprint yourself, run `shasum -a 256 path/to/file` and use the first value. When a decision changes, update the original product record. The exported `source-record.json` preserves the snapshot for that review.

Run the command from the installed skill directory. Point it at your record and a new private directory inside the approved local destination. The command creates the directory, and any parent must already exist. For an external document destination, prepare the package locally and confirm the exact external write with the owner before sending it.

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

Use the [conformity record schema](../schemas/cra-conformity.json) for the exact field names. Ask the agent to read the schema and update the record using the approval and documents you provide.

Keep the technical file and signed declaration available for the applicable retention period. Reopen this record when a release changes the scope, evidence or applicability decision. [CRA Article 13(13)](https://eur-lex.europa.eu/eli/reg/2024/2847/oj/eng#art_13).

## Close out the working files

After the owner approves the final document set, save it in the chosen maintained location. Check that the release record links to the dependency inventories, artifact and inventory fingerprints, store or provider receipts, and verification results. Move any decisions or evidence the final file still relies on out of the working area before cleaning it up.

Show the owner which working files and downloaded artifacts are ready to remove. A large copy of a hosting provider's deployment package can be removed after verification if the saved records answer the team's expected questions and the owner agrees. Keep the release and build identifiers, source revision, checksum, inventory, provider receipt and dated verification result. Record where to retrieve the original if it is still available. A saved result shows what was verified at the time. Repeating a byte-for-byte check requires the original package.

After approval, remove the agreed temporary drafts, duplicate review output and unnecessary downloads. Reopen the maintained file and check that its required evidence still resolves.

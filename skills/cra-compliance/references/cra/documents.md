# Prepare draft compliance documents

When you start preparing documents for a product review, decide where the drafts will live. Both kinds need private storage while you work on them.

- **Private review package.** Keep the product description, decisions about which rules apply, security risks, test results and links to supporting evidence together. The owner uses this package to check what the team can substantiate and what still needs work.
- **Customer-facing drafts.** Prepare the information you expect to share with users, such as how to report a security problem and how long the product will receive fixes. The owner reviews the wording before anything goes out.

Keep records of actual or suspected incidents in the project's approved case system. [Find the incident storage instructions](reporting-setup.md#select-private-case-storage).

Use the [destination workflow](../shared/destinations.md) to confirm where the drafts belong. [Assessment preparation](preparation.md) explains the expected dossier, and [signing and publication](signing-and-publication.md) leads to the reviewed declaration. Use [cleanup](../shared/cleanup.md) after the owner has approved the retained evidence.

## Preview from the command line

Check the [runtime guide](../runtime.md). From the installed skill directory, set `PRODUCT_REPO` to the product repository's absolute path. With a compatible Node runtime, check for a saved destination or see the suggested default. These examples use a POSIX shell.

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

## Assemble the first review package

Start with one product. Open its existing [applicability decisions](catalogue.md#record-a-product-decision), [risk assessment](risk.md), [release records](release-evidence.md) and [security support decisions](vulnerability-handling.md). Reuse their verified facts. Confirm the saved destination and its access before saving the package. Mark each draft with its product, date and review status. Keep names and versions precise enough to find the corresponding build or deployment later.

Build the review package from the [assessment steps](preparation.md#start-the-assessment) and the evidence for the release candidate. Where the CRA conformity requirements apply, complete the technical file and assessment before placing the product on the market. The signed declaration, CE marking and accompanying user information must be ready where applicable. After publication, add receipts and production verification to the same file. [CRA Articles 13, 30 and 31](https://eur-lex.europa.eu/eli/reg/2024/2847/oj/eng#art_13).

Before writing drafts inside a Git checkout, check both approved folders. From the project root, `git check-ignore -q -- <planned-file>` succeeds if Git ignores that file. Use `git ls-files -- <draft-folder>` to check for already-tracked files. If Git would pick up the drafts, tell the owner and offer a narrow private exclusion or an already protected destination. A checkout-local `.git/info/exclude` entry also needs to be set up and verified on a second machine. If Git already tracks files there, bring that fact to the owner before changing anything in the existing records. Recheck the protection when you change destinations or resume from another checkout.

For the evidence review, use the Annex I entries in the [catalogue](catalogue.md). Annex I lists the CRA's security requirements for the product and duties for handling vulnerabilities. For each entry, record its catalogue ID, the affected product and release, what the evidence establishes and the next check. For example, a test of sign-in on a local build shows how that build behaves. To make a claim about a store release, trace the tested code and settings to the artifact that users receive. Products that share code can link to the same test and keep separate proof of where the tested control is deployed. Carry any open checks into the technical file. [CRA Annex I](https://publications.europa.eu/resource/cellar/343ab8c4-d80e-11ef-be2a-01aa75ed71a1.0001.03/DOC_3#page=61)

Label what the evidence already covers, what genuinely needs a decision or a test for this release, and what happens during maintenance or only when a real issue occurs. Group release blockers into a short action list with concrete checks. For a requirement that does not apply, record the reason in the risk assessment. An existing monitor can be evidenced by a test run, and the next scheduled run belongs to ongoing operation. An unverified required safeguard stays open until the team has evidence or a documented applicability decision. [CRA Article 13(2)–(4) and Annex VII](https://eur-lex.europa.eu/eli/reg/2024/2847/oj/eng#art_13).

| Draft | What to put in it and how to review it |
| --- | --- |
| Technical file | Describe the product, its purpose and exact versions, how its components work together, how it is built and monitored, and how vulnerabilities and updates are handled. Link the risk decisions, component inventories, support rationale, applicable specifications and test reports. Keep a local test, a build candidate and production evidence labelled by what each verifies. Include the declaration and any additional applicable records once ready. [CRA Annex VII](https://publications.europa.eu/resource/cellar/343ab8c4-d80e-11ef-be2a-01aa75ed71a1.0001.03/DOC_3#page=68) |
| Information users will receive | Explain how to identify, install, use, update and retire the product securely. Include the manufacturer and reporting contact, applicable security risks, support details, and the declaration link when applicable. Write for the users' language and verify instructions against the actual product. Leave an unknown end date or URL visibly open in review. [CRA Annex II](https://publications.europa.eu/resource/cellar/343ab8c4-d80e-11ef-be2a-01aa75ed71a1.0001.03/DOC_3#page=63) |
| Declaration review | Identify the product and manufacturer, the assessment route, and the fields and evidence required for the declaration. Leave approval, signature and issue date open for the manufacturer. If a simplified declaration will accompany the product, confirm the exact address for the full declaration before publishing. [CRA Annexes V and VI](https://publications.europa.eu/resource/cellar/343ab8c4-d80e-11ef-be2a-01aa75ed71a1.0001.03/DOC_3#page=66) |

Use [signing and publication](signing-and-publication.md) to assemble and verify reviewed inputs and generate the declaration forms.

For a readiness review, give the owner one short index with the decision, the evidence for each product and the follow-ups still open. Record who will handle each follow-up and when. If the private draft area is already an appropriate place to retain the preparation record, ask the owner to confirm it. That keeps the evidence links working. Before copying to a new location, check that the recipient will still be able to open the linked files and that the destination is private.

When a conformity declaration is due, preview where the signed package will be retained and where approved user materials will be published. Confirm those destinations with the owner. Keep a versioned copy of the signed record and a reference to the published version with its associated product release. [CRA Article 13(13), (18) and (20)](https://publications.europa.eu/resource/cellar/343ab8c4-d80e-11ef-be2a-01aa75ed71a1.0001.03/DOC_3#page=16)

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

From the toolkit checkout, set `PRODUCT_REPO` to the product repository's absolute path. Check for a saved destination or see the suggested default.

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

- [ ] Confirm which product and releases the drafts cover and where the drafts belong.
- [ ] Check that the draft locations are private and protected from accidental Git commits.
- [ ] Match each security requirement to the checks and records that support it.
- [ ] Assemble the technical file and note which checks still need evidence.
- [ ] Draft the information users will receive and flag wording that needs a decision.
- [ ] Review the declaration fields, assessment route and open items with the manufacturer.

Show the checklist after each step. For each gap, record the missing evidence, who can resolve it and the next check. Use a short index for the owner with links to the drafts and evidence. When an assessment tool says an entry is unresolved, check whether you still need an applicability decision or have already identified a missing safeguard. Use the assessed requirements and supporting evidence to judge readiness.

Before writing drafts inside a Git checkout, check both approved folders. From the project root, `git check-ignore -q -- <planned-file>` succeeds if Git ignores that file. Use `git ls-files -- <draft-folder>` to check for already-tracked files. If Git would pick up the drafts, tell the owner and offer a narrow private exclusion or an already protected destination. A checkout-local `.git/info/exclude` entry also needs to be set up and verified on a second machine. If Git already tracks files there, bring that fact to the owner before changing anything in the existing records. Recheck the protection when you change destinations or resume from another checkout.

For the evidence review, use the Annex I entries in the [catalogue](CRA-CATALOGUE.md). Annex I lists the CRA's security requirements for the product and duties for handling vulnerabilities. For each entry, record its catalogue ID, the affected product and release, what the evidence establishes and the next check. For example, a test of sign-in on a local build shows how that build behaves. To make a claim about a store release, trace the tested code and settings to the artifact that users receive. Products that share code can link to the same test and keep separate proof of where the tested control is deployed. Carry any open checks into the technical file. [CRA Annex I](https://publications.europa.eu/resource/cellar/343ab8c4-d80e-11ef-be2a-01aa75ed71a1.0001.03/DOC_3#page=61)

| Draft | What to put in it and how to review it |
| --- | --- |
| Technical file | Describe the product, its purpose and exact versions, how its components work together, how it is built and monitored, and how vulnerabilities and updates are handled. Link the risk decisions, component inventories, support rationale, applicable specifications and test reports. Keep a local test, a build candidate and production evidence labelled by what each verifies. Include the declaration and any additional applicable records once ready. [CRA Annex VII](https://publications.europa.eu/resource/cellar/343ab8c4-d80e-11ef-be2a-01aa75ed71a1.0001.03/DOC_3#page=68) |
| Information users will receive | Explain how to identify, install, use, update and retire the product securely. Include the manufacturer and reporting contact, applicable security risks, support details, and the declaration link when applicable. Write for the users' language and verify instructions against the actual product. Leave an unknown end date or URL visibly open in review. [CRA Annex II](https://publications.europa.eu/resource/cellar/343ab8c4-d80e-11ef-be2a-01aa75ed71a1.0001.03/DOC_3#page=63) |
| Declaration review | Identify the product and manufacturer, the assessment route, and the fields and evidence required for the declaration. Leave approval, signature and issue date open for the manufacturer. If a simplified declaration will accompany the product, confirm the exact address for the full declaration before publishing. [CRA Annexes V and VI](https://publications.europa.eu/resource/cellar/343ab8c4-d80e-11ef-be2a-01aa75ed71a1.0001.03/DOC_3#page=66) |

An agent can assemble these Markdown drafts from your records. The local destination command saves the locations. Automatic document generation is in development.

At sign-off, preview where the signed package will be retained and where approved user materials will be published. Confirm those final locations with the owner. Keep a versioned copy of the signed record and a reference to the published version with its associated product release. [CRA Article 13(13), (18) and (20)](https://publications.europa.eu/resource/cellar/343ab8c4-d80e-11ef-be2a-01aa75ed71a1.0001.03/DOC_3#page=16)

# Choose where draft compliance documents go

When you start preparing documents for a product review, decide where the drafts will live. Both kinds need private storage while you work on them.

- **Private review package.** Keep the product description, decisions about which rules apply, security risks, test results and links to supporting evidence together. The owner uses this package to check what the team can substantiate and what still needs work.
- **Customer-facing drafts.** Prepare the information you expect to share with users, such as how to report a security problem and how long the product will receive fixes. The owner reviews the wording before anything goes out.

Keep records of actual or suspected incidents in the project's approved case system. [Find the incident storage instructions](CRA-REPORTING.md#select-private-case-storage).

## Preview and confirm the destination

With an agent, start with this checklist. Show it again after each step, mark confirmed steps complete and explain the next action. When picking up later, check the saved settings and resume from the first unfinished item. [Show progress as you go](CRA-GETTING-STARTED.md#show-progress-as-you-go).

- [ ] Check whether the project already has an approved destination.
- [ ] Preview the exact location for both sets of drafts.
- [ ] Confirm the location and save the choice for future drafts.

Reuse a destination the owner already approved for these drafts. If the project needs one, ask where the team wants to keep them and offer a private local folder or a restricted workspace the team already uses. Before saving, privately show the owner the exact path or workspace reference, then confirm who should be able to access it. Applying the choice saves `compliance/cra/document-destination.json` and adds a scoped Git ignore rule if needed. The chosen draft location is untouched by setup. Document generation is still in development.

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

The external preview shows the storage mode and whether a connector is configured. Check the exact reference with the owner in the private setup review. To save either choice, repeat the command with the selected options and add `--apply` after the owner confirms the target.

For a future external write, confirm the destination, access and intended audience with the owner. Use an authorized connector only after approval for that write. If access is unavailable, agree on a private manual handoff and have the owner verify where the draft landed. Keep signing and publication for separate owner review.

## Change where future drafts go

Preview the new choice, confirm it with the owner and apply it using the same options. The change directs future drafts to the new destination. Keep the references to earlier drafts so the team can still find them. Treat any move or copy of existing drafts as a separate task for the owner's approval.

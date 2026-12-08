# Set up CRA reporting

Start with the product's repository, any existing reporting instructions and storage the owner already approved. For an active incident, route to [incident intake](incident-intake.md) first so urgent checks can continue while setup is resolved. Use the [runtime guide](../runtime.md) before invoking the CLI.

## Initialize a product repository

Install Compliance Arsenal in the product repository. Start with a preview from the repository root.

```sh
SKILL_DIR="/absolute/path/to/product/.agents/skills/compliance-arsenal"
PRODUCT_REPO="/absolute/path/to/product"
node "$SKILL_DIR/src/cli.mjs" init --repo "$PRODUCT_REPO"
```

Review the listed changes, reused files and any conflicts. A fresh preview asks where incident notes, drafts and submission confirmations belong. Choose private case storage, preview with the selected options and add `--apply` to the same command when the plan matches the intended setup.

The initializer adds a marked route to the installed skill in the root `AGENTS.md`, or in an existing non-empty `AGENTS.override.md` where Codex reads that file first. The route links to the project guide. The default is `docs/CRA-REPORTING.md`. If the team keeps runbooks elsewhere, preview with `--guide-path` and a Markdown filename relative to the repository root. For a monorepo, include the package directories in that path.

```sh
node "$SKILL_DIR/src/cli.mjs" init --repo "$PRODUCT_REPO" \
  --guide-path 'packages/mobile/Team Runbooks/CRA-REPORTING.md' --case-storage local
```

Setup uses that path for the guide and the agent link. Later runs recover the path from the marked link. To relocate a guide with the owner's approval, move the file first, then preview `init` with the new `--guide-path` and apply the link update after reviewing it. The guide path is independent of private case storage and the location of review and customer drafts.

If the initializer already set up the incident route, preview again to review the saved storage choice and proposed changes. If the project has its own reporting guide, keep that guide and review its skill references in the project instructions.

The starter profile is `compliance/cra/reporting-profile.template.json`. Copy it to `compliance/cra/reporting-profile.json` and replace the null required fields with verified facts. Use the [readiness questions](reporting-records.md#get-ready) to establish the coordinating country, reporting lead and access. Treat the empty release list as a prompt to add identifiers you can verify. Leave unknown facts in preparation notes until confirmed. The reporting commands accept a completed profile, and the initializer reuses an existing schema-valid profile. Use roles in the shared project configuration and keep private contact details where your company manages access.

### Select private case storage

Before applying fresh setup, the project owner chooses where to keep incident notes, drafts and submission confirmations. Ask where these belong when the project has no selected storage. Offer the toolkit’s private local case folder or an approved destination in an existing case system. In the private setup review, confirm the exact local path or external location with the owner. An explicit instruction to apply setup to that destination counts as confirmation. For CLI use, preview the selected options and confirm by passing `--apply`. The external reference stays out of the CLI receipt.

For private local storage, preview with:

```sh
node "$SKILL_DIR/src/cli.mjs" init --repo "$PRODUCT_REPO" --case-storage local
```

Local setup prepares the ignored `compliance/cra/cases/` directory with owner-only permissions where supported. Git ignore helps avoid accidental additions. Use an access-controlled machine and approved backups.

Check whether the person who files can still reach the case while away from their usual device. If the records live only on that device, record the limitation and agree where to keep a private timeline if it becomes unavailable. In a live case, save the facts and original timestamps that are available and continue the deadline-based review. Reconcile the records when access returns. A relay contact can pass along the facts and urgency. A backup filer needs separate company authorization and their own portal access.

For an external case system, supply the destination and an optional connector name. These are example values for a fictional private Notion location.

```sh
node "$SKILL_DIR/src/cli.mjs" init --repo "$PRODUCT_REPO" \
  --case-storage external \
  --case-destination 'Example Company / Private security / CRA cases' \
  --case-connector 'Notion MCP'
```

After review, add `--apply` to your chosen command. The shareable `compliance/cra/case-storage.json` records only the `local` or `external` mode. External setup records the approved reference and optional connector hint in the ignored, owner-only `compliance/cra/case-destination.json` and leaves a new checkout without a repository case folder. Supply a destination identifier or reference that omits credentials. Keep the private reference out of setup summaries and shared logs. Initialization performs local configuration. It makes no MCP calls.

### Change a case destination

To direct new cases to a different page, folder or project within external storage, preview `init` with the new `--case-destination` and an updated `--case-connector` if needed. Confirm the new destination in the private setup review and apply the same options. The initializer updates only the private configuration. Resume existing cases through their approved references. Move or copy existing records only if the owner separately approves the migration and its access controls.

The local mode provisions a standard directory. The reporting CLI accepts a case file path in any approved location and writes the draft to standard output, so the caller can save a draft at another approved path. To change the project's default away from its provisioned local folder or to switch storage modes, review the project guide, existing records and access with the owner.

### Review a setup conflict

Read the reported file and reconcile the conflict manually before previewing again. Keep unrelated instructions and ignore rules. For a profile that fails validation, use the [profile schema](../../schemas/article-14-profile.json) and the project’s verified facts to repair it. If Git already tracks case files or their access is unexpected, preserve them in approved private storage and have the repository owner review their protection.

### Set up another machine

Install the same approved skill release in the product repository on the new machine. For external storage, resupply the approved destination and optional connector using the same storage mode, since the private destination file stays local. Use approved private storage to transfer real records. Open the installed skill and run a fictional case on the new machine.

Finish by showing what setup changed, which profile facts remain open and the next owner action. Use a [fictional case](practice-case.md) to check the workflow before using it on a live case.

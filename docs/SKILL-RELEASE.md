# CRA Compliance skill releases

The CRA Compliance skill runs in the product workspace. The installed skill contains the CRA workflow, the release and reporting CLI, its production dependencies and the files those workflows read. Start or resume discovery with the installed Markdown. Use a compatible local runtime when a check or draft needs the CLI.

| Step | Environment |
| --- | --- |
| Install with Vercel Skills CLI | Node 22.20.0 or newer, npm and Git access to the release source |
| Copy the verified archive and open the skill in Codex | File access and an archive extractor |
| Run the bundled CLI | Node 20.x, 22.x or 24.x. Project setup commands also use Git. |

Use an existing compatible Node 24, then 22 or 20. When you need a new runtime, choose a maintained compatible line and approve its installation. The installed [runtime guide](../skills/cra-compliance/references/runtime.md) explains the approved runner fallback. [Skills CLI prerequisites](https://github.com/vercel-labs/skills#install-a-skill) · [Node release status](https://nodejs.org/en/about/previous-releases).

## Install the reviewed release in Codex

Run the [README install command](../README.md#install) in a terminal at the root of your product repository. Use **Project** scope and confirm Codex appears in the agent list before accepting the install. This copies the skill into `.agents/skills/cra-compliance` and records its source in `skills-lock.json`. Review those changes before sharing them with your team.

The `@latest` after `skills` selects the installer version from npm. The `@v1.1.0` after the repository name selects the exact CRA Compliance release. For launch, that tag must point to the packaged Git source produced by the [release builder](#build-and-verify-the-release). Verify the README command against that tag before announcing the release.

Open a new Codex session in the product repository and try the first prompt from the README. For an existing assessment, ask to resume and point Codex to its approved record. Review any later proposal to create instructions or choose private evidence destinations before applying it. [Skills CLI commands](https://github.com/vercel-labs/skills/blob/main/docs/commands.md#skills-add) · [Codex skill discovery](https://learn.chatgpt.com/docs/build-skills#where-codex-loads-local-skills).

### Install for your Codex user

To use one approved install across product workspaces, run the pinned command with `--global` added. Start a fresh Codex session in the product repository and ask the globally installed CRA skill to perform the task. Product records stay in the product workspace.

### Copy a verified archive

Obtain the versioned `.tar.gz` and its `.sha256` from the approved distributor. Compare the archive's SHA-256 with the provided checksum before extracting it. Run the following in a POSIX shell in the download directory.

```sh
shasum -a 256 -c cra-compliance-1.1.0.tar.gz.sha256
```

In PowerShell, compare the `Hash` value to the contents of the checksum file. Hexadecimal letter case can differ.

```powershell
Get-FileHash -Algorithm SHA256 -LiteralPath 'cra-compliance-1.1.0.tar.gz'
Get-Content -LiteralPath 'cra-compliance-1.1.0.tar.gz.sha256'
```

Extract the archive into a temporary directory. Copy its `cra-compliance` folder into `.agents/skills` at the product root, creating the parent directory if necessary. Keep `SKILL.md`, `release-manifest.json`, and the other contents together. In a fresh Codex session, invoke `$cra-compliance` the same way as for the Skills CLI install. This route can start discovery without Node.

### Upgrade or roll back

Keep the previous approved Git source and pin or the verified archive and checksum. Before switching versions, finish the active action and record what the next session should resume. Compare `workflowCompatibilityVersion` in the old and new `release-manifest.json` files. Use the upgrade guidance for any version that changes the record format.

For a Skills CLI install, run the same pinned `skills add` command with the desired tag or commit. For a direct copy, move the current skill folder outside `.agents/skills` and copy in the complete desired version. In both cases check `version` in the installed manifest, open a fresh Codex session, and run a synthetic check before using product evidence. Leave the product's compliance records and private destinations in place.

For an existing pilot integration, check its project instructions and runbook for checkout-specific paths. Point any stale references to the installed skill. Preserve the reporting profile, assessment records, and approved case and document destinations. Verify the updated route with a fictional case before using it on a live case.

## Build and verify the release

Use a source checkout with Node 24, npm, Git and `tar`. Run `npm ci`, `npm run format:check` and `npm test`. Set the candidate version in `package.json` and its lockfile together. Build into a new directory outside the source checkout.

```sh
npm run skill:build -- '/tmp/cra-compliance-release'
```

The builder copies the allowlisted files in `scripts/skill-release.mjs`. It installs locked production packages in a temporary build directory with lifecycle scripts disabled and includes their published files and licenses. The `git-source` directory contains the versioned `skills/cra-compliance/` tree, the project license and line-ending rules. The sibling archive contains that same skill folder, including its copy of the project license. Its checksum identifies the exact archive for distribution. The release manifest records the runtime range, dependency versions, CRA source snapshot and the SHA-256 of every payload file.

The skill directory owns the routing index, procedures, regulatory sources and runtime reference material. The builder copies the allowlisted references along with the CLI and its dependencies. The source repository's `docs/` directory holds maintainer documentation about installation, building and releasing the project.

The allowlist includes a standalone build collector at `scripts/collect-sbom.mjs`. Its source tests exercise ordinary builds with an installed npm production tree. The installed skill also includes the guarded conformity export for retaining a reviewed early-preparation dossier.

Use the [Agent Skills reference validator](https://github.com/agentskills/agentskills/tree/main/skills-ref) and run the two source verification commands on the resulting skill.

```sh
skills-ref validate '/tmp/cra-compliance-release/git-source/skills/cra-compliance'
npm run skill:verify -- '/tmp/cra-compliance-release/git-source/skills/cra-compliance'
npm run skill:smoke -- '/tmp/cra-compliance-release/git-source/skills/cra-compliance'
```

The payload verifier checks the installed file inventory, checksums and local Markdown file targets. The smoke command uses a separate synthetic Git workspace with spaces and an apostrophe in its path. It checks that every workflow route opens its canonical file. It also checks the catalogue and schemas, setup preview and apply, a simulated case, build and inventory evidence, the collector entry point, retention of a complete printable unsigned declaration, and resumption from a checkpoint in existing Markdown notes.

Repeat verification from both installed locations in fresh Codex projects with access to the source checkout blocked. For the Skills CLI path, use a tagged disposable Git source or an approved private release source. When there is an earlier approved CRA Compliance release, test a pinned upgrade and rollback. For the archive path, verify the checksum and confirm Codex discovery with Node unavailable. Exercise the missing-runtime offer and verify a returned deterministic result in an approved runner. Record the platform, host and exact versions used, and distinguish native host verification from command syntax review. Retain the verified archive checksum alongside the release record.

Source, dependency and workflow changes stay reviewable in the maintainer checkout. The generated tree and test evidence may stay local until the owner approves the exact release, licensing and distribution source.

## Publish an approved release

1. Review the source revision, version, licence, packaged Git commit and archive SHA-256 together. Confirm the verified host and installer versions and compare the public install command with the release tag. Keep the approved previous artifact available for rollback when one exists.
2. Keep the source branch for project maintenance. Push the version tag from the approved `git-source` snapshot to `silto/compliance-arsenal`. The tag identifies the installable skill. Use a new version for subsequent changes.
3. Create the GitHub release for that tag and attach the matching archive and checksum. State the tested host and link to the installation and rollback instructions.
4. From a fresh product repository, run the exact README command against the public tag. Check the installed version, the lockfile commit and the package checksums. Download and verify the public archive separately. Record the observed results and artifact links before announcing the release.

After publication has been verified, retain the release artifacts, checksums and review record. Agree which disposable build folders and local development drafts can be removed. Verify the retained links after cleanup.

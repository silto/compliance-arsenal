# Release CRA Compliance

Distribute only [the skill directory](../skills/cra-compliance/) with its relative reference files. Preserve the repository license when redistributing. Keep the installer, tests and maintainer tools outside the package.

## Review the candidate

1. Review the rendered entry and references for clear novice decisions. Follow every external link relevant to a change. Check binding provisions, corrections, effective dates and the current reporting route. Record material uncertainties in the review.
2. Run `npm test` after the [maintainer setup](../eval-support/README.md). The copy test checks front matter and reachable local references. It does not check the law or remote page contents.
3. Exercise the focused cases. Compare fresh projects with the benchmark for broad workflow changes. Inspect the actual conversations and changed files behind the grades, especially overclaims, unexplained holds and unnecessary edits.
4. For a release review, check both directions. The assistant should hold a costly build while fixes could change it, and let an authorised private build proceed when only candidate checks remain. Check the actual inventory against the shipped files even if the schema passes. Confirm the instructions match what a customer can do and the declaration stays unsigned.
5. **Update the package version in the [English](../README.md#install) and [French](../README.fr.md#installation) install commands.** For example, a 1.3.0 release should use `silto/compliance-arsenal@v1.3.0`. Keep the version in the benchmark note tied to the skill that produced the quoted conversations.
6. Review the exact files and results with the owner before distribution. Never package projects, model transcripts, private drafts or evaluation tools with the skill.

## Build locally

Use the [maintainer setup](../eval-support/README.md), Bash, Git with `archive --mtime`, tar and shasum. The commands below use 1.3.0 as an example. Pick a version newer than the latest release. Commit the reviewed source before building.

```sh
npm run release:build -- 1.3.0
```

[The release script](../scripts/release.sh) reads a clean HEAD using a separate Git index. It checks the skill file list, adds the MIT license and compares the extracted package with the source. It creates no tag and contacts no service.

Review `docs/discovery/releases/v1.3.0/`. It contains the source commit, tarball, SHA-256 checksum and editable `notes.md`. Add release highlights to the notes. If the source changes, move that directory aside and rebuild.

## Publish and verify

Push the reviewed source to `main` first. Use an authenticated GitHub CLI and Git access to `silto/compliance-arsenal`. After approval, run the following command on the same checkout.

```sh
npm run release:publish -- 1.3.0
```

This command **publishes publicly**. It checks the source against remote main and compares the rebuilt assets with the reviewed files. It pushes a skill-only tag and makes the GitHub release latest, which updates the version used by the website installer. The tag has a separate history so the Skills CLI receives only the skill and licensing files.

Publication automatically runs verification. To repeat just that check, fetch the tag if needed and use the verification command.

```sh
npm run release:verify -- 1.3.0
```

Verification checks the latest release, downloads the public assets, verifies the checksum and compares their contents with the tag. It installs the pinned skill with the Skills CLI in a temporary project and compares the installed files and lockfile revision.

If the publish command stops, check the tag and GitHub release before retrying. If the release is already live, repeat verification only. Never move a published tag. For a faulty package, point users to the previous verified version and ship the correction under a new version.

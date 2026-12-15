# Run a deterministic check

Read `nodeRuntime` in the installed [release manifest](../release-manifest.json) for the toolkit's supported Node.js versions. This runtime is separate from the version required to install a skill with the Skills CLI. Discovery, product scoping and ordinary reading need only the installed Markdown and product records.

Before invoking the CLI, check the execution environment and run `node --version` or the equivalent using the candidate binary. Prefer an existing supported Node 24, then a supported Node 22 or 20 in that order. Check compatible runtimes already available through the user's version manager or project tooling. Select the verified executable for each command.

If no compatible runtime is available, explain the pending check and ask once for permission to install a maintained version with the user's usual tooling. If declined or unavailable, offer an approved runner. Confirm the destination and inputs before transferring any records. Use the same skill version, commands and evidence. Verify returned results against the actual candidate and inputs. Keep unrun checks open and continue independent work.

## Invoke the bundled CLI

Use the installed skill's absolute `src/cli.mjs` path and explicit paths to product inputs. Resolve the product inputs before calling the command. Quote paths and pass them as separate arguments. The skill already bundles its production dependencies.

For example, from a product workspace in a POSIX shell:

```sh
node "/absolute/path/to/cra-compliance/src/cli.mjs" release-check --record "/absolute/path/to/product/release record.json"
```

In PowerShell:

```powershell
node 'C:\absolute\path\to\cra-compliance\src\cli.mjs' release-check --record 'C:\absolute\path\to\product\release record.json'
```

Use `catalogue` for the packaged requirements, `init` and `document-destination` for setup previews, `check` and `report` for reporting records, `release-check` for release evidence and `conformity` for the document review. Read `--help` for the arguments. Pass only an approved new private output path when generating review documents. Inspect the result, including any blockers or missing evidence, before reporting completion. A verified file or generated draft leaves legal conclusions and authorization to the manufacturer.

Use `progress-read` and `progress-save` to [resume and update an assessment in its approved Markdown document](shared/resume.md). Start with the default summary. Use `--view facts` for owner answers, `--view queue` for a batch of actions and `--view step --step <id>` for one decision. Use `--view impact` when evidence changes. Reserve `--view full` for inspecting the expanded record or plan. Use `--view handoff` to check the release decision. Save corrections with the [owner facts patch](shared/resume.md#retain-owner-facts).

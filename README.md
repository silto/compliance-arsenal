# CRA Compliance

CRA Compliance is the open-source Agent Skill from Compliance Arsenal for software teams working through the EU Cyber Resilience Act (CRA). Start with your product and the way customers get it. The skill helps your agent review what may apply, find evidence in the repository, and prepare records your team can maintain.

## Install

For local review, [build and verify the skill](docs/SKILL-RELEASE.md#build-and-verify-the-release) and [install the archive](docs/SKILL-RELEASE.md#copy-a-verified-archive). After the v1.2.0 tag is published, you can install it from your product repository with the following command.

```sh
npx skills@latest add silto/compliance-arsenal@v1.2.0 --skill cra-compliance --agent codex
```

Choose **Project** when using the installer. Open a new Codex session in the same repository and try this prompt.

> Use the `cra-compliance` skill to check whether the EU Cyber Resilience Act applies to this project.

See the [installation guide](docs/SKILL-RELEASE.md#install-the-reviewed-release-in-codex) for runtime requirements and the verified archive option.

## Start with applicability

The [applicability review](skills/cra-compliance/references/cra/applicability.md) starts read-only. Your agent checks what you supply, how and where customers get it, and which questions need a closer look. Review the result with your team.

If you decide to proceed, ask for a [full CRA assessment](skills/cra-compliance/references/cra/preparation.md). The skill helps you identify the appropriate conformity assessment route, work through requirements and verify evidence. It can help your team prepare for an outside assessor when that route applies.

## What you can prepare

- A product-specific applicability and route review with the facts, outstanding questions, and next steps.
- A progress record your team can resume, with requirements, evidence, and pending decisions.
- Release evidence for the version you plan to ship, including the build and its component inventory.
- Draft technical documentation, user information, and a declaration for the manufacturer to review.

The manufacturer owns conformity decisions, signatures, publication, and reporting. The [workflow map](skills/cra-compliance/references/cra/workflows.md) also covers incident intake, reporting rehearsal, keeping records current, and data-erasure and restore checks.

## Test the current skill

Run `npm run eval` for a synthetic assessment or `npm run benchmark` to compare a handover with and without the skill. Both use your signed-in Codex allowance. See [evals](evals/) and [benchmark](benchmark/) for prerequisites and options.

## Learn more and contribute

- [Skill entry](skills/cra-compliance/SKILL.md) · [Verify and build a release](docs/SKILL-RELEASE.md#build-and-verify-the-release)
- [Report an issue](https://github.com/silto/compliance-arsenal/issues) · [Propose a change](https://github.com/silto/compliance-arsenal/pulls) · [MIT License](LICENSE)

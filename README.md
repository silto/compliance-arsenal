# Compliance Arsenal

Compliance Arsenal is an installable Agent Skill for working through the EU Cyber Resilience Act. It guides applicability reviews, evidence and document preparation, release reviews, and incident reporting. Its bundled CLI checks records and generates drafts using files in the product's approved workspace. The manufacturer owns conformity decisions, signatures, and filings.

## Use the skill

Install a reviewed release in your product repository, open Codex, and say “Use $compliance-arsenal. I'm new to the CRA. What should I do first?” The skill also works from a checked archive copy. [Installation and runtime requirements](docs/SKILL-RELEASE.md#install-the-reviewed-release-in-codex).

## Maintain the project

The source [skill entry](skills/compliance-arsenal/SKILL.md) and its references define runtime behavior. The release builder packages them with the CLI, catalogue data, schemas, templates, and fictional examples. The installed skill runs from its own directory.

Run `npm run format` after JavaScript changes, then `npm run format:check` and `npm test`. [Build and verify a release](docs/SKILL-RELEASE.md#build-and-verify-the-release).

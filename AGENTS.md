# Compliance Arsenal repository guide

Write code, schemas, agent instructions and maintained documentation in English. Keep the reusable toolkit independent of any pilot product.

Design every user entry point for someone who knows their product and is new to compliance. Start from the user's goal or symptom. Explain the next action, why it matters, what a result means and where to resume. Introduce legal terms when they first matter. Use product records before asking one focused question at a time, and explain the reasoning even when the user gives the right answer. Keep schemas, catalogue IDs and CLI details behind the guided path with a documented way to inspect them.

When a user starts using Compliance Arsenal or asks to resume a workflow, follow the [skill entry](skills/compliance-arsenal/SKILL.md) for first use and the [operating rules](skills/compliance-arsenal/references/operating-rules.md) for the progress checklist. Apply the [release gate](skills/compliance-arsenal/references/cra/release-gate.md) before a production build handoff or distribution.

Write internal scripts and tests so a reviewer can follow their behavior. Use descriptive names, explicit control flow and comments that explain non-obvious decisions. Run `npm run format` for JavaScript changes and verify with `npm run format:check` and `npm test`.

Maintain the portable customer entry under `skills/compliance-arsenal/`. Follow the [skill release guide](docs/SKILL-RELEASE.md) to build the allowlisted package, verify both installation paths and review a version before distribution.

Put work-in-progress specs, plans, tickets and research in the ignored `docs/discovery/` directory. Use `docs/` for maintained project architecture, installation, build and release documentation. Keep runtime procedures and reference material inside the skill or its packaged dependencies. Keep product source, pilot-only configurations and private evidence in the owning product workspace. Use synthetic data for reusable examples and tests.

Treat the Official Journal as the binding regulatory source. Record the status and dates of source versions, and keep interpretations, engineering controls and evidence distinct. Automation validates individual inputs and evidence. Manufacturer decisions, reports and declarations require human ownership and approval.

When researching CRA applicability, notification or conformity, start with the [CRA regulatory sources](skills/compliance-arsenal/references/cra/regulatory-sources.md) and check for updates to the cited provisions.

Erasure requests and restores that could bring back erased personal data use the [data erasure recipe](skills/compliance-arsenal/references/utilities/erasure.md). Use the product runbook for storage and access details.

When initializing CRA reporting in a product repository, follow [private case storage setup](skills/compliance-arsenal/references/cra/reporting-setup.md#select-private-case-storage). Preview first. If the project has no storage choice, ask where incident notes, drafts and submission confirmations belong. Confirm the exact destination privately before applying a new or changed choice. Reuse an existing approved configuration.

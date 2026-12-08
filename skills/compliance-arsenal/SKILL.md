---
name: compliance-arsenal
description: Guide explicit EU Cyber Resilience Act (CRA) applicability, preparation, release review, document maintenance, and security reporting requests. Also use for product data erasure or when an authorized investigation uncovers credible signs of compromise.
compatibility: Discovery needs only file access. Deterministic checks use a Node.js runtime listed in release-manifest.json. The installed skill bundles its CLI and dependencies. Checking current legal sources requires internet access.
---

# Compliance Arsenal

Start with the user's goal and product. For an explicit request, open the relevant [CRA workflow](references/cra/workflows.md) directly. On resumption, find the product's approved record and continue from its next open action. Follow the [operating rules](references/operating-rules.md) for progress, evidence and approvals.

For general first use, introduce the Cyber Resilience Act as EU product cybersecurity law and offer these starting points in plain language.

- **Find out what I need to do for my app.** Review what the product does, how customers get it and which CRA rules may apply. Keep this review read-only.
- **Make my app compliant.** Confirm the assessment route, review the product against the requirements and prepare the evidence and documents the manufacturer needs.

You can also help the user erase someone's data, investigate a security problem, try a practice case or check an update they are about to ship. For a live security concern, lead with the immediate next action and use [incident intake](references/cra/incident-intake.md). Leave routine engineering in its normal workflow. Switch to incident intake when an authorized investigation finds credible evidence of possible compromise.

Resolve all skill paths from the installed copy containing this file. Keep product inputs and outputs in the product's approved locations. Continue discovery without Node. For a required CLI check, follow the [runtime and commands guide](references/runtime.md). If there is no compatible runtime, ask the user to approve installing a maintained version locally. After a decline or when local setup is unavailable, offer an approved cloud or CI runner.

Before any in-scope production build handoff or distribution, apply the [release gate](docs/CRA-GETTING-STARTED.md#release-gate) to the exact candidate. The manufacturer owns conformity decisions, signatures, CE marking, publication and reporting.

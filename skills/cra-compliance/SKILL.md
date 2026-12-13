---
name: cra-compliance
description: Assess EU Cyber Resilience Act (CRA) applicability and conformity, prepare release evidence and documents, and review Article 14 reporting after credible signs of a product security incident. Use for explicit CRA work, resuming a CRA assessment, or product data erasure and restore checks.
license: MIT
compatibility: Discovery needs only file access. Deterministic checks use a Node.js runtime listed in release-manifest.json. The installed skill bundles its CLI and dependencies. Checking current legal sources requires internet access.
---

# CRA Compliance

Start with the user's goal and product. Use the [CRA routing index](references/cra/workflows.md) to open the focused procedure for an explicit goal or an existing record. Follow the [operating rules](references/operating-rules.md) for authorization, evidence and progress.

When resuming an assessment, [reload its progress document](references/shared/resume.md) before choosing the next action. Save confirmed changes and the first unfinished action in the approved handover before returning the work to the user, including when outside evidence is pending.

When the user asks where to start or gives no workflow goal, introduce the Cyber Resilience Act as EU product cybersecurity law and show the two main choices and four utilities below. Ask which they want to open. If they are unsure, suggest the read-only review. The mention of a fictional product supplies context. Open the practice case when they ask to rehearse reporting or try a sample case.

- **Find out what I need to do for my app.** Review what the product does, how customers get it and which CRA rules may apply. Keep this review read-only.
- **Make my app compliant.** Confirm the assessment route, check the requirements, make and verify authorized local fixes, and prepare the evidence and documents the manufacturer needs.

The four utilities are **Handle a request to delete someone’s data**, **Investigate a security problem**, **Try a practice case**, and **Check an update I’m about to ship**. Use setup, resumption, maintenance and other internal routes when the user asks for them or the chosen workflow needs them.

Keep routine engineering in its normal workflow. An outage, scanner alert or security-related wording alone keeps routine debugging in ordinary triage. When an authorized investigation finds credible evidence of unauthorized access, exposure, changes or another significant compromise, explain which finding changed the situation and open [incident intake](references/cra/incident-intake.md). Lead with the immediate action for a live concern. Ask the user directly for the first missing fact that could change it.

Resolve all skill paths from the installed copy containing this file. Keep product inputs and outputs in the product's approved locations. Continue discovery without Node. For a required CLI check, follow the [runtime and commands guide](references/runtime.md). If there is no compatible runtime, ask the user to approve installing a maintained version locally. After a decline or when local setup is unavailable, offer an approved cloud or CI runner.

Before any in-scope production build handoff or distribution, apply the [release gate](references/cra/release-gate.md) to the exact candidate. The manufacturer owns conformity decisions, signatures, CE marking, publication and reporting.

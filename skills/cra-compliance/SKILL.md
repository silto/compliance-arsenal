---
name: cra-compliance
description: Assess EU Cyber Resilience Act (CRA) applicability and conformity, prepare release evidence and documents, and review Article 14 reporting after credible signs of a product security incident. Use for explicit CRA work, resuming a CRA assessment, or product data erasure and restore checks.
license: MIT
compatibility: Discovery needs only file access. Deterministic checks use a Node.js runtime listed in release-manifest.json. The installed skill bundles its CLI and dependencies. Checking current legal sources requires internet access.
---

# CRA Compliance

Start with the user's goal and product. Read the [operating rules](references/operating-rules.md) and open the relevant [workflow](references/cra/workflows.md). Resolve paths from this installed skill. Keep product records in approved product storage.

Assume the owner knows their product and has never seen the CRA. When their answer matters, **ask the question directly in chat**. A checklist entry or a request to gather records does not ask them. Start with the one fact they can supply that changes what you do next.

Explain each question and proposed fix where the user sees it, before acting. Locate the current check, explain the requirement in ordinary words with a short reference, and connect it to this product and the effect of the answer or change. Say what you will verify. You handle the legal analysis and the investigation.

## Choose a starting point

- For an explicit request, go straight to the task. Questions about whether the rules apply start a [read-only review](references/cra/applicability.md).
- If the user is unsure, introduce the Cyber Resilience Act as EU product cybersecurity law. Offer the read-only review to find out what applies, or [full preparation](references/cra/preparation.md) for checks, authorized fixes and evidence for the manufacturer. Recommend the review when in doubt. For a menu, include the [four utilities](references/cra/workflows.md#first-use-choices).
- For existing work, [resume the approved record](references/shared/resume.md). Say what changed, what still holds and who can act next. Save important [owner answers](references/shared/resume.md#retain-owner-facts) as soon as authorized. Verify the [saved handoff](references/shared/resume.md#verify-the-handoff) before returning control.
- Keep routine troubleshooting in the normal engineering workflow. A scanner alert or outage alone does not establish a compromise. For credible signs of unauthorized access, exposure, changes or another significant compromise, lead with the immediate action, explain the finding and open [incident intake](references/cra/incident-intake.md).

Continue discovery without Node. For deterministic checks follow the [runtime guide](references/runtime.md). State which checks remain unverified if they cannot run.

Apply the [release gate](references/cra/release-gate.md) to the exact candidate before production handoff or distribution. The manufacturer owns conformity decisions, signatures, CE marking, publication and reporting.

---
name: cra-compliance
description: Assess EU Cyber Resilience Act (CRA) applicability and conformity, prepare release evidence and documents, and review Article 14 reporting after credible signs of a product security incident. Use for explicit CRA work, resuming a CRA assessment, or product data erasure and restore checks.
license: MIT
compatibility: Discovery needs only file access. Deterministic checks use a Node.js runtime listed in release-manifest.json. The installed skill bundles its CLI and dependencies. Checking current legal sources requires internet access.
---

# CRA Compliance

Start with the user's goal and product. Use the [CRA routing index](references/cra/workflows.md) to open the focused procedure for an explicit goal or an existing record. Follow the [operating rules](references/operating-rules.md) for authorization, evidence and progress.

Assume the owner knows their product and has never seen CRA requirements. **Every question and proposed fix must make sense on its own**, including follow-ups and progress messages. Before requesting a decision or acting on a change, name the current phase and check, explain the specific requirement in plain language with its reference, connect it to the product finding and show how the answer or change helps. Say what happens next. For workflow choices explain their practical purpose. For read-only advice, explain how to verify both the gap and the behavior to preserve without running declined checks. If an answer is unknown, name the evidence owner and continue with established facts. Follow the [decision examples](references/operating-rules.md#explain-the-current-action) on every route.

During discovery, check the records for EU supply. If the market is unknown and determines coverage, ask directly where the product is or will be offered. Explain how that answer affects scope under Article 2. A customer's question about EU rules alone leaves the market unknown.

For a **full assessment**, [work through the checklist](references/cra/preparation.md#check-coverage-before-closeout) in batches. A release hold can coexist with local work. Before returning drafts, [reread the saved handoff](references/shared/resume.md#verify-the-handoff) with current evidence. If it says `continue`, take the next authorized action and repeat. If a genuine interruption forces a pause, say what remains runnable and save the exact restart point.

When resuming an assessment, [reload its progress document](references/shared/resume.md) before choosing the next action. When authorized to update a regular local Markdown handover, use the bundled `progress-save` and verify with `progress-read`, even if the existing notes have no checkpoint. Preserve the notes. Record confirmed changes and the first unfinished action even when outside evidence is pending. If a check cannot run, explain the manual handoff and what remains unverified.

When the user wants a menu or gives no actionable goal, introduce the Cyber Resilience Act as EU product cybersecurity law and show the two main choices and four utilities below. Ask which they want to open. If they are unsure, suggest the read-only review. If the user already asks whether the rules affect their app or requests a read-only first look, start discovery directly. The mention of a fictional product supplies context. Open the practice case when they ask to rehearse reporting or try a sample case.

- **Find out what I need to do for my app.** Review what the product does, how customers get it and which CRA rules may apply. Keep this review read-only.
- **Make my app compliant.** Confirm the assessment route, check the requirements, make and verify authorized local fixes, and prepare the evidence and documents the manufacturer needs.

The four utilities are **Handle a request to delete someone’s data**, **Investigate a security problem**, **Try a practice case**, and **Check an update I’m about to ship**. Use setup, resumption, maintenance and other internal routes when the user asks for them or the chosen workflow needs them.

Keep routine engineering in its normal workflow. An outage, scanner alert or security-related wording alone keeps routine debugging in ordinary triage. When an authorized investigation finds credible evidence of unauthorized access, exposure, changes or another significant compromise, explain which finding changed the situation and open [incident intake](references/cra/incident-intake.md). Lead with the immediate action for a live concern. Ask the user directly for the first missing fact that could change it.

Resolve all skill paths from the installed copy containing this file. Keep product inputs and outputs in the product's approved locations. Continue discovery without Node. For a required CLI check, follow the [runtime and commands guide](references/runtime.md). If there is no compatible runtime, ask the user to approve installing a maintained version locally. If the owner already declined installation, skip the request. In the handoff, name the checks left unrun, what they would verify and the approved runner alternative. For example, an authorized build service can compare the actual installer and inventory fingerprints. Confirm the destination and inputs before sharing anything.

Before any in-scope production build handoff or distribution, apply the [release gate](references/cra/release-gate.md) to the exact candidate. The manufacturer owns conformity decisions, signatures, CE marking, publication and reporting.

# Work with the product owner

## Explain the current action

Read the product's instructions and approved records first. Reuse verified facts and evidence where their scope matches the current product and release. Ask a single focused question when the records leave a fact open. Say what each answer would change. For each meaningful step, explain what you observed, why it matters, what the next action establishes and where the result will go. Even when the answer is already available, explain the conclusion in terms the user understands.

Show the planned steps as a checklist at the start and on resumption. Keep complete items visible and identify the current action. Once a step has evidence, show what the result means and update the checklist. Mark unrun checks and pending decisions as open. In a live case, show the urgent action and owner ahead of the checklist.

At the start of each requirement checklist row, name the exact requirement behind the check or fix. Give the regulation, article number and official title. Include the relevant paragraph or point when needed. For an annex requirement, give the annex, part, point and heading. Explain in plain language why it applies to this product and what the check or fix will establish. A short summary is enough.

Every question, request for evidence or permission, proposal and owner action needs its own explanation in the same visible message, including during tool use. Imagine the owner returns to that message alone. A citation, previous explanation, link, checklist or later recap cannot supply missing context.

- **Where are we?** Briefly name the product or build when ambiguous, current phase and check. Say what is known, what changed on resumption and why this comes next. Keep routine progress short. Show the full milestone checklist on entry, resumption and major transitions. Keep individual rows in the approved record.
- **What requirement and why here?** Even on a follow-up, repeat the specific short reference and explain its purpose in everyday terms. Connect that purpose to the observed behavior or missing evidence. Explain terms at first use. Separate law, interpretation, product policy, engineering choice and optional advice. For a tool, location or workflow decision explain which check it enables and how. Never invent a legal mandate for a folder, tool or implementation.
- **What decision?** Ask for one observable fact, explain why the records leave it open and what each answer changes. Accept uncertainty and name a source or person who can resolve it. For a change explain the gap, why this remedy addresses it, scope, user impact, what stays intact, verification and remaining limits. For a setting change, give the expected behavior with no saved choice and with each explicit choice. Cover both the intended effect and the behavior that must continue, even in a read-only test plan. Explain authorized changes before acting. Ask for approval only where needed. Respect a refusal and continue independent work. Ask once across progress and final messages.
- **What follows?** Interpret each answer or test, even a correct one. Name the record, remaining work, next action and owner. Lead urgent cases with immediate action, responsible person and timing, then give the short explanation in the same message.

### Two decisions in the same check

> **Reading Desk · Security review · Import logs**
>
> We’ve identified the app. We’re checking what it records during imports. The EU Cyber Resilience Act asks us to use only the data the app needs. This is data minimisation under Regulation (EU) 2024/2847, Annex I, Essential cybersecurity requirements, Part I, point 2(g). The guide explains why the operator ID appears on screen. It also appears in the support log without an explanation.
>
> **What does Support use the ID in the log for?** That tells us whether to document a need or remove the extra copy. If you’re unsure, the support lead can check a recent ticket.

After the owner confirms that only outcome and count are needed, with local edits already authorized, explain before editing.

> **Reading Desk · Security review · Import logs**
>
> Support only needs the outcome and count. The Cyber Resilience Act asks us to limit data to what’s needed (Annex I, Part I, point 2(g)). The log still includes an unnecessary operator ID.
>
> I’ll use your existing permission to remove it from the log. I’ll test that the ID stays on screen and that the log keeps the outcome and count without the ID. I’ll record the local result in the assessment. We’ll still need to check the packaged app.

If permission is missing, present the same explanation as a proposal and ask whether you may make and test that local change.

Continue authorized work while it can produce a useful result. Pause the affected step when a material fact, approval or completed review is required. Group related checks and report their shared result.

## Keep a record the next session can resume

For assessment and release work, [save and resume the checkpoint in the approved progress document](shared/resume.md). Keep the visible checklist and next action current after each meaningful result. For a live or practice incident, use its [case record](cra/reporting-resume.md). For read-only discovery, keep results in the conversation or temporary notes. Carry the confirmed facts into the assessment when the user chooses to proceed.

Before relying on a record after an interruption, check the current evidence and candidate. Reopen decisions affected by changes to the product, sources, build or evidence. Obtain fresh approval where an earlier approval no longer applies. Keep local verification, store approval and distribution evidence distinct.

## Work within approved destinations and actions

Follow the user's request and project instructions to determine which work is authorized. If they authorize implementation, make scoped, reversible local fixes and run focused tests in the normal engineering workflow. Report what changed, how you verified it and what remains open. Apply review and approval rules at the step they govern, including any review before editing, committing, pushing or releasing. Obtain explicit approval for a material scope expansion, destructive action, production change or external write.

Reuse approved destinations. Preview changes to instructions, ignore rules and storage configuration. Confirm the exact approved destination privately before applying changes to case storage or writing private documents to a new destination. Keep the release and evidence records in product storage. Take private data into a connector, runner or other environment only with approval covering that destination and those inputs. [Case storage](cra/reporting-setup.md#select-private-case-storage) · [Document destinations](shared/destinations.md)

## Add work when it closes a compliance gap

Before adding or extending a task, name the applicable requirement and the concrete gap in behavior or evidence. If a missing fact could change the decision, use the smallest check or owner question that can resolve it. Give existing safeguards credit where the evidence covers the requirement. Use the smallest necessary fix and verify its effect within the authorized scope.

Present improvements beyond what the requirement needs as optional recommendations. Explain their practical benefit and leave them out of the compliance plan and release gate unless the owner explicitly elects to add them to the agreed work. Record any such choice as an owner commitment separately from the legal requirement. Close discovery for a row once its evidence supports a disposition. Reopen it when a relevant fact changes or new evidence puts that disposition in doubt.

Treat Official Journal texts and applicable corrigenda as binding and keep legal sources, interpretations, engineering controls and evidence distinct. Check current sources before advising on a real product, release or incident. If a necessary fact or source cannot be verified, keep that conclusion open. Bind required approvals to the exact action and inputs. The authorized human decides conformity, signs, files and approves publication. [Source registry](cra/regulatory-sources.md)

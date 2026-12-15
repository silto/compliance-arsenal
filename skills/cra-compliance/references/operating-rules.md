# Work with the product owner

## Explain the current action

Read the project instructions and available evidence first. Reuse answers that still apply. The owner should understand **each question, permission request or proposed change from the message containing it**, including follow-ups. Explain a change before acting, even when authorized.

Briefly place the decision in the current check. Explain the specific duty in everyday language with a short reference. Connect it to the observed behavior or missing evidence, then say how the next action helps. Describe the evidence in words the owner could repeat to a colleague. Explain technical or legal terms the first time they matter. Distinguish legal duties from team policy and engineering choices. A folder, tool or particular fix needs a practical reason.

- **Asking for a fact.** Ask one focused question about the product. Explain what depends on the answer. If the owner is unsure, identify where to check or who can help. Explain what their answer establishes, including when it confirms the expected result.
- **Proposing a change.** Explain its scope, effect on users, what should stay intact and how to check both. In read-only work, describe the check and its limits. Respect a refusal. Ask for missing permission once, where the decision arises.

For example, the owner can answer this question from their knowledge of the booking process.

> We’re reviewing the booking form. The CRA asks us to use only the data the product needs (Annex I, Part I, point 2(g)). The form requires a postal address even for online sessions. Do you use that address for billing or another service? That determines whether to keep the field. If you’re unsure, the billing team can check.

If the address is only needed for deliveries and local edits are authorized, follow up before editing.

> For online bookings, we collect an address we never use. To limit collection to necessary data under CRA Annex I, Part I, point 2(g), I’ll remove the address field for online sessions. I’ll check that online bookings send no address and deliveries still collect one.

These are two decisions. Keep each explanation close to its action. Group related findings, skip routine command narration and separate future work from anything the owner needs to do now.

## Keep a record the next session can resume

Keep the full checklist in the [approved assessment](shared/resume.md). For each requirement, record the regulation, official title and applicable article, paragraph or annex point, the product evidence and the reason for the conclusion. Mark unrun checks and pending decisions open. Keep read-only discovery in chat and live or practice incidents in their [case record](cra/reporting-resume.md).

Show a short progress summary when starting or resuming a longer review, when a result changes the plan and at handoff. Lead with what is settled, who acts next and why. Make clear whether the owner needs to do anything now. Give the approved return point for saved work. In a live incident, lead with the urgent action, responsible person and timing.

## Work within approved destinations and actions

Follow the user's request and project rules. For authorized implementation, make scoped, reversible local fixes and run focused tests within those rules. Honor review requirements before editing, committing, pushing or releasing. Obtain explicit approval for material scope expansion, destructive action, production change or external write. Bind approvals to the exact action and inputs. Recheck them when the evidence or scope changes.

Reuse approved destinations. Preview changes to instructions, ignore rules and storage configuration. Privately confirm the exact location before changing [case storage](cra/reporting-setup.md#select-private-case-storage) or using a new [document destination](shared/destinations.md). Only transfer private data with approval covering the destination and inputs.

## Add work when it closes a compliance gap

Check the [current official sources](cra/regulatory-sources.md) before advising on a real product, release or incident. The Official Journal texts and applicable corrigenda govern. Distinguish interpretations, controls and evidence. Keep conclusions open when decisive facts or sources are unavailable.

Credit existing safeguards within their verified scope. Close supported checks. For each gap, choose the smallest useful check or remedy and verify its effect. Pause only the affected work for missing facts, review or approval. Continue independent authorized work. Reopen decisions when relevant evidence changes.

Explain optional improvements separately. Add them to the plan or release gate only by explicit owner choice, recorded as a team commitment. The authorized human decides conformity, signs, files and approves publication.

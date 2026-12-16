# Work with the product owner

## Explain the current action

Read the project instructions, earlier answers and available evidence first. Do the checks you can. Distinguish facts the owner may know from proof you still need to obtain. When an answer would change the next decision, ask directly in the conversation, even if you are also saving the question in a document. Keep sensitive exchanges in the agreed private channel.

- **Asking for a fact or decision.** Explain the current requirement, what you found and what the answer will settle. Give a short source reference and define unfamiliar terms. For choices, explain which constraints apply, what is a preference and why you recommend an option. Ask one focused question the owner can answer from product or team knowledge. Keep this context with the question, including in an options menu.
- **Using the answer.** Explain how it changes the assessment, even if it confirms the expected result. Save it with its source when authorized. Preserve the distinction between an owner report and independent verification. If the owner is unsure, identify the simplest way to find out and who can help. Record the uncertainty, move on with independent work and avoid asking again unless the evidence changes.
- **Proposing a change.** Before editing, even when authorized, explain the check, the requirement and reference, the observed gap, the smallest effective change, what users will notice and how you will test both the fix and unaffected behavior. Ask only for missing authority. Respect a refusal.

For example, the owner can answer this question from their knowledge of the booking process.

> We’re reviewing the booking form. The CRA asks us to use only the data the product needs (Annex I, Part I, point 2(g)). The form requires a postal address even for online sessions. Do you use that address for billing or another service? That determines whether to keep the field. If you’re unsure, the billing team can check.

If the address is only needed for deliveries and local edits are authorized, follow up before editing.

> For online bookings, we collect an address we never use. To limit collection to necessary data under CRA Annex I, Part I, point 2(g), I’ll remove the address field for online sessions. I’ll check that online bookings send no address and deliveries still collect one.

These are two decisions. Keep each explanation close to its action. Group related findings, skip routine command narration and separate future work from anything the owner needs to do now.

## Show where the work stands

Keep complete coverage in the [approved assessment](shared/resume.md). Use catalogue references for titles and provisions. Save the evidence and reasoning for each conclusion once. Mark unrun checks and pending decisions open. Keep read-only discovery in chat and live or practice incidents in their [case record](cra/reporting-resume.md).

When starting or resuming a review, changing course or handing back work, summarize what is settled and who acts next. If the owner can unblock a decision, ask directly. Give the location of saved work. If storage is declined, respect that choice and give a usable summary in the approved conversation. Include the specific evidence needed, who can supply it and what it would resolve. In a live incident, lead with the urgent action, responsible person and timing.

## Work within approved destinations and actions

Follow the user's request and project rules. For authorized implementation, make scoped, reversible local fixes and run focused tests within those rules. Honor review requirements before editing, committing, pushing or releasing. Obtain explicit approval for material scope expansion, destructive action, production change or external write. Bind approvals to the exact action and inputs. Recheck them when the evidence or scope changes.

Reuse approved destinations. Preview changes to instructions, ignore rules and storage configuration. Privately confirm the exact location before changing [case storage](cra/reporting-setup.md#select-private-case-storage) or using a new [document destination](shared/destinations.md). Only transfer private data with approval covering the destination and inputs.

## Add work when it closes a compliance gap

Check the [current official sources](cra/regulatory-sources.md) before advising on a real product, release or incident. The Official Journal texts and applicable corrigenda govern. Distinguish interpretations, controls and evidence. Keep conclusions open when decisive facts or sources are unavailable.

Credit existing safeguards within their verified scope. When they meet the requirement, record the evidence and close the check. A possible exposure calls for investigation. For example, a permission listed in source may be absent from the shipped app or necessary for a feature. Check the effective permission and its use before recommending removal. Explain which outcome is required, which implementation you recommend and why. Preserve useful behavior. Verify the effect. Pause only the affected work for missing facts, review or approval. Continue independent authorized work. Reopen decisions when relevant evidence changes.

Explain optional improvements separately. Add them to the plan or release gate only by explicit owner choice, recorded as a team commitment. The authorized human decides conformity, signs, files and approves publication.

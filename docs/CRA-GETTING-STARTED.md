# Get started with the Cyber Resilience Act

If a customer reports unexpected access, changes they did not make, or exposed data, record what they observed and when, then tell the person responsible for product security. Follow the [incident guide](CRA-REPORTING.md#what-brings-you-here) now. If a supplier or scanner flagged a possible weakness, check which versions customers received and what evidence exists of actual misuse. [Handle a vulnerability report](CRA-VULNERABILITY-HANDLING.md#someone-reported-a-possible-weakness).

The EU Cyber Resilience Act (CRA) sets cybersecurity requirements for products that include software or hardware.

## Choose what you want to do

1. **Find out what I need to do for my app.** Start by describing what the app does and how people get it. [Prepare for CRA](#prepare-for-cra).
2. **Check an update I’m about to ship.** Verify the build, see what changed, and save the records you’ll need after release. [Review an update](#review-an-update).
3. **Set up a way to receive and handle security reports.** Choose who will read reports, work on fixes and tell users what to do. [Set up vulnerability handling](CRA-VULNERABILITY-HANDLING.md#set-up-your-security-contact).
4. **Investigate a security problem or try a practice case.** Find out what to check first and who can make any reporting decision. [Start with the reporting guide](CRA-REPORTING.md#what-brings-you-here).
5. **Handle a request to delete someone’s data.** Confirm who can make the request and what records are affected. [Follow the data erasure recipe](DATA-ERASURE.md).
6. **Choose where to keep our compliance drafts.** Preview the locations for the private evidence package and the wording you’ll review before publishing. [Choose a draft destination](CRA-DOCUMENTS.md#preview-and-confirm-the-destination).
7. **Review what we need to sign or publish.** Check the release evidence, prepare the declaration and find out whether the company can sign and apply the CE marking. [Prepare for sign-off](CRA-DOCUMENTS.md#prepare-the-declaration-and-ce-marking).
8. **Continue work I already started.** Find the saved result and pick up the next unfinished action. [Resume your work](#resume-your-work).

On first use with an agent, present these choices in plain language. For an open-ended request, ask which option sounds closest and suggest option 1 if the user is unsure. Show this short checklist while they choose. If they already gave a goal, point out the relevant option and begin it. When credible signs of a live incident are present, lead with the immediate action, then show that case’s checklist. When returning to an ongoing process, show its checklist and next action.

- [ ] **Current:** Choose what to work on.
- [ ] Find what’s already recorded.
- [ ] Show the plan and take the first useful step.

## Prepare for CRA

Keep the assessment in the product's approved private workspace. Start with one product and use facts you can verify. A store listing, build receipt or existing product note is often enough for a first step. Agree on the destination before saving a new record if the product has no approved location.

A small team can use the tools and safeguards it already maintains. Start with what the law requires for this product and what could realistically harm its users. Before proposing a change, explain which requirement or risk it addresses, what already works and the smallest practical action. Say clearly when an improvement is optional, and keep it out of the compliance checklist. A short record and focused check can establish a safeguard when they cover the actual risk. [Choose a proportionate response](CRA-RISK.md#choose-a-proportionate-response) · [CRA Article 13(2), (3) and (7)](https://eur-lex.europa.eu/eli/reg/2024/2847/oj/eng#art_13).

1. **Find out which rules apply.** Describe what the product does, who offers it and how customers get it. Include the online services the app needs to work. Use those facts to identify the rules, their dates and whether an outside assessor is needed. Explain what each open question could change before asking it. Save the product description and why each decision was made. This gives the owner a list of obligations to review and questions still open. [Find and record the applicable rules](CRA-CATALOGUE.md) · [Work out who checks the product](CRA-CATALOGUE.md#choose-how-to-check-conformity).
2. **Work through one thing that could harm users.** Pick something people depend on, such as saved appointments. Describe how it could be lost, exposed or changed. Record what protects it and how you checked. For example, a backup setting shows a copy is scheduled. Restoring a sample and opening it in the app shows that recovery worked in that test. Save what the check covered and assign the next action. [Work through one product security risk](CRA-RISK.md).
3. **Find out which software customers received.** Start with one store release or server deployment. Match its published version to a build record and its list of software components. Save the evidence for that match and note versions still in use or evidence you could not verify. These records help you answer whether a reported weakness affects the product customers actually use. [Collect release evidence](CRA-RELEASE-EVIDENCE.md#collect-evidence-for-one-build).
4. **Plan how users will get fixes.** Check where a customer or researcher can send a security report and who handles it. Record how long users are expected to rely on the product, which releases can receive updates and what happens if some users cannot update. The owner reviews the proposed support period and any public wording. [Set up vulnerability handling and support](CRA-VULNERABILITY-HANDLING.md#set-up-your-security-contact).

Save those decisions, checks and evidence references together. They are inputs for the product's technical documentation and for the information customers will receive. Record each gap and who can resolve it. When you have the first set of evidence, [assemble the review drafts](CRA-DOCUMENTS.md#assemble-the-first-review-package) in the approved destination. Follow the [sign-off checklist](CRA-DOCUMENTS.md#prepare-the-declaration-and-ce-marking) to reach the manufacturer's decision on signing and publication.

After the final document set is approved, keep the evidence it relies on and [close out the working files](CRA-DOCUMENTS.md#close-out-the-working-files).

## Review an update

Identify the exact build or deployment candidate and record what changed, including any change to how the product is used, where it connects or how users' data is protected. Reopen the decisions and checks affected by the change. Use the applicability record if the update could change which rules apply or when. Preserve the build evidence before release and add the store or deployment confirmation when it is available. If this release fixes a weakness, check which older builds are affected and whether their users can install the fix. [Keep a build record](CRA-RELEASE-EVIDENCE.md#keep-a-build-record-for-the-next-release) · [Check older versions](CRA-RELEASE-EVIDENCE.md#decide-which-older-builds-need-attention).

If you want the build to collect this evidence every time, tell the agent how you make a release and ask it to adapt the [build collection steps](CRA-RELEASE-EVIDENCE.md#make-your-build-collect-this-evidence) to your project.

## Resume your work

Open the existing assessment, risk record, release record or private case. Look for its location in the product’s README, repository instructions or release checklist. If you still need it, ask where the team keeps that record. Check which facts and decisions are already recorded and which next action is open. For an active case, check any recorded deadlines and who owns the next action first. For routine work, check whether a release or product change has made earlier evidence stale.

Before pausing, save the current checklist in the approved record along with the product or case reference, last verified result, next action, person responsible, and any due date or event that should prompt a recheck. Include a filename or private link for any record needed to continue. Keep private details and draft notices in their approved location. When returning with an agent, you can say “Continue the compliance work from this product record. Tell me the next action and ask me for the one missing fact you need.”

## Show progress as you go

At the start of the chosen process, show its planned steps as a checklist. Use the relevant guide and any approved records to choose those steps. Mark work complete when the record or evidence supports it. Keep pending checks and owner decisions unchecked and label the current action. After every step, tell the user what the result means, show the full updated checklist with completed steps still visible, and explain what happens next. If you can carry out multiple permitted steps in one turn, show each update as progress while you continue. If a step changes, explain what changed and why. Use the same checklist when the user returns.

For example, after checking the saved files for an update, an agent could show:

- [x] Identify the app version and build under review.
- [x] Check that the saved build and inventory files match their records.
- [ ] **Current:** Find the source revision used to build the app.
- [ ] Add the store release confirmation when the update reaches users.
- [ ] Keep the final evidence and remove approved working files.

## Work with an agent

[Show the menu](#choose-what-you-want-to-do) for first use and open the guide for the user's goal. Read the product's approved records before asking a question. Give one action in plain language, why it matters and where to save the result. [Update the progress checklist](#show-progress-as-you-go) after each step. When routine debugging reveals credible signs of compromise, preserve the observations and timestamps and follow the incident guide promptly.

If you are enabling this in a product repository, open the toolkit in the agent's environment and [preview the project setup](CRA-REPORTING.md#initialize-a-product-repository). Choose and confirm where private incident cases belong. If the project already has the incident setup, reuse its storage choice and preview the additions to the repository instructions from the reviewed toolkit checkout.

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

Show this checklist at the start of the assessment and update it after each step. Plan one coordinated production release if changes are needed. A coordinated release may have different deployment times for the API, website and app stores.

- [ ] **Set the scope.** Record what the product does, who offers it, how people get it and which online services it needs. Identify the rules, dates and assessment route. Record the version currently in use and the release or unchanged version this work should cover. [Find and record the applicable rules](CRA-CATALOGUE.md) · [Assessment route](CRA-CATALOGUE.md#choose-how-to-check-conformity).
- [ ] **Work through the requirements.** Use the [requirement checklist](#work-through-the-requirements) below. Gather evidence, ask focused questions and fix actual gaps. Retest the affected checks and record the results. This loop uses source, test fixtures and preview builds. [Assess risks](CRA-RISK.md) · [Set up vulnerability handling and support](CRA-VULNERABILITY-HANDLING.md#set-up-your-security-contact).
- [ ] **Close the assessment for this rollout.** Apply the [release gate](#release-gate) before asking anyone to sign production builds or start distribution.
- [ ] **Review the release candidate.** Verify the exact artifacts and settings for the intended release. Recheck which third-party data flows are enabled. When the CRA conformity requirements apply to the release, complete the technical documentation and conformity assessment, have the manufacturer sign and affix the CE marking, and prepare the information that accompanies the product before it is placed on the market. [Build records](CRA-RELEASE-EVIDENCE.md#keep-a-build-record-for-the-next-release) · [Sign-off checklist](CRA-DOCUMENTS.md#prepare-the-declaration-and-ce-marking) · [CRA Articles 13, 30 and 31](https://eur-lex.europa.eu/eli/reg/2024/2847/oj/eng#art_13).
- [ ] **Release the reviewed candidate.** Deploy and submit the affected components in the agreed rollout. Verify the version and availability of each component when it reaches users. If the evidence supports an existing release and the assessment calls for no product changes, record that version here and continue. [Distribution evidence](CRA-RELEASE-EVIDENCE.md#find-the-evidence-in-your-release-workflow).
- [ ] **Finalize the release record.** Add the store and deployment receipts and production verification to the technical file. Link the customer information, applicable signed declaration and supporting evidence to the exact versions shipped. Keep the approved versions and carry maintenance actions forward. [Document guide](CRA-DOCUMENTS.md#assemble-the-first-review-package).
- [ ] **Close out the working files.** Confirm the maintained document set and retained evidence, then remove the working files the owner approved for cleanup. [Cleanup checklist](CRA-DOCUMENTS.md#close-out-the-working-files).

Keep mandatory reporting and time-sensitive security fixes on their applicable clocks throughout the assessment. [Handle a vulnerability report](CRA-VULNERABILITY-HANDLING.md#someone-reported-a-possible-weakness) · [Incident guide](CRA-REPORTING.md#what-brings-you-here).

### Work through the requirements

Keep one checklist for the assessment in the product workspace. Start with the duties in the [manufacturer catalogue](CRA-CATALOGUE.md#record-a-product-decision) and include the document and conformity requirements for the product's route. Decide applicability for each requirement and work through the rows one at a time in catalogue order. Share evidence between rows when the same result supports multiple requirements. If an issue is urgent, act on it and record why you moved it up.

| Requirement | Applies when | Check status | Evidence or next action |
| --- | --- | --- | --- |
| Example: `annex-i-part-i-2-h`, keep essential functions available | Preparing early for this product | Evidence recorded | Isolated recovery test reopened synthetic appointments on the reviewed source. Record its result and scope. |
| Example: `annex-i-part-i-2-g`, collect only necessary data | Preparing early for this product | Needs an answer | Ask what the enabled analytics identifier is used for. The answer determines whether to document a necessary use or remove the field and retest. |

Use **To check**, **Needs an answer**, **Fix and retest**, **Evidence recorded**, or **Does not apply**. Keep the assessment timing in its own column. Mark a row complete when its evidence is recorded or there is a documented reason it does not apply. Tie evidence to a version, setting or test. For a question, explain how the answer would change the decision. For a fix, explain the gap, group related changes for the same candidate and save the retest result before closing the row.

After each row, show the current stage, what was checked and how many rows have decisions. Say what the next step aims to establish. Keep the detailed checklist available for review and resumption. A preview or failed check stays in this loop. Recheck only the evidence affected by a later change to the candidate.

Assume the user's context is what they have read in the conversation. Open work files, test output and detailed notes as needed, then summarize in chat the facts the user needs. Introduce the requirement and why the finding matters before asking the user to interpret it. A link can support the explanation. State the actual decision, why it is due and what the answer would change. If the check calls for no decision from the user now, say so plainly.

Describe upcoming steps as compliance outcomes, such as checking that people can still access their work during a disruption. Keep detailed findings, settings and test results in the assessment record. Bring a technical point into the conversation when it explains the current check, affects a decision the user needs to make now, or requires urgent action. Refer to a prior conversation only if the user actually saw the relevant information there.

For each change you raise, explain the product behavior and its impact in plain language. State what the rule requires, when it applies to this product, the evidence you have, and whether the change is required, a proposed way to meet a requirement, or optional hardening. Explain how it could affect current users and what you would verify. For a product behavior or configuration change outside the agreed scope, present the proposal and get the owner's decision before applying it to the candidate. Keep investigating facts and using isolated tests where authorized.

### Release gate

Open the saved assessment before suggesting a production build handoff, signing a build for customer distribution, submitting it to a store, moving a production branch or deploying. Use the agreed rollout scope from that record, including early conformity work the owner wants completed in one release. Record the legal due date and the agreed completion point separately. A later legal deadline does not move an agreed check out of the release. Change the agreed early-work scope only with an explicit owner decision and record any consequences for a later release. Applicable legal duties and urgent security actions keep their own deadlines.

Before a production build handoff, record the candidate source revision, the in-scope assessment checklist, and the gate result in the private project record. Every in-scope row needs verified evidence, an approved fix with a passing check on that candidate, or a supported decision that the requirement does not apply. When a row is unanswered, has partial evidence that could require a product change, or still needs a fix or retest, record **Release on hold**. Show the user which check is open, why it affects the release, and the next evidence or decision needed. Continue with local or preview work while the gate is on hold.

When all rows are resolved, record **Ready to build for release**. Freeze the reviewed revision and verify the actual packages and settings. If those checks reveal a new gap or the candidate changes, update the gate to **Release on hold** and reopen the affected rows. Obtain production approval after the exact artifacts pass and the applicable pre-distribution documents and signatures are ready. Collect the provider and store confirmations after distribution.

An earlier handoff, successful build, store approval, or valid file checksum does not resolve an open assessment row. Apply the gate again when resuming from another agent, an old release checklist or a direct request to deploy.

## Review an update

Identify the exact build or deployment candidate and record what changed, including any change to how the product is used, where it connects or how users' data is protected. Reopen the decisions and checks affected by the change and use the [release gate](#release-gate) before production handoff. Preserve the build evidence before release and add the store or deployment confirmation when it is available. If this release fixes a weakness, check which older builds are affected and whether their users can install the fix. [Keep a build record](CRA-RELEASE-EVIDENCE.md#keep-a-build-record-for-the-next-release) · [Check older versions](CRA-RELEASE-EVIDENCE.md#decide-which-older-builds-need-attention).

If you want the build to collect this evidence every time, tell the agent how you make a release and ask it to adapt the [build collection steps](CRA-RELEASE-EVIDENCE.md#make-your-build-collect-this-evidence) to your project.

## Resume your work

Open the existing assessment, risk record, release record or private case. Look for its location in the product’s README, repository instructions or release checklist. If you still need it, ask where the team keeps that record. Check which facts and decisions are already recorded and which next action is open. For an active case, check any recorded deadlines and who owns the next action first. For routine work, check whether a release or product change has made earlier evidence stale.

Before pausing, save the current checklist in the approved record along with the product or case reference, last verified result, next action, person responsible, and any due date or event that should prompt a recheck. Include a filename or private link for any record needed to continue. Keep private details and draft notices in their approved location. When returning with an agent, you can say “Continue the compliance work from this product record. Tell me the next action and ask me for the one missing fact you need.”

## Show progress as you go

At the start of the chosen process, show its planned steps as a checklist. Use the relevant guide and any approved records to choose those steps. Mark work complete when the record or evidence supports it. Keep pending checks and owner decisions unchecked and label the current action. After every step, tell the user what the result means, show the full updated checklist with completed steps still visible, and explain what happens next. If you can carry out multiple permitted steps in one turn, show each update as progress while you continue. If a step changes, explain what changed and why. Use the same checklist when the user returns.

For example, an agent in the assessment loop could show: “We’re checking requirements and fixing gaps. Three rows have evidence. We’re on the fourth row, about data minimisation. I need to know why the analytics service receives email addresses, because that determines whether the field needs to be removed before release.”

- [x] Set the scope and identify the current versions.
- [ ] **Current:** Work through the requirements.
- [ ] Verify and review the release candidate.
- [ ] Release the reviewed candidate.
- [ ] Attach the release receipts to the finished dossier.
- [ ] Keep the final evidence and remove approved working files.

## Work with an agent

[Show the menu](#choose-what-you-want-to-do) for first use and open the guide for the user's goal. Read the product's approved records before asking a question. Give one action in plain language, why it matters and where to save the result. [Update the progress checklist](#show-progress-as-you-go) after each step. When routine debugging reveals credible signs of compromise, preserve the observations and timestamps and follow the incident guide promptly.

Before asking for a fact or proposing a change, state what you found, the applicable requirement and its source, and what each answer would change. Say whether you need evidence of an existing safeguard, the rationale for a use, or a decision about a concrete gap that needs a change. State when the rule applies, including when a requirement comes from another law. Explain the required result before suggesting an implementation. Offer implementation options only after making clear what the law requires and why the existing evidence leaves a gap.

For example, “The app sends account IDs and email addresses to its analytics provider. Data minimisation requires a reason to use each field. What do you do in the analytics tool that needs the email address specifically? Your answer tells us whether to document a real need for the email or remove it from analytics. We check the notice and any consent requirement either way.”

If you are enabling this in a product repository, open the toolkit in the agent's environment and [preview the project setup](CRA-REPORTING.md#initialize-a-product-repository). Choose and confirm where private incident cases belong. If the project already has the incident setup, reuse its storage choice and preview the additions to the repository instructions from the reviewed toolkit checkout.

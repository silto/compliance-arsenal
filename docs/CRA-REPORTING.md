# Start with CRA security reporting

Use this guide to prepare for a report or make sense of a potential security incident. Open `references/cra/incident-intake.md` from the directory containing the Compliance Arsenal `SKILL.md`. The offline tool checks your product and case records, calculates dates from the events you confirm, and renders a draft for the person who reports on your company’s behalf.

## What brings you here?

- **A security problem may be happening now.** Open a private case, record when you first heard about it, alert the person who can act, and establish what the evidence says. Go directly to the event questions. Fill company details alongside the urgent work.
- **Someone flagged a possible weakness in the app or one of its dependencies.** Check whether the weakness applies to anything users received and how to get a fix to them. Use the event questions promptly if you find evidence of exploitation or a severe incident. [Handle a vulnerability report](CRA-VULNERABILITY-HANDLING.md).
- **I want to prepare.** Answer the readiness questions and check which documents are worth gathering.
- **I want to practise.** Use a fictional case and save simulated records. Display this mode on every resulting document.

## Get ready

Ask one short question at a time. Show why it matters and what to do when the answer is unknown. Reuse an answer already recorded with its source and review date.

| What the user sees | What the answer supports |
| --- | --- |
| What does your product do? How do customers in the EU get it? Which online services does it need in order to work? | Product scope. Ask for a public listing or distribution record only if the answer needs confirmation. Keep unclear cases visible and refer them for human review. |
| What company makes the product and sells or supplies it under its name? | Who owes the duty. Explain that the law calls this the manufacturer, including where a company contracts someone else to develop the software. Ask for relevant terms or a brand agreement if identity is genuinely unclear. |
| In which EU country does your company mainly decide how to secure this product? | Which national team to select. Explain that the law calls this the main establishment for reporting. If the registered address is all the user has, check where decisions are made. Provide a guided branch for companies that are unsure or make decisions outside the EU. Verify the official list before naming a team. |
| Who receives a report from a customer or supplier? Who can decide and file for your company today? If that person is unavailable, who could relay an urgent message? Is anyone else authorized to file? | Intake, decision authority and coverage. Record a relay contact and a backup filer as separate roles. “No one yet” is a valid answer and shows a coverage gap. Capture only a company-approved private reference to contact details. |
| Can the person who files sign in to EU Login with a second sign-in check? Where will the company keep the case and receipts? | Access readiness and safe handoff. Explain that the sign-in belongs to an individual and can use their personal email or named work address. The company association happens separately in the reporting portal. Offer current official instructions. Record a yes/no/status and date. |

## What a first-time user needs at each decision

Give these explanations during the relevant step, including when a user supplies the correct answer or a product profile already holds it. In a real incident, lead with the next action and explain why it applies. Use questions and worked examples to teach in practice mode.

| Step | Guidance to provide |
| --- | --- |
| First customer report | Open a private case, record when the report arrived, alert the person who can act and check which product, release or function is affected. A report that users are seeing problems is a reason to investigate promptly. |
| Decide whether it qualifies | Explain both report types in plain English. For example, confirmed unauthorized changes to important records can support severe-incident reporting while the cause is unknown. Reliable evidence of malicious use of a weakness in the released product supports actively exploited vulnerability reporting. For a scanner alert, show how to check the released build, applicability and evidence, then assign a recheck if needed. |
| Find the start time | Explain when the company had enough evidence to recognize a qualifying event. Walk through alert arrival, first review, awareness and sign-off as distinct facts. |
| Work out the due dates | Explain that both the 24-hour warning and 72-hour follow-up run from awareness. For the final report, use one calendar month from actual follow-up submission for a severe incident, or 14 days from availability of a corrective or mitigating measure for active exploitation. Give the relevant example or calculation wherever the user is in the process. |
| Find the report and fill it in | Show the official portal, which role and coordinator to select and which case to reopen for later stages. Explain how to state confirmed facts, reported counts, unknowns and evidence without overstating impact. Show how to recognize a submitted report. |
| Inform affected users | Explain the separate user communication duty. Give users a specific action that addresses confirmed risks, explain uncertainties and record what was communicated and when. |
| Handle interruptions | Distinguish relaying a message from being authorized to submit. Show what to do if the lead is unavailable or the portal is down, and how to resume the portal filing and keep the case record. |

## Assess one event

Ask what happened and when the team first heard about it. Ask which product or version was affected and what supports that. Then ask two independent questions in terms a developer can answer.

1. Is there reliable evidence someone used a security weakness in this product without permission?
2. Did an incident affect, or could it affect, the product’s ability to keep important or sensitive data and functions available, genuine, correct or private? Did it lead, or could it lead, to malicious code entering or running in the product or a user’s system? Link to Article 14(5) and give a plain-language example of each condition.

Offer three answers for each question. **Yes, with evidence**, **no, based on current evidence**, and **unclear, needs investigation**. When unclear, prompt for one missing fact, an owner, and an immediate reassessment time. An agent may help interpret evidence and propose a classification for review. The workflow records the person making the decision.

For each applicable trigger, ask when the manufacturer had enough evidence to become aware. Show the difference between the initial alert, the point of awareness and the later approval time. Explain every date using its starting event. Keep the 24-hour and 72-hour limits linked to awareness and the final-stage rules linked to their own events. A calendar-based internal target must be labeled as a planning target. If a necessary starting event is still unknown, show what is missing and assign its tracking.

For a message someone reads later, ask when it arrived, when it was first seen, what information it contained, and whether the company already knew enough from another source. A detailed message can establish awareness immediately when seen. A vague one may need a prompt initial check. Show that a one-person team can record the gap between arrival and review and set a realistic alert path. [Commission guidance §9.1, paragraphs 213–215](https://publications.europa.eu/resource/cellar/dcbc848b-e227-11f1-aefc-01aa75ed71a1.0006.01/DOC_1#page=54)

## Tell the user exactly where to file

On the first action screen for a reportable event, show the official portal link, the country and national team to select, and why that team is the recipient. Explain that one filing through the [Single Reporting Platform](https://portal.cra-srp.enisa.europa.eu) normally reaches both the national team and ENISA, the EU cybersecurity agency. A national contact route is an urgent fallback during an outage. Record it and file through the portal when it returns. [ENISA FAQ, questions 8 and 25](https://www.enisa.europa.eu/topics/product-security/vulnerability-services/eu-incident-response-and-cyber-crisis-management/single-reporting-platform-srp/frequently-asked-questions)

**Agent instructions.** Read the product’s recorded reporting country, basis and review date. Verify the coordinator against the current official list. If the route is unknown, show the official portal and ask the minimum question that resolves the choice. Keep the routing question separate from urgent triage. In the case output, state the official link, country, coordinator, who submits, and where the company holds the receipt. Explain any unresolved field in plain language. The authorized human performs the filing. [Official list of coordinating national teams](https://www.enisa.europa.eu/topics/product-security/vulnerability-services/eu-incident-response-and-cyber-crisis-management/single-reporting-platform-srp/list-of-csirts-designated-as-coordinators)

From the directory containing the Compliance Arsenal `SKILL.md`, use `references/cra/enisa-reporting-portal.md` for individual screens and `references/cra/incident-intake.md` when users report a security problem. The coordinating team may ask for an intermediate status update. Keep that request and response in your private case. If relevant follow-up or final information has already been supplied, record the earlier submission and have the authorized person verify how to proceed. [CRA Article 14(2), (4) and (6)](https://eur-lex.europa.eu/eli/reg/2024/2847/2024-11-20/eng)

## Give the user a useful result

Show what to do first and who is responsible. Provide draft notes for each relevant reporting stage and affected-user communication. Show evidence references, uncertain facts, readiness gaps, and approvals still needed. Record draft preparation, authority submission receipt and user notification separately. A verified rehearsal shows what a participant demonstrated. Hypothetical answers and portal access have their own statuses.

The Markdown draft is your private case snapshot. Review its evidence, wording and dates. Use the skill’s `references/cra/enisa-reporting-portal.md` walkthrough to enter the reviewed facts in the corresponding form fields. Keep the case draft and supporting records in your private case location.

Ask the agent to stay with the case. It should carry out permitted read-only investigation, explain the most urgent next step, and guide the authorized person one screen at a time when filing is due. After each submission, give the agent the stage, actual submission time and a private reference to its confirmation. It can update the case, regenerate the draft, and show the next investigation, user communication or reporting action.

Use the [shared progress checklist](CRA-GETTING-STARTED.md#show-progress-as-you-go) to show what is done and what comes next at case intake and after each step. Keep reporting steps conditional while the evidence is being assessed. Track a reviewed draft and an actual submission as separate steps.

Inform affected users promptly and consider all users where appropriate. Use language and channels they can access during the incident and offer actions tied to observed risks. Record what you communicated and when. [CRA Article 14(8)](https://eur-lex.europa.eu/eli/reg/2024/2847/2024-11-20/eng)

## Run a local example

Run the example from the installed skill directory with a compatible Node runtime. These examples use a POSIX shell.

```sh
node src/cli.mjs check \
  --profile examples/cra-reporting/product.json \
  --case examples/cra-reporting/severe-incident.json
node src/cli.mjs report \
  --profile examples/cra-reporting/product.json \
  --case examples/cra-reporting/severe-incident.json
```

The example directory also has an [actively exploited vulnerability](../examples/cra-reporting/actively-exploited-vulnerability.json) and a [scanner alert](../examples/cra-reporting/scanner-alert.json). Use the same command with different inputs. The installed skill runs these commands offline. `check` writes JSON and `report` writes Markdown. They share the same assessment. Both exit with an error for invalid input. A successful command can report missing evidence or pending decisions.

## Initialize a product repository

Install Compliance Arsenal in the product repository. Start with a preview from the repository root.

```sh
SKILL_DIR="/absolute/path/to/product/.agents/skills/compliance-arsenal"
PRODUCT_REPO="/absolute/path/to/product"
node "$SKILL_DIR/src/cli.mjs" init --repo "$PRODUCT_REPO"
```

Review the listed changes, reused files and any conflicts. A fresh preview asks where incident notes, drafts and submission confirmations belong. Choose private case storage, preview with the selected options and add `--apply` to the same command when the plan matches the intended setup.

The initializer adds a marked route to the installed skill in the root `AGENTS.md`, or in an existing non-empty `AGENTS.override.md` where Codex reads that file first. It creates a short project guide in `docs/CRA-REPORTING.md` and adds scoped ignore rules for local private paths.

If the initializer already set up the incident route, preview again to review the saved storage choice and proposed changes. If the project has its own reporting guide, keep that guide and review its skill references in the project instructions.

The starter profile is `compliance/cra/reporting-profile.template.json`. Copy it to `compliance/cra/reporting-profile.json` and replace the null required fields with verified facts. Treat the empty release list as a prompt to add identifiers you can verify. Leave unknown facts in preparation notes until confirmed. The reporting commands accept a completed profile, and the initializer reuses an existing schema-valid profile. Use roles in the shared project configuration and keep private contact details where your company manages access.

### Select private case storage

Before applying fresh setup, the project owner chooses where to keep incident notes, drafts and submission confirmations. An agent should ask this question when the project has no selected storage. Offer the toolkit’s private local case folder or an approved destination in an existing case system. In the private setup review, confirm the exact local path or external location with the owner. An explicit instruction to apply setup to that destination counts as confirmation. For CLI use, preview the selected options and confirm by passing `--apply`. The external reference stays out of the CLI receipt.

For private local storage, preview with:

```sh
node "$SKILL_DIR/src/cli.mjs" init --repo "$PRODUCT_REPO" --case-storage local
```

Local setup prepares the ignored `compliance/cra/cases/` directory with owner-only permissions where supported. Git ignore helps avoid accidental additions. Use an access-controlled machine and approved backups.

Check whether the person who files can still reach the case while away from their usual device. If the records live only on that device, record the limitation and agree where to keep a private timeline if it becomes unavailable. In a live case, save the facts and original timestamps that are available and continue the deadline-based review. Reconcile the records when access returns. A relay contact can pass along the facts and urgency. A backup filer needs separate company authorization and their own portal access.

For an external case system, supply the destination and an optional connector name. These are example values for a fictional private Notion location.

```sh
node "$SKILL_DIR/src/cli.mjs" init --repo "$PRODUCT_REPO" \
  --case-storage external \
  --case-destination 'Example Company / Private security / CRA cases' \
  --case-connector 'Notion MCP'
```

After review, add `--apply` to your chosen command. The shareable `compliance/cra/case-storage.json` records only the `local` or `external` mode. External setup records the approved reference and optional connector hint in the ignored, owner-only `compliance/cra/case-destination.json` and leaves a new checkout without a repository case folder. Supply a destination identifier or reference that omits credentials. Keep the private reference out of setup summaries and shared logs. Initialization performs local configuration. It makes no MCP calls.

### Change a case destination

To direct new cases to a different page, folder or project within external storage, preview `init` with the new `--case-destination` and an updated `--case-connector` if needed. Confirm the new destination in the private setup review and apply the same options. The initializer updates only the private configuration. Resume existing cases through their approved references. Move or copy existing records only if the owner separately approves the migration and its access controls.

The local mode provisions a standard directory. The reporting CLI accepts a case file path in any approved location and writes the draft to standard output, so the caller can save a draft at another approved path. To change the project's default away from its provisioned local folder or to switch storage modes, review the project guide, existing records and access with the owner.

### Review a setup conflict

Read the reported file and reconcile the conflict manually before previewing again. Keep unrelated instructions and ignore rules. For a profile that fails validation, use the [profile schema](../schemas/article-14-profile.json) and the project’s verified facts to repair it. If Git already tracks case files or their access is unexpected, preserve them in approved private storage and have the repository owner review their protection.

### Set up another machine

Install the same approved skill release in the product repository on the new machine. For external storage, resupply the approved destination and optional connector using the same storage mode, since the private destination file stays local. Use approved private storage to transfer real records. Open the installed skill and run a fictional case on the new machine.

## Use your own case

Use the project’s completed profile and copy a [fictional case](../examples/cra-reporting/severe-incident.json) as a starting point in approved company storage. When a storage mode is set, follow it. For external storage, apply the [case-system handoff](#use-an-external-case-system).

- Use verified product, manufacturer, coordinator, responsible role and release identifiers from the project profile. Resolve uncertainties as part of triage.
- Set the case’s mode to `real` for an actual incident. Record what is confirmed, reported by others or an interpretation. Link evidence to released versions and record release and classification decisions as they become known. Use an approved private case ID or link in `sourceReference` if evidence is in Jira, Notion or another system. The tool does not open these references. Local evidence files use paths relative to the case file and may have a SHA-256 digest.
- When a release or brand differs from the starting profile, save a private copy for the affected product and add the verified release identifiers. Use that product ID in the case. Its affected releases and any release named by the evidence must refer to IDs in that profile. If the affected build is uncertain, record the uncertainty and check what users actually received. A shared cause can link separate product records to the same private timeline.
- Record UTC timestamps and a separate assessment for each reporting trigger. Add submission timestamps and confirmation references only after the actual submissions. Keep drafts and generated results private because they contain your case summaries.
- Compare the report’s assessment with the evidence. Ask the agent to flag claims or suggested user actions that go beyond the facts. The CLI validates the structure and compares recorded dates. The authorized person decides whether the facts support a report, reviews disclosure and files through the portal.
- Use the exact early warning and follow-up limits shown in the tool. Treat final-report dates as planning dates and confirm any legal calendar cutoff in a real case. The portal’s reminder can use a different starting event. [ENISA FAQ, question 26](https://www.enisa.europa.eu/topics/product-security/vulnerability-services/eu-incident-response-and-cyber-crisis-management/single-reporting-platform-srp/frequently-asked-questions)

The project’s agent instructions route ordinary bug diagnosis into the shared incident workflow when credible signs of compromise emerge. Agents with the skill already installed can use it directly with the same project profile. [Codex project instructions](https://learn.chatgpt.com/docs/agent-configuration/agents-md) · [Codex skill discovery](https://learn.chatgpt.com/docs/build-skills#where-codex-loads-local-skills)

### Use an external case system

At incident time, read the project's selected storage mode and local destination reference privately. Prefer an authorized connector scoped to the intended destination. Confirm the exact target, access and intended audience before taking an action there. Use explicit authorization for external writes and verify the resulting location and access. A connector name helps locate an available connection. Use only permissions available for the approved task.

If the destination or approved access is unavailable, state what is missing and offer a manual handoff of the reviewed draft through a channel the authorized person approves. Keep the external system as the intended home for the incident. Real case records stay out of the product repository when external storage is selected.

The CLI can check an approved temporary JSON snapshot in an access-controlled location outside the repository. Include only the facts needed for reporting and opaque private IDs in `sourceReference`. Keep raw evidence in the approved system. Review the rendered draft before handing it to the authorized person, and clean up temporary files created for the check after the handoff. The local CLI reads the snapshot and leaves remote records untouched.

[CRA Articles 3 and 14](https://eur-lex.europa.eu/eli/reg/2024/2847/2024-11-20/eng) · [European Commission reporting overview](https://digital-strategy.ec.europa.eu/en/policies/cra-reporting) · [ENISA reporting instructions](https://www.enisa.europa.eu/topics/product-security/vulnerability-services/eu-incident-response-and-cyber-crisis-management/single-reporting-platform-srp)

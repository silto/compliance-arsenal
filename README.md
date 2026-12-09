# Compliance Arsenal

EU regulations are making it harder and harder for small companies to launch and grow while staying compliant. First came the GDPR. Now we have the Cyber Resilience Act, the AI Act, and more. Big companies can afford compliance consultants. If you’re reading this, you probably can’t. Compliance Arsenal gives you a way to get compliant for free.

Compliance Arsenal is an Agent Skill for software teams working through EU regulations. Start with your app and its next release. Your agent helps you work out what applies, check the safeguards you already have, and prepare evidence and documents your team can maintain. The current focus is the EU Cyber Resilience Act (CRA).

## Install

### 1. Get the skill

```sh
npx skills@latest add silto/compliance_arsenal@v1.0.0
```

Run this in your product repository. Choose **Project** and follow the prompts for your agent.

### 2. Try the skill

Open your agent in the same repository and try this prompt.

> Use the compliance-arsenal skill. Does the CRA apply to our product?

V1 was tested on Codex. The installer uses Node 22.20 or newer. If you already have a verified release archive, extract it and copy the skill directly to start the review without Node. [Install, copy, or switch versions](docs/SKILL-RELEASE.md#install-the-reviewed-release-in-codex).

## Why it exists

The hard part of compliance is connecting a requirement to something your team can check in the product. Evidence is often split between source code, build logs, product decisions, and release records. The Arsenal helps you find what you already have, see what is missing, and keep those decisions with the project so the next person or a fresh agent session can pick up the work.

## What you can do

1. **Find out what applies.** Start with a read-only review of the product, how customers get it, and which CRA obligations may matter. Get a clear next decision and an outline of the work.
2. **Work through the requirements.** Check one requirement at a time, reuse verified safeguards and evidence, and identify the smallest changes needed. Keep progress in a readable project document.
3. **Prepare the release and its records.** Verify the build and its dependency inventory, draft the technical file and user information, and prepare a printable declaration for review. The manufacturer makes the conformity decision and owns signing, publication, and reporting.
4. **Keep the records current.** Resume from the saved checklist, review the effects of a new release, and link fresh evidence only where it matters.

## What’s included

The first release covers the **EU Cyber Resilience Act**, including early preparation, Module A, handoff to an outside assessor when needed, and incident reporting. It also includes a shared data-erasure and restore-check workflow. The **AI Act** and **GDPR (RGPD)** are possible future additions.

## Reference

### Main entry points

Ask your agent to use `compliance-arsenal` with a goal or ask where to start. The first-use menu offers two main paths.

| What to ask | What opens |
| --- | --- |
| “Find out what I need to do for my app.” | A read-only [CRA applicability review](skills/compliance-arsenal/references/cra/applicability.md). |
| “Make my app compliant.” | The [assessment workflow](skills/compliance-arsenal/references/cra/preparation.md), from the initial briefing through evidence and document preparation. |

The same menu offers four shortcuts.

| What to ask | What opens |
| --- | --- |
| “Handle a request to delete someone’s data.” | [Data erasure and restore checks](skills/compliance-arsenal/references/utilities/erasure.md). |
| “Investigate a security problem.” | [Incident intake](skills/compliance-arsenal/references/cra/incident-intake.md). |
| “Try a practice case.” | A fictional [reporting rehearsal](skills/compliance-arsenal/references/cra/practice-case.md). |
| “Check an update I’m about to ship.” | [Update review](skills/compliance-arsenal/references/cra/review-update.md) for the exact release candidate. |

### Secondary entry points your agent opens as needed

These model-invoked workflows live inside the installed skill. Your agent opens the relevant one from your request, saved progress, or the evidence it finds.

| When it opens | Workflow |
| --- | --- |
| You return to an assessment or ask what changed across several releases. | [Resume an assessment](skills/compliance-arsenal/references/shared/resume.md) or [refresh CRA records](skills/compliance-arsenal/references/cra/maintenance.md). |
| A workflow needs an approved place for drafts or private incident records, or you return to an existing case. | [Document destinations](skills/compliance-arsenal/references/shared/destinations.md), [reporting setup](skills/compliance-arsenal/references/cra/reporting-setup.md), or [case resumption](skills/compliance-arsenal/references/cra/reporting-resume.md). |
| An authorized investigation finds credible evidence of product compromise. | [Incident intake](skills/compliance-arsenal/references/cra/incident-intake.md). Routine debugging stays in the engineering workflow. |
| A candidate is ready for production review or documents need formal issue. | [Release gate](skills/compliance-arsenal/references/cra/release-gate.md) or [signing and publication](skills/compliance-arsenal/references/cra/signing-and-publication.md). |
| The final records are ready to retain and the team wants to clear working drafts. | [Closeout](skills/compliance-arsenal/references/shared/cleanup.md). |

[Skill entry](skills/compliance-arsenal/SKILL.md) · [Full workflow map](skills/compliance-arsenal/references/cra/workflows.md) · [Build and verify a release](docs/SKILL-RELEASE.md#build-and-verify-the-release) · [MIT License](LICENSE)

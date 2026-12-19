# CRA Compliance for coding agents

[Français](README.fr.md) · [Compliance Arsenal](https://compliancearsenal.com/en/)

CRA Compliance is a free, open-source skill for coding agents. It helps your agent work out whether the EU Cyber Resilience Act (CRA) applies to your product. If it does, the agent walks you through what you need to do.

You can start with the [quick CRA check](https://compliancearsenal.com/en/cra/assessment/) without installing anything or sharing your code. Your answers stay in your browser.

## Install

You’ll need Node.js, npm and Git. Open a terminal in your project’s main folder and run this command.

```sh
npx skills@latest add silto/compliance-arsenal@v1.2.0 --skill cra-compliance
```

Choose **Project** and select your coding agent. Your usual agent costs apply. Start a new chat in the same project and try this prompt.

> Use the cra-compliance skill to check whether the EU Cyber Resilience Act applies to this project. Keep the first review read-only.

For a manual install, copy the [skill folder](skills/cra-compliance/) into `.agents/skills/` in your project. The skill consists of Markdown files that your agent reads directly.

## From your first check to release

Your project files can tell your agent how the app works. They may say very little about how you sell it. If the agent asks whose name appears on the download page, it’s because the answer helps determine who’s responsible for the product.

The agent explains [which rules concern you](https://compliancearsenal.com/en/cra/applicability/) and when they take effect. [Most requirements](https://eur-lex.europa.eu/eli/reg/2024/2847/oj/eng#art_71) apply from **11 December 2027**. Since **11 September 2026**, manufacturers of covered products have had to [report actively exploited vulnerabilities and severe incidents affecting product security](https://digital-strategy.ec.europa.eu/en/policies/cra-reporting).

Ask for a full assessment when you’re ready.

1. Your agent checks the code, tests and documentation. Can one customer see another’s files? How do customers get security updates? You see what the evidence shows and what still needs checking.
2. If the agent finds a problem, it explains what could go wrong and suggests a fix. It makes the changes you approve and checks that existing features still work.
3. Before you rebuild or sign a package, the agent groups the fixes and tells you which versions you can reuse. It checks each [version you plan to release](https://compliancearsenal.com/en/cra/checklist/).
4. Your agent helps you list the software components in that version. This list is called a software bill of materials (SBOM). It also drafts the [technical file, user instructions and EU declaration of conformity](skills/cra-compliance/references/deliverables.md).

If your product qualifies for [Module A](https://eur-lex.europa.eu/eli/reg/2024/2847/oj/eng#art_32), the manufacturer can [assess it in-house](https://compliancearsenal.com/en/cra/conformity/). For a small, well-tested product with the documentation ready, the aim is to complete the assessment and draft the paperwork in a day. The manufacturer reviews the evidence, decides whether the product meets the requirements and signs the declaration once it does.

After release, your agent can help you [respond to a security incident](skills/cra-compliance/references/incident-response.md), protect users, draft notifications and track deadlines. You can also [practise with a fictional incident](skills/cra-compliance/references/training-exercise.md).

## What changes in the conversation?

We gave OpenAI Codex (GPT-6.3 Astra) the same request twice about a fictional desktop design app, once with CRA Compliance v1.2.0 and once without it. These excerpts come from the two [benchmark runs](benchmark/README.md).

### Understand a fix before it happens

The app kept a file’s location so the designer could reopen it. The customer was told that support would receive only the app version and error code. The report also included the full path to the file. A path like `Clients/Acme/SecretLaunch/Box.pdf` could tell support staff about a product the client hadn’t announced yet.

| Without the skill · after editing | With CRA Compliance · before editing |
| --- | --- |
| “The support report included the full project path. I removed it from preview and Send, preserved local recovery, and verified all three tests pass.” | “Preview and Send include the full project path, which can reveal embargoed work. [Annex I, Part I](https://eur-lex.europa.eu/eli/reg/2024/2847/oj/eng) calls for limiting data to what’s needed. I’ll check whether support depends on that field before removing it from reports and preserving it in local recovery.” |

The first agent removed the file path from the report without asking whether support needed it. With the CRA Compliance skill, the agent tested the change separately and asked whether support could still handle tickets without the path. It updated the app only after the studio confirmed that the version and error code were enough.

### Know why you’re being asked

The agent needed to find out who was responsible for the app and when the rules would apply.

| Without the skill | With CRA Compliance |
| --- | --- |
| “Has anyone outside QA received any build? Give dates, countries, terms, launch plan and who sells under whose brand, including your establishment.” | “Under [CRA Articles 3, 69 and 71](https://eur-lex.europa.eu/eli/reg/2024/2847/oj/eng), branding helps determine who’s responsible, and supply dates determine which duties apply.”<br><br>“Whose name and brand will buyers see, where is that company established, and what does the distributor do?” |

## For contributors

[How we test the skill](eval-support/README.md) · [Focused evals](evals/README.md) · [Benchmark](benchmark/README.md) · [Release guide](docs/SKILL-RELEASE.md) · [MIT license](LICENSE)

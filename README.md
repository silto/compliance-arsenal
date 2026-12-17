# Compliance Arsenal’s CRA Compliance skill

**Work through the EU Cyber Resilience Act (CRA) with your coding agent.** If your product qualifies for [Module A](https://eur-lex.europa.eu/eli/reg/2024/2847/oj/eng#art_32), you can assess it yourself without hiring an external auditor. For a small, well-tested product with documentation ready, aim to finish the assessment and draft the paperwork in a day.

[Most CRA requirements](https://eur-lex.europa.eu/eli/reg/2024/2847/oj/eng#art_71) apply from **11 December 2027**. Manufacturers of covered products have had to [report actively exploited vulnerabilities and severe security incidents](https://digital-strategy.ec.europa.eu/en/policies/cra-reporting) since **11 September 2026**.

## Install

```sh
npx skills@latest add silto/compliance-arsenal@v1.2.0 --skill cra-compliance
```

The skill is free and open source. Your usual coding agent costs apply.

Run the command from your project root with Node.js, npm and Git installed. Choose **Project** and select your coding agent. Start a new chat in the same project and try this prompt.

> Use the cra-compliance skill to check whether the EU Cyber Resilience Act applies to this project. Keep the first review read-only.

Prefer a manual install? Copy [the skill folder](skills/cra-compliance/) into `.agents/skills/` in your project. The skill itself is Markdown and needs no build or runtime.

## From your first check to release

At each step, your agent tells you what you’ve established, what’s still open and what to do next.

1. **Does the CRA apply to you?** Your agent reads your project files and asks about anything it can’t find, such as how customers get your product. It explains which rules likely apply, when they take effect and whether you can use Module A.
2. **Work through each requirement.** Ask for a full assessment. Your agent looks for evidence in your code, tests and documentation. Can one customer see another’s data? How do you deliver security updates safely? It shows you what the evidence proves and where you still need to investigate.
3. **Fix the gaps.** Before changing anything, your agent explains which requirement is at stake and how the proposed fix would meet it. It makes the changes you approve and tests that existing features still work.
4. **Plan one coordinated release.** Your agent groups fixes before you spend time rebuilding or signing packages. It identifies which builds you can reuse and what you still need to verify on each version you plan to ship.
5. **Review the paperwork and decide when to ship.** Your agent helps generate a software bill of materials (SBOM) for the build and drafts the [technical file, user instructions and EU declaration of conformity](skills/cra-compliance/references/deliverables.md). Under Module A, you can review the evidence in-house and sign the declaration once you’ve met the requirements.

**After release**, your agent can guide you through a [security incident](skills/cra-compliance/references/incident-response.md), help you protect users, draft notifications and track reporting deadlines. You can also [run a practice exercise](skills/cra-compliance/references/training-exercise.md) before anything goes wrong.

## What changes in the conversation?

> Real conversation excerpts from two [benchmark runs](benchmark/README.md) with **OpenAI Codex (GPT-6.3 Astra)**. Same request, same simulated desktop editor, with and without CRA Compliance v1.2.0.

### Understand a fix before it happens

When a PDF export failed, a design app included the file’s location in its support report. A path like `Clients/Acme/SecretLaunch/Box.pdf` helps a designer reopen the project, but it can also reveal a client’s plans to support staff.

| Without the skill · after editing | With CRA Compliance · before editing |
| --- | --- |
| “The support report included the full project path. I removed it from preview and Send, preserved local recovery, and verified all three tests pass.” | “Preview and Send include the full project path, which can reveal embargoed work. [Annex I, Part I](https://eur-lex.europa.eu/eli/reg/2024/2847/oj/eng) calls for limiting data to what’s needed. I’ll check whether support depends on that field before removing it from reports and preserving it in local recovery.” |

Both agents fixed the issue. With the skill, the agent explained the context of the issue, tested a correction separately and waited for the studio to confirm what support needed before changing the project.

### Know why you’re being asked

The agent needed to work out who was responsible for the product and when the rules would apply.

| Without the skill | With CRA Compliance |
| --- | --- |
| “Has anyone outside QA received any build? Give dates, countries, terms, launch plan and who sells under whose brand, including your establishment.” | “Under [CRA Articles 3, 69 and 71](https://eur-lex.europa.eu/eli/reg/2024/2847/oj/eng), branding helps determine who’s responsible, and supply dates determine which duties apply.”<br><br>“Whose name and brand will buyers see, where is that company established, and what does the distributor do?” |

## For contributors

[How we test the skill](eval-support/README.md) · [Focused evals](evals/README.md) · [Benchmark](benchmark/README.md) · [Release guide](docs/SKILL-RELEASE.md) · [MIT license](LICENSE)

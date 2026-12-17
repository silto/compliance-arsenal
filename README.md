# CRA Compliance

A skill for a team facing the EU Cyber Resilience Act for the first time. It helps the owner decide what applies, investigate the product, make proportionate fixes and prepare evidence. It also guides an urgent response or runs a fictional drill.

## Use it

Copy [cra-compliance](skills/cra-compliance/) and its references into the project's `.agents/skills/` directory. Check for an existing installation first. Start a new Codex session in that project. No Node installation or build is needed for the skill.

Try one of these requests.

- “Use $cra-compliance to guide our first EU launch. Start by inspecting the project and explain the first decision.”
- “We may have a product security incident. Help our incident lead act now. Keep the details private.”
- “Run a fictional CRA reporting drill. Give me a decision, wait for me and then coach me.”

During a full review, the agent maps the applicable requirements and groups changes before recommending a coordinated release. Expensive builds, distribution and verification in production are separate decisions. Urgent protection and reporting take priority.

The agent can prepare evidence and [draft documents](skills/cra-compliance/references/deliverables.md) within the permissions you grant. Keep sensitive work private. The manufacturer remains responsible for decisions, signing, filing and release. A review cannot certify your product.

## Evaluate it

Maintainers can run two local [Promptfoo studies](eval-support/README.md). They use synthetic projects and signed-in Codex on macOS. With the [setup](eval-support/README.md) complete, run either command.

```sh
npm run eval
npm run benchmark
```

[Focused decisions](evals/README.md) · [Open-ended comparisons](benchmark/README.md) · [Maintainer checks](docs/SKILL-RELEASE.md)

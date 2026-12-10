# Rehearse a CRA report

Use a fictional product profile and case. Show which reporting decision the user will practise and label the run and its outputs **Simulation**. Keep the exercise offline. Explain portal choices using the [walkthrough](enisa-reporting-portal.md) and leave the live portal and company reporting records untouched.

1. Pick a bundled case that matches the question. Use the [severe incident](../../examples/cra-reporting/severe-incident.json) to practise a reporting timeline, the [actively exploited vulnerability](../../examples/cra-reporting/actively-exploited-vulnerability.json) to practise the vulnerability trigger, or the [scanner alert](../../examples/cra-reporting/scanner-alert.json) to practise deciding what evidence is missing. If the user gave no preference, start with the severe incident.
2. Ask the user what they would do next and explain the reasoning even if they already chose correctly. Compare their answer with [incident intake](incident-intake.md). Distinguish assumptions, case facts and human decisions.
3. If a CLI check would help, run the example below. Explain the current trigger, deadlines, unknowns and next owner action in the simulated case. Distinguish steps demonstrated in the rehearsal from open readiness questions such as access to a real filing portal.

## Run a local example

Check the [runtime guide](../runtime.md) and run these commands from the installed skill directory.

```sh
node src/cli.mjs check \
  --profile examples/cra-reporting/product.json \
  --case examples/cra-reporting/severe-incident.json
node src/cli.mjs report \
  --profile examples/cra-reporting/product.json \
  --case examples/cra-reporting/severe-incident.json
```

Use the same commands with the corresponding case path for the other fictional scenarios. `check` returns JSON and `report` renders the same assessment as Markdown. A successful command can still show missing evidence and decisions. Review the draft, keep its simulation label visible, and end with what the user demonstrated and the next practice or readiness action.

<!-- compliance-arsenal:reporting-guide -->
# CRA incident reporting for this project

When a report or investigation reveals credible indications of a product security incident, preserve the timeline in the approved private case location and alert the person authorized to decide about reporting. Follow the shared incident-intake skill for investigation, reporting deadlines, drafting and portal guidance. The authorized person reviews the evidence and makes the reporting decision.

## Find the shared toolkit

From the product repository root, use `CRA_TOOLKIT_DIR` if it is set. Otherwise, read the toolkit checkout path from the ignored `compliance/cra/toolkit-path` file.

```sh
if [ -z "${CRA_TOOLKIT_DIR:-}" ] && [ -r compliance/cra/toolkit-path ]; then
  CRA_TOOLKIT_DIR=$(cat compliance/cra/toolkit-path)
fi
```

Open `skills/cra-incident-intake/SKILL.md` in that checkout. Its onboarding and portal walkthrough are in the same toolkit. If the checkout is missing, keep the timeline and evidence private, alert the reporting lead and ask for an approved checkout while triage continues.

On a new machine, use a reviewed toolkit checkout with its dependencies installed. Set `CRA_TOOLKIT_DIR` to its absolute path or put that path on one line in the new machine’s `compliance/cra/toolkit-path`. Keep the path file local.

## Provide this project's facts

- Copy `compliance/cra/reporting-profile.template.json` to `compliance/cra/reporting-profile.json` if the project needs a profile. Fill the null required values with verified facts about the product, manufacturer, coordinating national team and responsible role. Add release identifiers as you verify them. Keep open questions in private preparation notes. Review the completed profile before use.
- Follow the storage choice in `compliance/cra/case-storage.json`. Local mode uses the ignored `compliance/cra/cases/` directory. External mode uses the approved destination in the local `compliance/cra/case-destination.json` file. Keep its reference private and resupply it on a new machine. For approved connector use, case snapshots and manual handoff, read **Use an external case system** in the toolkit’s shared `docs/CRA-REPORTING.md`.

## Check a case and prepare a draft

Set `CRA_CASE` to the absolute path of a case JSON file in approved private storage, or an approved temporary snapshot for external cases. Use a fictional case while rehearsing. Run these commands from the product repository root after setting up the toolkit and completing the profile.

```sh
node "$CRA_TOOLKIT_DIR/src/cli.mjs" check \
  --profile compliance/cra/reporting-profile.json --case "$CRA_CASE"
node "$CRA_TOOLKIT_DIR/src/cli.mjs" report \
  --profile compliance/cra/reporting-profile.json --case "$CRA_CASE"
```

Review open checks and the draft with the reporting lead. Use the shared skill to guide the next action. Record actual submission times and private confirmation references in the case after the authorized person files.

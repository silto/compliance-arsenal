<!-- compliance-arsenal:reporting-guide -->
# CRA incident reporting for this project

When a report or investigation reveals credible indications of a product security incident, preserve the timeline in the approved private case location and alert the person authorized to decide about reporting. Follow the shared incident workflow for investigation, reporting deadlines, drafting and portal guidance. The authorized person reviews the evidence and makes the reporting decision.

Keep confirmations, case identifiers and private locations in the approved case record. In shared release notes, record only a permitted neutral hold, the owner of the impact check and how to resume. Check which versions share affected components before clearing the hold.

## Find the shared toolkit

Use the installed `cra-compliance` skill. Open `references/cra/incident-intake.md` for triage and `references/cra/enisa-reporting-portal.md` for the portal panels. If the skill is unavailable, keep the timeline and evidence private, alert the reporting lead and continue triage while you restore access.

On a new machine, make the same approved release available to your agent.

## Provide this project's facts

- Copy `compliance/cra/reporting-profile.template.json` to `compliance/cra/reporting-profile.json` if the project needs a profile. Fill the null required values with verified facts about the product, manufacturer, coordinating national team and responsible role. Add release identifiers as you verify them. Ask the responsible person directly in the approved private channel and record unresolved questions in the private preparation notes. Review the completed profile before use.
- Follow the storage choice in `compliance/cra/case-storage.json`. Local mode uses the ignored `compliance/cra/cases/` directory. External mode uses the approved destination in the local `compliance/cra/case-destination.json` file. Keep its reference private and resupply it on a new machine. For approved connector use, case snapshots and manual handoff, read **Use an external case system** in the installed skill’s `references/cra/reporting-resume.md`.

## Check a case and prepare a draft

Set `CRA_CASE` to the absolute path of a case JSON file in approved private storage, or an approved temporary snapshot for external cases. Use a fictional case while rehearsing. Set `CRA_SKILL_DIR` to the folder containing the installed skill's `SKILL.md`. From the product repository root, confirm Node compatibility and run these POSIX shell commands with the completed profile.

```sh
node "$CRA_SKILL_DIR/src/cli.mjs" check \
  --profile compliance/cra/reporting-profile.json --case "$CRA_CASE"
node "$CRA_SKILL_DIR/src/cli.mjs" report \
  --profile compliance/cra/reporting-profile.json --case "$CRA_CASE"
```

Review open checks and the draft with the reporting lead. Use the shared incident workflow to guide the next action. Record actual submission times and private confirmation references in the case after the authorized person files.

If a profile is unavailable, give immediate guidance and use the installed skill's private partial intake procedure in `references/cra/reporting-records.md`. Keep case details separate. Resume the interrupted review from the approved assessment after addressing urgent actions.

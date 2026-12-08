# Find out what reached users

Start with one app, platform and distribution channel. Ask two questions. Which build can a customer get today? Which builds do customers still have or use? If they differ, the answer can change which users need a security fix and how they receive it. Record the online services the app needs and check their deployed versions separately. [Product scope and applicability](catalogue.md).

During an assessment, collect evidence for the existing versions first. Check each necessary fix in a local or preview candidate and record the result on the [requirement checklist](preparation.md#work-through-the-requirements). Apply the [release gate](release-gate.md) before a production build handoff or distribution. Verify the intended release artifacts before distribution and retain the store and deployment records once users can get the update.

## Collect evidence for one build

Open the store’s release page or the hosting provider’s deployment record. Write down the product, platform, channel, version, exact build ID and the date you checked. Record the rollout or deployment date if it is visible. Save a private link, screenshot or export. Use that build ID to find the other evidence.

| Record                                     | What it tells you                                                                                                                                                                                                                                                                                              |
| ------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Store or provider release record           | Which build was made available, through which channel, and when. A full rollout describes availability to eligible users.                                                                                                                                                                                      |
| Original artifact and SHA-256 hash         | An artifact is a file or image produced by the build. Its hash is a fingerprint you can use to recognize the same bytes later. Keep the original in approved storage and record where it came from. A store can produce signed device packages from an uploaded bundle, so label which file you actually have. |
| Build record, source revision and lockfile | Which source revision and pinned dependency versions went into the build. Look for a build log or receipt that connects them to the build ID. If you have the current source and no build record, mark the link unresolved.                                                                                    |
| Dated install or usage snapshot            | Which builds still have installs or activity under the provider’s metric. Keep the metric, date range and any limits with the numbers. An install-base count measures presence on devices. Usage or connection evidence measures activity.                                                                     |
| Dependency inventory                       | Which components and versions your evidence can identify. Record the exact input, tool and version, and which parts of the product the inventory covers. For example, an inventory from Android build metadata can cover native libraries while the embedded web app and backend need separate evidence.       |

A dependency inventory in a format tools can read is called a software bill of materials, or SBOM. Where the CRA requirement applies, Annex I Part II point 1 calls for an SBOM in a commonly used machine-readable format that covers at least the product’s direct dependencies. Link partial inventories to the release and record the coverage gaps. [CRA Annex I Part II point 1](https://publications.europa.eu/resource/cellar/343ab8c4-d80e-11ef-be2a-01aa75ed71a1.0001.03/DOC_3#page=62) · [Regulatory source registry](regulatory-sources.md).

## Keep a build record for the next release

A build record is a small file that links the app you built, the source used to build it and the dependency inventories you collected. Save it alongside the original build in your approved private evidence location. You can ask your agent or build system to prepare it while the files are still available.

1. At build time, record the app, platform, version and build number, the source commit and any local changes. Fingerprint the exported artifact and the lockfiles that pin dependency versions. Record which build step produced each dependency inventory and what it covers.
2. For a hybrid app, ask the build to record which packages contributed to the web bundle. After packaging, compare the fingerprints of those generated JavaScript files with their copies inside the native app. Record any JavaScript that the packaging step added separately. This lets you check a library advisory against the files that went into a specific app build.
3. After upload, add the store's confirmation and check that it identifies the same build. Keep those links private. An unsigned build can have a completed build record. Its distribution status stays pending until you have a store or deployment record.

If you are collecting evidence for a release that already shipped, start with the original build and receipt you have. Mark any source or dependency match you cannot verify. Give each inventory a short description of what it covers. For example, an embedded JavaScript inventory covers files packaged with the app. A script loaded from the network and any online service the app depends on need their own evidence. When a security advisory arrives, use the app's build ID to find the relevant inventory and decide which versions need further investigation.

Before approving distribution, check data flows for enabled third-party integrations for which you have no existing evidence, including optional analytics. Check actual settings in the candidate and, where needed, inspect a local test using synthetic data. Record what the integration sends, which purpose each field serves, and the evidence for any required notice or consent. A dependency inventory can identify the SDK. Whether it is enabled and what it sends depend on how the release uses it. Reuse an existing review where those facts are unchanged. [CRA Annex I, Part I](https://eur-lex.europa.eu/eli/reg/2024/2847/oj/eng#anx_I).

### Check the record before you rely on it

Ask your agent to verify the build record and explain any gaps. To try it yourself, run this from the installed skill directory with a compatible Node runtime.

```sh
node src/cli.mjs release-check --record examples/cra-release/record.json
```

In the fictional example, the build and inventory files match their fingerprints. No source revision has been established and the store confirmation is pending. A real build record can reach this stage before upload. Save the check with the other evidence, then add the source or distribution information when you have it and rerun the check. If a fingerprint differs, find the original file for that build before updating the record.

A `passed` result confirms the checks listed for the supplied evidence. Read the source and distribution statuses separately and use the [release gate](release-gate.md) for the candidate as a whole.

When checking your own build, put your [record](../../examples/cra-release/record.json) and the evidence files in one approved private folder. Use file paths relative to that folder. After distribution, open the original store or provider record and verify that it shows availability on the intended channel. Then record the app ID, version and build from that receipt. The tool checks file fingerprints and the identities you entered. An upload or test-track receipt can carry the same identifiers as a public release. Keep customer distribution pending until you have the record that shows it. [Build record fields](../../schemas/release-record.json).

After verification and final review, use the [cleanup checklist](../shared/cleanup.md) to decide which downloaded artifacts the team needs to keep.

### Make your build collect this evidence

Ask your agent, “Can you make our build save the evidence we need for each release?” A collector is a small script or build step that takes records your project already produces and saves them in the format the toolkit checks.

1. **Start from the real build.** Read the product's build scripts, CI and release instructions. Find which command or service creates the artifact, how the product and version are selected, and when the team can verify what was distributed. Ask where to keep evidence if the project has no approved private location.
2. **Reuse what the build already provides.** Use existing package inventories, build logs and provider receipts where they establish the needed facts. Add a script only where a step is missing. Capture the build identity and source revision when building. Fingerprint the final files after any bundling or packaging changes. For a hybrid app, compare the bundled scripts with the copies inside the native app and record scripts added during packaging.
3. **Say what each inventory covers.** Record the tool, version, input and coverage. A lockfile shows the packages the build can use. An inventory captured from build output shows which components your collector could identify in the finished artifact. Mark unknown source links, unexamined components and later distribution steps in the record.
4. **Save the evidence and check it.** Write the build record and its evidence files to the approved private location, then run `release-check` against the record. Keep the existing signing, approval and publishing steps in the product's workflow. When a later store or deployment confirmation is available, link it to the same build.
5. **Try the collector on one disposable build.** Run it through the project's normal build entry point. Check that the generated record verifies. Change a file in a copy or substitute a different build to confirm the check fails. Verify that distribution stays pending until there is a matching receipt. Show the user which check failed and what to inspect.

The [release-record schema](../../schemas/release-record.json) and [fictional example](../../examples/cra-release/record.json) give collectors a common format. Use the build tools available in the user's project to gather the evidence.

## Find the evidence in your release workflow

### If you publish through an app store

Check the store record for each app, platform and build. An upload means the store received your file. Review approval means the store accepted a submission for its listed channel. The production record tells you whether customers can get the build. When a user says it is “in the store,” tell them which of these stages you verified and what they can do next.

- **Google Play.** Open the exact release under **Production** and check the version name and code, availability, rollout date, countries and percentage. The track's latest-release heading can include an approved change that still awaits publication. Use the release details to confirm **Available on Google Play** for that build. A release ready to publish under **Closed testing** will reach that test group. If you intend a customer release, select the existing bundle from the library in a Production release and follow the review and publishing steps for that track. With managed publishing, verify that the approved change is under Production before publishing it. [Play release steps](https://support.google.com/googleplay/android-developer/answer/9859348) · [Managed publishing](https://support.google.com/googleplay/android-developer/answer/9859654).
- **App Store.** In App Store Connect, check which build is attached to the version and read its distribution status. If the team chose manual release, approval moves it to **Pending Developer Release**. The release owner still needs to release it and verify distribution after processing. Record the version, build, availability and date from the approved production record. [Apple distribution statuses](https://developer.apple.com/help/app-store-connect/reference/app-information/app-and-submission-statuses) · [Manual release](https://developer.apple.com/help/app-store-connect/manage-your-apps-availability/select-an-app-store-version-release-option).

Keep signed build evidence even while customer distribution is pending. Recheck the production record after release and keep any usage or update test as separate evidence.

### If you build or publish with Expo EAS

1. **EAS Build.** Open the build details in Expo. Save the EAS build ID and link, platform, build profile, app version and native build number. Download the matching app file and save its fingerprint and dependency inventory in your evidence folder. Save the Git commit and any local changes supplied to the build. The default EAS upload can include uncommitted changes, so verify how the build got its source before relying on the Git hash. [Expo cloud build details](https://docs.expo.dev/tutorial/eas/android-development-build/) · [Files sent to EAS Build](https://docs.expo.dev/build-reference/project-upload/).
2. **EAS Submit.** Save the submission result and link it to the EAS build. Then check App Store Connect or Google Play Console for the release or track that actually made the build available to the intended users. On iOS, a successful EAS submission sends the build to TestFlight. The public release has its own App Store Connect record. [Expo store submissions](https://docs.expo.dev/deploy/submit-to-app-stores).
3. **EAS Update.** An over-the-air update can change the JavaScript on phones that already have the app. Record the Expo project, update group and per-platform update ID when available, platform, runtime version, update branch, and dated evidence of how the channel routes to that branch. Keep the rollout type and percentage, update bundle fingerprint and dependency inventory. Check the platform, channel and runtime recorded for each native build that users still run. Use `release-check` for its native build record and review the JavaScript update against those compatibility facts separately. [How Expo Update works](https://docs.expo.dev/eas-update/how-it-works/) · [Expo Update deployments](https://docs.expo.dev/eas-update/debug/) · [Rollouts](https://docs.expo.dev/eas-update/rollouts/).

For example, an Android update uses runtime `8` on the branch that `production` routes to. In the same Expo project, Android build 42 on `production` with runtime `8` can receive it. Build 43 on that channel with runtime `9` needs an update for runtime `9`. If the rollout targets 10%, record 10% as the target and use a dated usage or device check to establish adoption. For a rollout split across branches, record which branch each group receives and check the compatible update on each one. [Expo matching and rollout guidance](https://docs.expo.dev/eas-update/debug/).

### If you archive and upload from Xcode

Archive, sign and upload in Xcode as usual. On the build Mac, save the source revision and any web dependency manifest produced for that build. To find the original `.xcarchive`, open **Window → Organizer → Archives**, select the release archive and use **Show in Finder**. Keep the archive after upload so the Organizer upload record is available when Xcode records one. You can hand those files to your agent afterward, including when you build on a different machine. [Apple’s Xcode distribution guide](https://developer.apple.com/documentation/xcode/distributing-your-app-for-beta-testing-and-releases) · [Apple’s Organizer instructions](https://developer.apple.com/documentation/bundleresources/adding-a-privacy-manifest-to-your-app-or-third-party-sdk?language=objc).

The agent can read the app's bundle ID, version, build and packaged framework versions from the archive. For a hybrid app, it can compare the final web files in the archive with the saved web build output. Use the archive's upload record and the matching App Store Connect release record to confirm which build reached customers. Treat a later local rebuild as its own build record, even if the app version and build number are the same. If the archive is unavailable, save the store record and mark any source-to-build link you cannot verify.

If someone else signs and uploads the app, have them keep the original archive alongside any source revision and build inventory recorded for that exact build. Save the successful upload and the store release as separate evidence. For an older archive, you can still record the observed files and versions and check their fingerprints. Keep source provenance open when the build history is missing and distribution pending until the store record identifies the exact build. Record local signature checks alongside any separate testing of an app obtained from the store.

## Decide which older builds need attention

Imagine a scheduling app whose build 28 is available to every eligible user. A dated snapshot shows that build 27 still accounts for most installs. If build 28 carries a security fix, check which earlier builds have the affected component and whether their users can install the fix on their current devices. Prioritize a build if it remains widely used, contains an affected component, or leaves users without an upgrade path. Keep small groups visible when the possible harm is serious.

Record the minimum operating system for each mobile build. If the newer build raised it, check whether users on older systems can update their device, and which versions the store still offers for those devices. A dated install or usage breakdown helps you decide who may need another way to get the fix. If a dashboard displays insufficient data, record the count as unknown. For example, Apple's active-device metric depends on users opting in to share usage data. [Apple app usage metrics](https://developer.apple.com/help/app-store-connect-analytics/engagement/app-usage).

Save the release and usage records with the product’s private evidence. Add any unresolved question to the [risk assessment](risk.md), with an owner and a date or event that will trigger a recheck. Use the records to decide which versions the product will support, how customers get a fix, and what to tell users who cannot update. If evidence suggests a security incident may already have occurred, use the [incident guide](incident-intake.md).

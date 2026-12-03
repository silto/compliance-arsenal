# Find out what reached users

Start with one app, platform and distribution channel. Ask two questions. Which build can a customer get today? Which builds do customers still have or use? If they differ, the answer can change which users need a security fix and how they receive it. Record the online services the app needs and check their deployed versions separately. [Product scope and applicability](CRA-CATALOGUE.md).

## Collect evidence for one build

Open the store’s release page or the hosting provider’s deployment record. Write down the product, platform, channel, version, exact build ID and the date you checked. Record the rollout or deployment date if it is visible. Save a private link, screenshot or export. Use that build ID to find the other evidence.

| Record                                     | What it tells you                                                                                                                                                                                                                                                                                              |
| ------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Store or provider release record           | Which build was made available, through which channel, and when. A full rollout describes availability to eligible users.                                                                                                                                                                                      |
| Original artifact and SHA-256 hash         | An artifact is a file or image produced by the build. Its hash is a fingerprint you can use to recognize the same bytes later. Keep the original in approved storage and record where it came from. A store can produce signed device packages from an uploaded bundle, so label which file you actually have. |
| Build record, source revision and lockfile | Which source revision and pinned dependency versions went into the build. Look for a build log or receipt that connects them to the build ID. If you have the current source and no build record, mark the link unresolved.                                                                                    |
| Dated install or usage snapshot            | Which builds still have installs or activity under the provider’s metric. Keep the metric, date range and any limits with the numbers. An install-base count measures presence on devices. Usage or connection evidence measures activity.                                                                     |
| Dependency inventory                       | Which components and versions your evidence can identify. Record the exact input, tool and version, and which parts of the product the inventory covers. For example, an inventory from Android build metadata can cover native libraries while the embedded web app and backend need separate evidence.       |

A dependency inventory in a format tools can read is called a software bill of materials, or SBOM. Where the CRA requirement applies, Annex I Part II point 1 calls for an SBOM in a commonly used machine-readable format that covers at least the product’s direct dependencies. Link partial inventories to the release and record the coverage gaps. [CRA Annex I Part II point 1](https://publications.europa.eu/resource/cellar/343ab8c4-d80e-11ef-be2a-01aa75ed71a1.0001.03/DOC_3#page=62) · [Regulatory source registry](REGULATORY-SOURCES.md).

## Keep a build record for the next release

A build record is a small file that links the app you built, the source used to build it and the dependency inventories you collected. Save it alongside the original build in your approved private evidence location. You can ask your agent or build system to prepare it while the files are still available.

1. At build time, record the app, platform, version and build number, the source commit and any local changes. Fingerprint the exported artifact and the lockfiles that pin dependency versions. Record which build step produced each dependency inventory and what it covers.
2. For a hybrid app, ask the build to record which packages contributed to the web bundle. After packaging, compare the fingerprints of those generated JavaScript files with their copies inside the native app. Record any JavaScript that the packaging step added separately. This lets you check a library advisory against the files that went into a specific app build.
3. After upload, add the store's confirmation and check that it identifies the same build. Keep those links private. An unsigned build can have a completed build record. Its distribution status stays pending until you have a store or deployment record.

If you are collecting evidence for a release that already shipped, start with the original build and receipt you have. Mark any source or dependency match you cannot verify. Give each inventory a short description of what it covers. For example, an embedded JavaScript inventory covers files packaged with the app. A script loaded from the network and any online service the app depends on need their own evidence. When a security advisory arrives, use the app's build ID to find the relevant inventory and decide which versions need further investigation.

### Check the record before you rely on it

Ask your agent to verify the build record and explain any gaps. To try it yourself, run this from the toolkit checkout after installing its dependencies.

```sh
node src/cli.mjs release-check --record examples/cra-release/record.json
```

In the fictional example, the build and inventory files match their fingerprints. No source revision has been established and the store confirmation is pending. A real build record can reach this stage before upload. Save the check with the other evidence, then add the source or distribution information when you have it and rerun the check. If a fingerprint differs, find the original file for that build before updating the record.

When checking your own build, put your [record](../examples/cra-release/record.json) and the evidence files in one approved private folder. Use file paths relative to that folder. After distribution, record the app ID, version and build from the store or provider receipt so the tool can compare them with the build record. The tool checks the files' fingerprints and compares the identities you entered. Review the original store or provider record to establish what customers received. [Build record fields](../schemas/release-record.json).

## Find the evidence in your release workflow

### If you build or publish with Expo EAS

1. **EAS Build.** Open the build details in Expo. Save the EAS build ID and link, platform, build profile, app version and native build number. Download the matching app file and save its fingerprint and dependency inventory in your evidence folder. Save the Git commit and any local changes supplied to the build. The default EAS upload can include uncommitted changes, so verify how the build got its source before relying on the Git hash. [Expo cloud build details](https://docs.expo.dev/tutorial/eas/android-development-build/) · [Files sent to EAS Build](https://docs.expo.dev/build-reference/project-upload/).
2. **EAS Submit.** Save the submission result and link it to the EAS build. Then check App Store Connect or Google Play Console for the release or track that actually made the build available to the intended users. On iOS, a successful EAS submission sends the build to TestFlight. The public release has its own App Store Connect record. [Expo store submissions](https://docs.expo.dev/deploy/submit-to-app-stores).
3. **EAS Update.** An over-the-air update can change the JavaScript on phones that already have the app. Keep an update record with the Expo update group or update ID, platform, channel, runtime version, rollout state and the update's own dependency inventory. Runtime version identifies which installed app builds can run the update. Link the update to the compatible native builds and save the deployment and adoption evidence when available. Use the current release check for native build records. Keep update-specific evidence alongside them for review. [How Expo Update works](https://docs.expo.dev/eas-update/how-it-works/) · [Expo Update deployments](https://docs.expo.dev/eas-update/debug/) · [Rollouts](https://docs.expo.dev/eas-update/rollouts/).

### If you archive and upload from Xcode

Archive, sign and upload in Xcode as usual. On the build Mac, save the source revision and any web dependency manifest produced for that build. To find the original `.xcarchive`, open **Window → Organizer → Archives**, select the release archive and use **Show in Finder**. Keep the archive after upload so the Organizer upload record is available when Xcode records one. You can hand those files to your agent afterward, including when you build on a different machine. [Apple’s Xcode distribution guide](https://developer.apple.com/documentation/xcode/distributing-your-app-for-beta-testing-and-releases) · [Apple’s Organizer instructions](https://developer.apple.com/documentation/bundleresources/adding-a-privacy-manifest-to-your-app-or-third-party-sdk?language=objc).

The agent can read the app's bundle ID, version, build and packaged framework versions from the archive. For a hybrid app, it can compare the final web files in the archive with the saved web build output. Use the archive's upload record and the matching App Store Connect release record to confirm which build reached customers. Treat a later local rebuild as its own build record, even if the app version and build number are the same. If the archive is unavailable, save the store record and mark any source-to-build link you cannot verify.

## Decide which older builds need attention

Imagine a scheduling app whose build 28 is available to every eligible user. A dated snapshot shows that build 27 still accounts for most installs. If build 28 carries a security fix, check which earlier builds have the affected component and whether their users can install the fix on their current devices. Prioritize a build if it remains widely used, contains an affected component, or leaves users without an upgrade path. Keep small groups visible when the possible harm is serious.

Record the minimum operating system for each mobile build. If the newer build raised it, check whether users on older systems can update their device, and which versions the store still offers for those devices. A dated install or usage breakdown helps you decide who may need another way to get the fix. If a dashboard displays insufficient data, record the count as unknown. For example, Apple's active-device metric depends on users opting in to share usage data. [Apple app usage metrics](https://developer.apple.com/help/app-store-connect-analytics/engagement/app-usage).

Save the release and usage records with the product’s private evidence. Add any unresolved question to the [risk assessment](CRA-RISK.md), with an owner and a date or event that will trigger a recheck. Use the records to decide which versions the product will support, how customers get a fix, and what to tell users who cannot update. If evidence suggests a security incident may already have occurred, use the [incident guide](CRA-REPORTING.md#what-brings-you-here).

# Compliance Arsenal

Local tools and guidance for developers working through the EU Cyber Resilience Act.

## Start with what you need

- **I’m new to the Cyber Resilience Act.** Start by describing your app and who uses it. Follow the steps from deciding what applies to gathering evidence you can review. [Start preparing](docs/CRA-GETTING-STARTED.md#prepare-for-cra).
- **I’ve already started.** Open your saved assessment or case and find the next decision or check. [Resume your work](docs/CRA-GETTING-STARTED.md#resume-your-work).
- **A customer reported a possible security problem.** Start by recording what they saw and when, then contact the person who handles security for the product. [Follow the incident guide](docs/CRA-REPORTING.md#what-brings-you-here).
- **Someone asked us to delete their data.** Confirm who handles the request and what data is in scope. Use the same recipe to check that a restore keeps prior erasures in effect. [Follow the data erasure recipe](docs/DATA-ERASURE.md).
- **I want to find out what applies to my app.** Start with what the app does, who offers it and how customers get it. [Review the rules that may apply](docs/CRA-CATALOGUE.md).
- **I want to know what could go wrong for my users.** Pick something users depend on, describe what could happen to it, and check what protects it. [Work through one risk](docs/CRA-RISK.md).
- **I want to know what software reached users.** Check which build is available, which versions users still run, and what went into those builds. [Collect release evidence](docs/CRA-RELEASE-EVIDENCE.md).
- **I want people to be able to report a security flaw.** Set up a contact and decide how to check reports, get fixes to users, and communicate with the reporter. [Set up vulnerability handling](docs/CRA-VULNERABILITY-HANDLING.md).
- **I want to choose where our compliance drafts go.** Preview the exact folder or confirm a private external workspace. [Choose a draft destination](docs/CRA-DOCUMENTS.md).
- **I need a declaration I can sign or a checklist for CE marking.** Prepare the review package, resolve blockers and record the manufacturer's decisions for the exact release. [Prepare for sign-off](docs/CRA-DOCUMENTS.md#prepare-the-declaration-and-ce-marking).
- **I want to prepare or practice.** Learn who handles reports, what information to collect, and how to rehearse with a fictional incident. [Start with the reporting guide](docs/CRA-REPORTING.md#get-ready).
- **I want the agent in my project to recognize an incident during debugging.** Preview the project setup and choose where incident records should go. [Set up the product repository](docs/CRA-REPORTING.md#initialize-a-product-repository).

## Use the guides with or without an agent

You can follow the guides above directly. In Codex, [install the reviewed skill release](docs/SKILL-RELEASE.md#install-the-reviewed-release-in-codex) in your product repository. Open a new session and try “Use $compliance-arsenal. I’m new to the CRA. What should I do first?” When you’re ready to set up the project, the [reporting initializer](docs/CRA-REPORTING.md#initialize-a-product-repository) previews the setup and helps you choose where to keep private incident records.

The agent starts with a [plain-language menu](docs/CRA-GETTING-STARTED.md#choose-what-you-want-to-do) and shows a checklist for the process you choose. It updates that checklist after each step so you can see what’s done and what comes next.

The setup adds short notes to the product’s repository instructions. They point the agent to the incident workflow when authorized debugging uncovers signs of a compromise, and to the preparation guide for general CRA questions. Try a fictional issue such as “A customer says their data changed without them doing anything. What should I do first?” Install the same approved skill release on another machine. [Setup on another machine](docs/CRA-REPORTING.md#set-up-another-machine).

The preparation guide takes you through the evidence to gather for a first review. Use the [document guide](docs/CRA-DOCUMENTS.md#prepare-the-declaration-and-ce-marking) to assemble the private review package and generate a printable declaration.

## Look up a rule or source

Use the [regulatory source registry](docs/REGULATORY-SOURCES.md) for the legal text and official guidance.

Keep your product profile, case records and evidence in your own workspace. The toolkit reads those inputs locally and prepares a draft for the authorized person to review.

## Contributing

Run `npm run format` to format JavaScript with the pinned Prettier version. Before submitting a change, run `npm run format:check` and `npm test`. [Build and verify a skill release](docs/SKILL-RELEASE.md#build-and-verify-the-release).

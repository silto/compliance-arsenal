# Compliance Arsenal

Local tools and guidance for developers working through the EU Cyber Resilience Act.

## Start with what you need

- **A customer reported a possible security problem.** Start by recording what they saw and when, then contact the person who handles security for the product. [Follow the incident guide](docs/CRA-REPORTING.md#what-brings-you-here).
- **Someone asked us to delete their data.** Confirm who handles the request and what data is in scope. Use the same recipe to check that a restore keeps prior erasures in effect. [Follow the data erasure recipe](docs/DATA-ERASURE.md).
- **I want to find out what applies to my app.** Start with what the app does, who offers it and how customers get it. [Review the rules that may apply](docs/CRA-CATALOGUE.md).
- **I want to know what software reached users.** Check which build is available, which versions users still run, and what went into those builds. [Collect release evidence](docs/CRA-RELEASE-EVIDENCE.md).
- **I want people to be able to report a security flaw.** Set up a contact and decide how to check reports, get fixes to users, and communicate with the reporter. [Set up vulnerability handling](docs/CRA-VULNERABILITY-HANDLING.md).
- **I want to prepare or practice.** Learn who handles reports, what information to collect, and how to rehearse with a fictional incident. [Start with the reporting guide](docs/CRA-REPORTING.md#get-ready).
- **I want the agent in my project to recognize an incident during debugging.** Preview the project setup and choose where incident records should go. [Set up the product repository](docs/CRA-REPORTING.md#initialize-a-product-repository).

If you’re working with an agent, describe what happened or what you want to get done in your own words. For example, “A customer says their data changed without them doing anything. What should I do first?” The end-to-end walkthrough for preparing a product for CRA conformity is under development.

## Look up a rule or source

Use the [regulatory source registry](docs/REGULATORY-SOURCES.md) for the legal text and official guidance.

Keep your product profile, case records and evidence in your own workspace. The toolkit reads those inputs locally and prepares a draft for the authorized person to review.

## Contributing

Run `npm run format` to format the JavaScript source and tests with the pinned Prettier version. Before submitting a change, run `npm run format:check` and `npm test`.

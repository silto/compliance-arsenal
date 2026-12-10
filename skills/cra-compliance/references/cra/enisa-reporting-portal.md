# ENISA reporting portal walkthrough

For the person who reports a product security incident on behalf of their company. Based on ENISA’s November 2026 manual v1.3, the registration and submission guides, and glossary v1.6. Checked 2 December 2026. Use the label on your current screen and ENISA’s current instructions if the interface changes.

## Sign in and connect your company

Open the [Single Reporting Platform](https://portal.cra-srp.enisa.europa.eu). If you are preparing in advance, set up your own EU Login and second sign-in method. ENISA advises connecting your company to the reporting portal when a real report is needed. A rehearsal uses fictional records outside the portal.

| What the screen asks | What you do and why |
| --- | --- |
| **What User are you?** | Choose **Assigned Representative** if your company has authorized you to file. This is the person who reports on behalf of the company. **CSIRT Representative** is for staff of an official national cybersecurity incident response team. |
| Choose your designated national team | Select the team that coordinates for your company. For an EU manufacturer this generally follows the country where the company predominantly makes product-security decisions. The country where customers experienced the problem is a separate question asked later. Under Article 14(7) there are additional rules for unresolved or non-EU establishments. |
| EU Login | Sign in with your individual account and second sign-in method. Returning users proceed to the dashboard. For a first visit, complete the representative registration. |
| Legal agreement and personal details | Read the terms yourself. Review the name and email imported from your EU Login. Change an incorrect imported detail through EU Login. |
| Manufacturer details | Enter the legal name of the company responsible for the product. Use **Additional Information** for a short verified fact that helps identify the company, such as its registration number. The manual’s prose calls it optional, while its example screen marks it required. Follow the form you see. If the company’s existing primary representative invited you as a backup, follow the invitation. |
| Company association awaiting validation | The national team checks that you are linked to the company. ENISA says a primary representative can start filing while validation is pending. An invitation for a secondary representative requires a verified primary association. |

[ENISA registration walkthrough](https://www.enisa.europa.eu/topics/product-security/single-reporting-platform-srp/cra-srp-guidance-ar-user-registration) · [Official list of coordinating teams](https://www.enisa.europa.eu/topics/product-security/vulnerability-services/eu-incident-response-and-cyber-crisis-management/single-reporting-platform-srp/list-of-csirts-designated-as-coordinators) · [CRA Article 14(7)](https://eur-lex.europa.eu/eli/reg/2024/2847/2024-11-20/eng)

## Open the case and complete the early warning

From the dashboard, choose **Submit new notification**. Select the confirmed company and report type. The form changes based on whether you choose a severe incident or an actively exploited vulnerability. A severe incident involves serious actual or potential impact on product security under Article 14(5). An actively exploited vulnerability is a weakness in the product with reliable evidence of actual malicious use. Ask the person responsible to confirm the category if facts overlap or remain unclear.

| What the form needs | What to have ready |
| --- | --- |
| Case title and summary | A short title and factual description of what happened, the confirmed impact, and what you are doing. State important unknowns. Keep sensitive details in the appropriate restricted fields or approved private files. |
| Product name, version and category | Product name as distributed, the known affected version or build and the current product classification. **Default**, **Important** and **Critical** are CRA product categories. Incident severity is a different question. Check the product assessment before choosing a category. If exact versions or classification are unclear, record the gap and use the accepted form guidance for the facts you have. |
| Countries where the product is available | Select the EU countries where the affected product is known to have been made available. The dropdown for the coordinating national team earlier in the workflow answers a different question. |
| Awareness and occurrence | Put the time the company became aware in the awareness field. The event’s start time and when a tip first arrived belong to separate facts. Use UTC and explain an estimate where the portal requires a time you cannot establish exactly. |
| Suspected unlawful or malicious cause | For a severe incident, record whether you suspect an unlawful or malicious cause. The glossary documents an **Unknown** value. Record which facts support the answer without guessing a person or cause. |

Use the [ENISA field glossary](https://www.enisa.europa.eu/topics/product-security/single-reporting-platform-srp/cra-srp-glossary2) to resolve required, conditional and optional fields on the current form. Prepare and review promptly. In a real case, the human uses **Submit Early Warning** and checks the dashboard state and confirmation email or alert. **Save draft** records preparation. One submission normally reaches the coordinating team and ENISA.

## Follow up in the same case

| Screen | What you add |
| --- | --- |
| **72-hour Notification** | Open the existing case from the dashboard. Add the available assessment, affected scope, what the company has done, what users can do, and a specific reason for any requested confidential handling. A separate setting for particularly exceptional circumstances applies only in the exploited-vulnerability follow-up when supported by the legal conditions. See ENISA’s current guidance before using it. |
| **Final Report** | Reopen the case. For a severe incident, include detailed impact, likely cause, and mitigation in place or ongoing. For active exploitation, include severity and impact, available information about the actor, and what fix or other measure became available and when. Review the final report before submitting. |
| Dashboard and case timeline | After submission, keep the case reference, stage, timestamp, and dashboard state or confirmation privately. Check completed stages and outstanding authority requests. A draft can be visible only to its author, so keep a separate private handoff that an authorized backup can access. **Additional Notes** can travel with the notification. Put internal handoff notes in your company’s approved case record. |

Track the first two deadlines from awareness. For the final stage, track when the corrective or mitigating measure becomes available for an exploited vulnerability, or when the follow-up was submitted for a severe incident. The portal’s 72-hour display can differ from the legal clock. Keep user notification in the case as a separate task.

[ENISA submission walkthrough](https://www.enisa.europa.eu/topics/product-security/single-reporting-platform-srp/cra-srp-guidance-ar-notification-submission-and-update) · [ENISA manual v1.3, §§2–4](https://www.enisa.europa.eu/sites/default/files/2026-11/SRP%20-%20User%20Manual%20-%20ARs%20v1.3.pdf) · [ENISA FAQ, questions 25–26](https://www.enisa.europa.eu/topics/product-security/vulnerability-services/eu-incident-response-and-cyber-crisis-management/single-reporting-platform-srp/frequently-asked-questions)

## If the portal is unavailable

1. Note the failed attempt and time in your case record. Prepare the required report privately and check when the portal is available again.
2. If the national team needs to hear from you immediately, find your coordinating country in [ENISA’s official country directory](https://www.enisa.europa.eu/topics/product-security/vulnerability-services/eu-incident-response-and-cyber-crisis-management/single-reporting-platform-srp/list-of-csirts-designated-as-coordinators). Open that team’s contact page and use the current incident channel and any published CRA outage instructions. The country is the one you selected for the manufacturer, even if affected users are elsewhere. If the agent helps, it should give the verified contact and direct source link, and explain any country-specific conditions. Record who you contacted, when and the reference they gave you.
3. Submit the required notification through ENISA’s portal as soon as it returns and keep the portal confirmation with the direct contact record.

[ENISA FAQ, question 25](https://www.enisa.europa.eu/topics/product-security/vulnerability-services/eu-incident-response-and-cyber-crisis-management/single-reporting-platform-srp/frequently-asked-questions)

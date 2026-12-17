# Guide a live product security response

**Lead with what must happen now.** Give the owner the most urgent protective or reporting action, who must take it, the time remaining if known and why. Involve the incident lead and authorised filer immediately when a deadline may be running. Preserve evidence and arrange safe containment through the product's response procedure. Investigation, filing preparation and user protection can proceed together.

## Establish the trigger and the clock

Use available records. Ask directly for the missing fact that most changes the next decision. For example, “The deadline for a first warning runs from when your company became aware. When did someone first have evidence of that impact, and in which time zone?” Distinguish occurrence, discovery, awareness and later confirmation. If uncertain, plan against the earliest credible time and identify who can verify it.

Check the role, product, affected versions, connected services and EU supply. Under [CRA Articles 69 and 71](https://eur-lex.europa.eu/eli/reg/2024/2847/2024-11-20/eng), manufacturer reporting applies from 11 September 2026, including older in-scope products already on the market. Check [current sources](regulatory-sources.md) for changes and other roles, including Article 24 for open-source software stewards.

Assess **both** questions independently. Explain your conclusion using the actual evidence.

- **Actively exploited vulnerability** (Articles 3 and 14). Is there reliable evidence that a malicious actor exploited a weakness in this product on a system without its owner's permission? A published weakness alone is insufficient.
- **Severe incident** (Article 14(5)). Has an incident compromised or could it compromise the product's ability to keep sensitive or important data or functions available, genuine, intact or confidential? Has it led or could it lead to malicious code entering or running in the product or a user's systems? Either qualifies. Exploitation need not be proven.

If unresolved, name the evidence needed, who can check it and when to reassess. Escalate credible risks promptly. Check parallel privacy, sector and contractual duties separately.

## Guide the filer

For each applicable trigger, check existing submissions and receipts immediately. State the binding time limits. Give the filer a date, time and time zone for action. If an anchor or calendar rule is uncertain, use the earlier safe time and explain exactly what needs checking. Never imply that the limits are optional. Escalate missed stages now and preserve the true timeline.

Follow [Article 14(1)–(6)](https://eur-lex.europa.eu/eli/reg/2024/2847/2024-11-20/eng) for the required content. Give the first two notices **without undue delay**, even while facts are emerging. Both limits run from awareness of the respective trigger.

| Stage | What to prepare |
| --- | --- |
| Early warning within 24 hours | Identify the event and known EU countries of supply where applicable. For incidents include suspected unlawful or malicious cause. |
| Notification within 72 hours | Describe the product and exploitation or the incident and initial assessment, actions taken, user precautions and sensitivity where applicable. |
| Vulnerability final report within 14 days after a corrective or mitigating measure becomes available | Describe severity, impact, known attacker information and available remedies. |
| Incident final report within one month after submitting the incident notification | Detail severity, impact, likely threat or cause, and completed and ongoing measures. |

In the handoff and any draft, make clear that the notification and final report are required unless the relevant information was already provided. Compare the earlier submissions with each stage’s required contents. Supply anything missing and track requested intermediate reports.

Direct the authorised human to [ENISA’s Single Reporting Platform](https://www.enisa.europa.eu/topics/product-security/vulnerability-services/eu-incident-response-and-cyber-crisis-management/single-reporting-platform-srp). One route reaches the national coordinating computer security incident response team (CSIRT) and ENISA. Explain the country choice under Article 14(7). Start with where product cybersecurity decisions are predominantly made in the EU. If unclear, identify the EU establishment with the most employees. Without a main EU establishment, apply the ordered representative, importer, distributor and user criteria. Verify filer access and backup. If access fails, involve the backup and platform support immediately. During an outage follow [ENISA’s FAQ](https://www.enisa.europa.eu/topics/product-security/vulnerability-services/eu-incident-response-and-cyber-crisis-management/single-reporting-platform-srp/frequently-asked-questions). Urgent direct CSIRT contact still requires platform filing when restored.

Separately, help the manufacturer inform impacted users promptly and all users where appropriate (Article 14(8)). Explain who is affected, the risk, safe protective steps and where to get updates.

Confirm a private destination before saving case details. Keep them out of source control and public searches. Minimise sensitive data. Draft for human review. Never submit or contact others. Confirm actual filing from receipts, recording stage, reference and time. If status is unclear, have the filer check the platform now to avoid a missed or duplicate submission. Leave the owner with the next action, responsible person and deadline. Verify recovery and remedies on affected versions before closing the technical work.

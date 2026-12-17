# Prepare documents for the reviewed product

Use these outlines when applicable. Follow the [current legal text](regulatory-sources.md) and assessment procedure for the required contents. Complete what the evidence supports now. Adapt existing documents, link shared evidence once and identify differences by product, market and build. Keep unresolved fields in a clearly labelled private draft. Ask the owner in chat for decisions that prevent completion.

## Private technical file

Use Annex VII as the index. Link actual reports and records under each heading.

- **Product and purpose.** Identify versions, variants, necessary services and user instructions. Include hardware illustrations and marking where applicable.
- **How it works.** Show component interactions, development, production, monitoring and validation. Explain vulnerability intake, disclosure policy, evidence the contact works and secure update delivery. Include the inventory below.
- **Risks and support.** For each relevant risk explain who could be harmed, conditions, control, supporting test, remaining exposure and decision. Explain applicability across Annex I and how expected use and supplier support inform the support period.
- **Proof of conformity.** Identify standards or other specifications actually used, scope of any partial reliance and the solutions used elsewhere. Include test reports for both product security and vulnerability handling, limitations, and the issued declaration when available.

### Software bill of materials (SBOM)

Generate a commonly used machine-readable inventory such as CycloneDX or SPDX covering at least the top-level dependencies (Annex I, Part II, point 1). Prefer existing build tools. Identify the exact artifact, distinguish bundled components from build tools and external prerequisites, and reconcile names, versions and relationships with what ships. Validate the format and check the contents independently. Unknown dependencies must not appear as an empty dependency list. Label source-only coverage and explain how to verify the final package. Keep it private unless disclosure is required or chosen.

## Instructions for users

Write in the required market languages. Check the actual user journey against Annex II.

- **What you have.** Product identifier, purpose, functions, security properties, required environment and significant risks from use or foreseeable misuse.
- **Where to get help.** Manufacturer identity, postal and digital contact, available website, security reporting channel and disclosure policy.
- **How to use it safely.** Setup, everyday precautions, effects of changes on data, installing updates, applicable automatic update controls, safe removal and data deletion. Include integration instructions where relevant.
- **What support covers.** Security assistance and actual end date, including month and year. Explain where to obtain the declaration when applicable and the SBOM if shared.

## EU declaration of conformity — unsigned draft

Use the full Annex V structure and check Articles 13, 28 and Annex VIII. Fill verified facts. Reserve the conformity statement for the draft until substantiated and authorised.

1. Product type and unique identification — […]
2. Manufacturer or authorised representative — [name and address]
3. This declaration is issued under the sole responsibility of [provider].
4. Object — [precise product, versions and traceability]
5. The object described above conforms to [applicable Union harmonisation legislation].
6. Standards, common specifications or cybersecurity certifications relied on — […]
7. Where applicable, notified body name and number, procedure and certificate — […]
8. Additional information — […]. Signed for and on behalf of […]. Place and date of issue […]. Name, function and signature […].

Check the required translations and how the declaration accompanies the product. If using the simplified form, follow Annex VI and verify access to the full text. Check marking separately under Articles 29–30. For software, use the declaration or an easily accessible accompanying website when CE marking applies.

# Choose the private review destination

Reuse the approved location for the private review package and the separately reviewed customer drafts. For incident case storage, follow [reporting setup](../cra/reporting-setup.md).

1. Preview the saved or proposed document destination. If the project needs one, offer a private local folder or an existing restricted workspace. Confirm the exact location and access privately with the owner.
2. Apply the same previewed choice with approval. The packaged CLI saves `compliance/cra/document-destination.json` and adds a scoped Git ignore rule if needed. Verify the draft folders separately before writing. [Command arguments and examples](../cra/documents.md#preview-from-the-command-line)
3. For an external write, confirm the destination, access and intended audience before using an authorized connector. If access is unavailable, agree on a private manual handoff and have the owner verify delivery.

Changing the saved choice sends future drafts to the new destination. Keep references to earlier drafts and obtain separate approval for moving them. Use [signing and publication](../cra/signing-and-publication.md) for issue decisions.

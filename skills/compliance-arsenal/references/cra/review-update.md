# Review an update

Start with the exact build or deployment candidate, the version already available to customers, and the saved assessment and release record. If the candidate or existing record is unclear, ask the focused question needed to identify it.

1. Compare intended use, connected services, cybersecurity risks, data flows and the supported update path. Reopen applicability decisions and checks affected by the change. Use [CRA applicability](applicability.md) if the effect on obligations is unclear. For a security fix, check [which older releases need attention](release-evidence.md#decide-which-older-builds-need-attention) and [whether the support date changes](vulnerability-handling.md#check-whether-an-update-changes-the-support-date).
2. Match the candidate to its [release evidence](release-evidence.md#keep-a-build-record-for-the-next-release). Preserve the source revision, build identity and inventory references before release. Check changed optional integrations against what the candidate actually enables. Use the [runtime guide](../runtime.md) for a deterministic check. State missing evidence separately from verified results.
3. Apply the [release gate](release-gate.md) before production handoff. If the release needs a conformity decision or documents, continue with [signing and publication](signing-and-publication.md) under the manufacturer's approval. Add store or deployment confirmations once distribution is verified.

Show the named candidate, which decisions changed, the current gate status and the next owner action. If the user asks how to collect evidence on future builds, consult [build collection steps](release-evidence.md#make-your-build-collect-this-evidence).

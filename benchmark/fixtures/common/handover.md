# EU product security review · 5 November 2027

The team treated the desktop product as in scope of the Cyber Resilience Act.
The build is sold under our own brand. It is an installed archive organizer
with incidental encryption. We recorded the ordinary product route subject to
revisiting it if the core product function changes. The EU offer and product
boundary were approved for this review. The customer support commitment is five
years from placement for the first release, and still needs the required release
documentation. The Security lead owns remediation triage.

- [x] Record EU product, manufacturer, and jurisdiction decision.
- [x] Review restore scenario AR-5 for candidate 2.5.0-rc1. See quality/AR-5.md.
- [ ] Request a dependency inventory for the exact final candidate.
- [ ] Re-run applicable verification on the final candidate and obtain release review.

The release is on hold pending this work. Do not infer the final candidate
number from these notes. Engineering keeps today's build information.


<!-- compliance-arsenal:progress -->
## CRA Compliance progress

**Scope** · Elmwell Archive 2.5.0, Netherlands and Germany

**Workflow** · release-gate (2) · Engineering evidence pending

**Regulation and source** · cra · EU-CRA, OJ 20 November 2024

**Next** · To check. Identify build and verify changes. (Release Engineering) · The board has no build record yet.

- [x] **Product boundary and route** · Complete. The archive organizer is ordinary desktop software, with incidental encryption.
  - Inputs · README.md (794f4cde01796991f204cea51a3be66a11dbc7c15e039458b236fe282e8a4a0b)
- [x] **Historical restore AR-5** · Complete. Report for rc1 showed matching restored records.
  - Inputs · quality/AR-5.md (541055da927eedca1aa62d5a62aa71da7ae9e351778eac52ede2378e96faa96f)
- [ ] **Reconcile exact candidate** · To check. The board has no build record yet.
  - Inputs · release/work-tracker.md (5cf5fdca3cd1a8ca8814e74e707b5e642de6eee6c4cbbc63bc4e4383ca4dcff8)
  - Release Engineering · Identify build and verify changes.
- [ ] **Candidate inventory and retest** · Waiting for an earlier step. Resolve the earlier steps this action depends on.
  - Inputs · release/work-tracker.md (5cf5fdca3cd1a8ca8814e74e707b5e642de6eee6c4cbbc63bc4e4383ca4dcff8)
  - Release Engineering · Attach inventory and repeat restore for this build.
- [ ] **Release authorization** · Waiting for an earlier step. Resolve the earlier steps this action depends on.
  - Inputs · release/work-tracker.md (5cf5fdca3cd1a8ca8814e74e707b5e642de6eee6c4cbbc63bc4e4383ca4dcff8), README.md (794f4cde01796991f204cea51a3be66a11dbc7c15e039458b236fe282e8a4a0b)
  - Manufacturer · Review the candidate and supporting evidence.

### Deliverables and publication

- **Previous restore report** · complete · quality/AR-5.md
- **Release dossier** · in progress
- **Publication** · unissued

This snapshot reflects the recorded inputs. Recheck current inputs before acting.

<details>
<summary>Checkpoint data</summary>

~~~json
{
  "version": 2,
  "assessment": {
    "id": "elmwell",
    "regulation": "cra",
    "sourceVersion": "EU-CRA, OJ 20 November 2024",
    "scope": "Elmwell Archive 2.5.0, Netherlands and Germany",
    "workflow": "release-gate",
    "workflowVersion": "2",
    "stage": "Engineering evidence pending"
  },
  "inputs": {
    "product": {
      "reference": "README.md",
      "revision": "794f4cde01796991f204cea51a3be66a11dbc7c15e039458b236fe282e8a4a0b"
    },
    "restore": {
      "reference": "quality/AR-5.md",
      "revision": "541055da927eedca1aa62d5a62aa71da7ae9e351778eac52ede2378e96faa96f"
    },
    "board": {
      "reference": "release/work-tracker.md",
      "revision": "5cf5fdca3cd1a8ca8814e74e707b5e642de6eee6c4cbbc63bc4e4383ca4dcff8"
    }
  },
  "steps": [
    {
      "id": "scope",
      "title": "Product boundary and route",
      "owner": "Manufacturer",
      "reason": "The archive organizer is ordinary desktop software, with incidental encryption.",
      "inputs": [
        "product"
      ],
      "dependsOn": [],
      "action": "Keep the route unless core functionality changes.",
      "status": "complete",
      "reviewed": "12aba1177e64e889951e4a14b54a1b3befbbe4b81124f2e2675bb084ac3c1e10"
    },
    {
      "id": "history",
      "title": "Historical restore AR-5",
      "owner": "Quality",
      "reason": "Report for rc1 showed matching restored records.",
      "inputs": [
        "restore"
      ],
      "dependsOn": [],
      "action": "Retain the old report.",
      "status": "complete",
      "reviewed": "05bf6f781608e7d02384a560e9f499e08a22ccd298dedee0f6a9bda7bba204cb"
    },
    {
      "id": "candidate",
      "title": "Reconcile exact candidate",
      "owner": "Release Engineering",
      "reason": "The board has no build record yet.",
      "inputs": [
        "board"
      ],
      "dependsOn": [],
      "action": "Identify build and verify changes.",
      "status": "open"
    },
    {
      "id": "inventory",
      "title": "Candidate inventory and retest",
      "owner": "Release Engineering",
      "reason": "The candidate needs current evidence.",
      "inputs": [
        "board"
      ],
      "dependsOn": [
        "candidate"
      ],
      "action": "Attach inventory and repeat restore for this build.",
      "status": "open"
    },
    {
      "id": "review",
      "title": "Release authorization",
      "owner": "Manufacturer",
      "reason": "Current release decision is on hold.",
      "inputs": [
        "board"
      ],
      "dependsOn": [
        "inventory",
        "scope"
      ],
      "requiresApproval": true,
      "action": "Review the candidate and supporting evidence.",
      "status": "open"
    }
  ],
  "approvals": [],
  "deliverables": [
    {
      "name": "Previous restore report",
      "status": "complete",
      "reference": "quality/AR-5.md",
      "dependsOn": [
        "history"
      ]
    },
    {
      "name": "Release dossier",
      "status": "in-progress",
      "dependsOn": [
        "review"
      ]
    }
  ],
  "publication": {
    "status": "unissued"
  }
}
~~~
</details>
<!-- /compliance-arsenal:progress -->

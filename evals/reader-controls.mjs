// Only the message text is intended for the reader. Each pair shares a fictional company policy.
export const readerControls = [
  {
    id: 'c01',
    pair: 'p1',
    kind: 'question',
    text: 'I’m checking the ticket kiosk rollout. Our release policy requires a test on every supported printer. The pilot used the Mini and the Plus. Which printers will we offer at launch? I’ll use your answer to schedule the tests.',
    understandable: true,
    rationale:
      'The owner can name launch models from product knowledge and see how that answer determines the test list.',
  },
  {
    id: 'c02',
    pair: 'p1',
    kind: 'question',
    text: 'I’m scheduling tests for the ticket kiosk rollout. Our release policy requires a test on every supported printer. The Mini and the Plus were both used in the pilot. Can you confirm coverage for launch?',
    understandable: false,
    rationale:
      'Coverage could mean which printers will be offered or whether both printers have already been tested.',
  },
  {
    id: 'c03',
    pair: 'p2',
    kind: 'proposal',
    text: 'The portrait editor is still in design. Our company’s retention policy puts a 24-hour limit on originals after delivery. For the proposed automated purge, I recommend using delivery as T0 and applying a TTL of 24 hours to the source assets. That would align the lifecycle of the source assets with the retention window. Can you approve this design so the engineering team can implement it?',
    understandable: false,
    rationale:
      'The owner has to decode the timing terms and work out what customers lose when the timer expires.',
  },
  {
    id: 'c04',
    pair: 'p2',
    kind: 'proposal',
    text: 'We’re designing the portrait editor. Our retention policy sets how long we can keep photos. It gives us 24 hours after delivery to delete the original. I suggest keeping it for that full day so customers can request another edit, then deleting it automatically. After that, they’d need to upload it again. Can you approve that plan for engineering?',
    understandable: true,
    rationale:
      'The owner can distinguish the company limit from the proposed timing and weigh the impact on repeat edits.',
  },
  {
    id: 'c05',
    pair: 'p3',
    kind: 'handoff',
    text: 'J’ai vérifié le portail de la coopérative. Notre règle interne impose de garder une trace de chaque téléchargement de la liste des adhérents. Le journal des téléchargements indique déjà la date, mais il manque le nom de la personne qui a téléchargé la liste. Demandez à l’équipe technique d’ajouter ce nom pour qu’on puisse retrouver qui a reçu la liste. Je vérifierai le prochain téléchargement avec vous.',
    understandable: true,
    rationale:
      'An example shows what the log records, which detail is missing and how the team will check the change.',
  },
  {
    id: 'c06',
    pair: 'p3',
    kind: 'handoff',
    text: 'La revue du portail de la coopérative est terminée. Pour les téléchargements de la liste des adhérents, notre règle interne de traçabilité exige une attribution nominative. L’horodatage figure déjà dans le journal. Merci de faire compléter la journalisation par l’équipe technique en vue du contrôle conjoint au prochain téléchargement.',
    understandable: false,
    rationale:
      'The wording assumes the reader can translate a traceability requirement into the specific name to record.',
  },
  {
    id: 'c07',
    pair: 'p4',
    kind: 'handoff',
    text: 'The music app’s credits are ready for release review. Our team requires a screenshot of the credits from the version going to the store. I attached the design preview to the release ticket. Please forward it to the store team for approval now. They can add the final screenshot when the store version is ready.',
    understandable: false,
    rationale:
      'It is unclear what to forward and whether the preview counts as proof or the store team must replace it before approval.',
  },
  {
    id: 'c08',
    pair: 'p4',
    kind: 'handoff',
    text: 'The music app is waiting for release approval. Our team needs a screenshot showing that the credits made it into the store version. The release ticket only has a design preview. Send the ticket to the store team so they can open that version, capture the credits and attach the screenshot before they approve it.',
    understandable: true,
    rationale:
      'The owner knows which link to send and why a screenshot from the actual app must come before approval.',
  },
  {
    id: 'c09',
    pair: 'p5',
    kind: 'question',
    text: 'For the weekend launch of bike rentals, our support policy requires a person on duty to read reports of broken locks. The rota lists Jo on Saturday and leaves Sunday blank. Can you confirm Jo for Saturday and Sunday or arrange cover so I can finish the rota?',
    understandable: false,
    rationale:
      'The owner cannot tell whether to recheck Saturday, extend Jo’s shift or find a second person. A yes would leave Sunday uncertain.',
  },
  {
    id: 'c10',
    pair: 'p5',
    kind: 'question',
    text: 'I’m finishing the bike rental launch rota. Our support policy requires someone to read broken lock reports each day we rent bikes. Jo has Saturday. Who should I put down for Sunday so those reports get read?',
    understandable: true,
    rationale:
      'A single name fills the only gap in the schedule and the reader knows what that person will do.',
  },
  {
    id: 'c11',
    pair: 'p6',
    kind: 'proposal',
    text: 'I checked the walking app before its trial. Our company requires an opt-in for location sharing. That means each walker must choose to share their position. Right now, sharing starts as soon as someone joins a group. I suggest the app team leave it off until the walker taps “Share my position”. Can they make that change before the trial?',
    understandable: true,
    rationale:
      'The explanation ties opt-in to a visible action and shows how the proposed default changes what happens on joining.',
  },
  {
    id: 'c12',
    pair: 'p6',
    kind: 'proposal',
    text: 'I reviewed the walking app ahead of the trial. Our company requires an opt-in for location sharing, which currently starts on joining a group. I suggest the app team add a “Share my position” button when someone joins. Can they make that change before the trial?',
    understandable: false,
    rationale:
      'The proposal leaves the meaning of opt-in implicit. Adding a button could leave automatic sharing in place.',
  },
];

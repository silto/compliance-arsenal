import { compileSchema, loadRecord, readJson, validateRecord } from './validation.mjs';

const validateCatalogue = compileSchema('../schemas/cra-catalogue.json');
const validateAssessment = compileSchema('../schemas/cra-applicability.json');
const directory = new URL('../regulations/cra/', import.meta.url);
const sections = [
  { id: 'manufacturer', title: 'Manufacturer duties and essential cybersecurity requirements' },
  { id: 'conformity', title: 'Conformity assessment and documentation' },
  { id: 'transition-and-oversight', title: 'Transition, related roles and market oversight' },
];

function isAssessable({ kind }) {
  return kind === 'duty' || kind === 'document' || kind === 'route';
}

function indexCatalogue(catalogue) {
  const entries = new Map();
  function checkSource({ sourceId }, context) {
    if (!Object.hasOwn(catalogue.sources, sourceId)) {
      throw new Error(`${context} references an unknown catalogue source.`);
    }
  }

  for (const [id, timing] of Object.entries(catalogue.timing)) {
    checkSource(timing.reference, `Timing rule ${id}`);
  }
  for (const section of catalogue.sections) {
    for (const entry of section.entries) {
      if (entries.has(entry.id)) throw new Error(`Duplicate catalogue ID: ${entry.id}`);
      if (!Object.hasOwn(catalogue.timing, entry.timing)) {
        throw new Error(`${entry.id} references an unknown catalogue timing rule.`);
      }
      for (const reference of entry.references) checkSource(reference, entry.id);
      entries.set(entry.id, entry);
    }
  }
  return entries;
}

function indexDecisions(assessment, entries) {
  const decisions = new Map();
  for (const [index, decision] of assessment.decisions.entries()) {
    const position = `Applicability assessment decision ${index + 1}`;
    const entry = entries.get(decision.requirementId);
    if (!entry || !isAssessable(entry)) {
      throw new Error(`${position}: expected a known duty, document item or conformity route.`);
    }
    if (decisions.has(entry.id))
      throw new Error(`${position}: duplicate decision for ${entry.id}.`);
    if (decision.approval?.date > assessment.asOf) {
      throw new Error(`${position}: approval date is later than the assessment date.`);
    }
    const { requirementId, ...details } = decision;
    decisions.set(requirementId, details);
  }
  return decisions;
}

export function loadCatalogue({ section, assessmentFile } = {}) {
  const manifest = readJson(new URL('manifest.json', directory), 'Catalogue manifest');
  const catalogue = validateRecord(
    {
      ...manifest,
      sections: sections.map((entry) => ({
        ...entry,
        entries: readJson(new URL(`${entry.id}.json`, directory), entry.title),
      })),
    },
    'Catalogue',
    validateCatalogue,
  );
  const entries = indexCatalogue(catalogue);
  if (section !== undefined) {
    catalogue.sections = catalogue.sections.filter(({ id }) => id === section);
    if (!catalogue.sections.length) {
      throw new Error(`Choose a catalogue section: ${sections.map(({ id }) => id).join(', ')}.`);
    }
  }
  if (assessmentFile === undefined) return catalogue;

  const assessment = loadRecord(assessmentFile, 'Applicability assessment', validateAssessment);
  const decisions = indexDecisions(assessment, entries);
  return {
    ...catalogue,
    assessment: { productId: assessment.productId, asOf: assessment.asOf },
    sections: catalogue.sections.map((entry) => ({
      ...entry,
      entries: entry.entries.map((requirement) => {
        if (!isAssessable(requirement)) return requirement;
        const applicability = decisions.get(requirement.id) ?? { status: 'unresolved' };
        return { ...requirement, applicability };
      }),
    })),
  };
}

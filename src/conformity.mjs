import { createHash } from 'node:crypto';
import { copyFileSync, mkdirSync, realpathSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, posix, resolve } from 'node:path';
import { compileSchema, loadRecord, verifyArtifact } from './validation.mjs';

const validateConformity = compileSchema('../schemas/cra-conformity.json');
const officialSource = 'https://eur-lex.europa.eu/eli/reg/2024/2847/oj/eng';
const officialArtwork =
  'https://single-market-economy.ec.europa.eu/single-market/goods/ce-marking_en#how-to-reproduce-the-ce-mark';
const cra = 'Regulation (EU) 2024/2847 (OJ L, 2024/2847, 20.11.2024)';

const fileIssues = {
  missing: 'The file could not be found.',
  'not-regular-file': 'The path must name an individual file.',
  'hash-mismatch': 'The file differs from its recorded SHA-256 fingerprint.',
  unavailable: 'The file could not be read.',
  empty: 'The file is empty.',
};

function stableJson(value) {
  if (Array.isArray(value)) return `[${value.map(stableJson).join(',')}]`;
  if (value !== null && typeof value === 'object') {
    const fields = Object.keys(value).sort();
    return `{${fields.map((key) => `${JSON.stringify(key)}:${stableJson(value[key])}`).join(',')}}`;
  }
  return JSON.stringify(value);
}

function reviewFingerprint(record) {
  const { approval, signedDeclaration, publication, ...review } = record;
  return createHash('sha256').update(stableJson(review)).digest('hex');
}

function requireDistinct(items, key, label) {
  const identifiers = items.map((item) => item[key]);
  if (new Set(identifiers).size !== identifiers.length) {
    throw new Error(`Each ${label} must have a distinct ${key}.`);
  }
}

function checkPublicUrl(value) {
  if (!value) return false;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && url.username === '' && url.password === '';
  } catch {
    return false;
  }
}

function inspectRecord(record, directory) {
  const { product, applicability, technicalFile, releases, userInformation, declaration } = record;
  requireDistinct(releases, 'id', 'release');
  requireDistinct(record.blockers, 'id', 'blocker');
  requireDistinct(userInformation, 'language', 'user information file');
  requireDistinct(declaration.translations ?? [], 'language', 'declaration translation');
  const files = [];
  const blockers = [...record.blockers];

  function block(id, description, nextAction) {
    blockers.push({ id, description, nextAction });
  }

  function inspectFile(label, evidence) {
    let status = verifyArtifact(directory, evidence, 'conformity record directory');
    if (status === 'verified') {
      const file = statSync(resolve(directory, evidence.path), { throwIfNoEntry: false });
      if (!file) status = 'missing';
      else if (file.size === 0) status = 'empty';
    }
    files.push({ label, path: evidence.path, sha256: evidence.sha256, status });
    if (status !== 'verified') {
      block(
        label,
        fileIssues[status],
        'Find the correct reviewed file before updating its fingerprint.',
      );
    }
  }

  if (applicability.status === 'unresolved') {
    block(
      'applicability',
      'CRA applicability remains unresolved.',
      'Review the product and its market dates.',
    );
  }
  if (applicability.route !== 'module-a') {
    block(
      'assessment-route',
      'This workflow requires a confirmed Module A assessment route.',
      'Review the product classification and follow the route it requires.',
    );
  }
  if (technicalFile) {
    inspectFile('Technical file', technicalFile);
  } else {
    block(
      'technical-file',
      'The technical file has not been supplied.',
      'Prepare the Annex VII technical file.',
    );
  }
  for (const [index, evidence] of (record.technicalEvidence ?? []).entries()) {
    inspectFile(`Technical evidence ${index + 1}`, evidence);
  }
  if (userInformation.length === 0) {
    block(
      'user-information',
      'User information has not been supplied.',
      'Prepare the Annex II information.',
    );
  }
  for (const info of userInformation) {
    inspectFile(`User information (${info.language})`, info);
  }
  if (releases.length === 0) {
    block(
      'release-records',
      'No release is identified.',
      'List the builds or deployments the assessment covers.',
    );
  }
  for (const release of releases) {
    if (release.inventoryStatus !== 'complete') {
      block(
        `inventory-${release.id}`,
        `Dependency inventory for ${release.id} is ${release.inventoryStatus}.`,
        'Finish the inventory review for this release, including at least its top-level dependencies.',
      );
    }
    for (const [index, inventory] of release.inventories.entries()) {
      inspectFile(`Inventory ${release.id} (${index + 1})`, inventory);
    }
  }

  const translations = new Map(
    (declaration.translations ?? []).map((item) => [item.language, item]),
  );
  for (const translation of translations.values()) {
    inspectFile(`Full declaration translation (${translation.language})`, translation.full);
    if (translation.simplified) {
      inspectFile(
        `Simplified declaration translation (${translation.language})`,
        translation.simplified,
      );
    }
  }
  for (const language of declaration.requiredLanguages ?? ['en']) {
    if (language === 'en') continue;
    const translation = translations.get(language);
    const needsSimplified = declaration.accompanies === 'simplified';
    if (!translation || (needsSimplified && !translation.simplified)) {
      block(
        `declaration-${language}`,
        `The required declaration text is missing for ${language}.`,
        'Provide the reviewed translation for the full declaration and for the simplified text if selected.',
      );
    }
  }
  if (
    (declaration.accompanies === 'simplified' || declaration.fullDeclarationUrl) &&
    !checkPublicUrl(declaration.fullDeclarationUrl)
  ) {
    block(
      'full-declaration-url',
      'An exact HTTPS address is needed for the full declaration.',
      'Record the address users will open.',
    );
  }
  if (declaration.cePlacement === 'website' && !checkPublicUrl(declaration.ceWebsiteUrl)) {
    block(
      'ce-website',
      'An exact HTTPS address is needed for the CE marking.',
      'Choose an accessible page accompanying the product.',
    );
  }

  const reviewSha256 = reviewFingerprint(record);
  const reviewIssues = [];
  const { approval, signedDeclaration, publication } = record;
  const wasApproved = approval?.reviewSha256 === reviewSha256;
  if (approval && !wasApproved) {
    reviewIssues.push(
      'The manufacturer reviewed a different revision. Ask for review of this package.',
    );
  }
  if (signedDeclaration) {
    const matchesReview = signedDeclaration.reviewSha256 === reviewSha256;
    const afterReview = wasApproved && signedDeclaration.date >= approval.date;
    if (!matchesReview || !afterReview) {
      reviewIssues.push(
        'The signed copy does not identify this approved review with a valid issue date.',
      );
    } else {
      inspectFile('Human-signed full declaration', signedDeclaration.file);
    }
  }
  const foundSignature = files.some(
    (file) => file.label === 'Human-signed full declaration' && file.status === 'verified',
  );
  if (publication) {
    const matchesSignature =
      foundSignature && publication.signedSha256 === signedDeclaration.file.sha256;
    const datesInOrder =
      matchesSignature &&
      publication.approvedOn >= signedDeclaration.date &&
      publication.date >= publication.approvedOn;
    if (publication.reviewSha256 !== reviewSha256 || !matchesSignature || !datesInOrder) {
      reviewIssues.push(
        'The publication receipt does not identify this approved and signed package.',
      );
    } else {
      inspectFile('Human-recorded CE publication receipt', publication.receipt);
    }
  }
  const foundPublication = files.some(
    (file) => file.label === 'Human-recorded CE publication receipt' && file.status === 'verified',
  );

  let status = 'blocked';
  if (blockers.length === 0) {
    if (applicability.status === 'preparing-early') status = 'prepared-early';
    else if (!wasApproved) status = 'awaiting-manufacturer-review';
    else if (!foundSignature) status = 'ready-for-signature';
    else if (!foundPublication) status = 'signed-record-verified';
    else status = 'publication-recorded';
  }
  return {
    product,
    status,
    reviewSha256,
    applicability,
    releases,
    files,
    blockers,
    reviewIssues,
    nextAction: {
      blocked: blockers[0]?.nextAction,
      'prepared-early':
        'Review and retain the final unsigned declaration and evidence package. Revisit applicability before any formal issue.',
      'awaiting-manufacturer-review':
        'Ask the manufacturer to review the product, requirements and evidence. Record their decision if they approve.',
      'ready-for-signature':
        'The authorized person completes and signs the approved declaration outside the toolkit.',
      'signed-record-verified':
        'Review and authorize the customer materials and CE publication separately. Record the receipt after verifying publication.',
      'publication-recorded':
        'Keep the recorded signed declaration, customer materials and publication receipt with this review.',
    }[status],
  };
}

const htmlEntities = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const htmlText = (value) =>
  String(value).replace(/[&<>"']/g, (character) => htmlEntities[character]);
const markdownText = (value) =>
  htmlText(value)
    .replace(/[\\`*_{}\[\]()#|!]/g, '\\$&')
    .replace(/\r?\n/g, ' ');
const packageLink = (path) =>
  `inputs/${posix
    .normalize(path)
    .split('/')
    .map((part) => encodeURIComponent(part).replace(/[()]/g, (c) => (c === '(' ? '%28' : '%29')))
    .join('/')}`;

function htmlDocument(title, content) {
  return `<!doctype html>
<html lang="en"><meta charset="utf-8"><title>${title}</title>
<style>
body { max-width: 46rem; margin: 2rem auto; padding: 0 1rem; font: 16px/1.5 system-ui, sans-serif; color: #141414; }
section { break-inside: avoid; }
.notice { border: 2px solid currentColor; padding: .6rem; }
@media print {
  body { margin: 0; padding: 0; font-size: 11pt; }
  .hide-on-print { display: none; }
}
</style>
<main><h1>${title}</h1>
${content}
</main></html>
`;
}

function renderDeclaration(record, report) {
  const { product, manufacturer, declaration } = record;
  const { name, type, identification } = product;
  const representative = manufacturer.representative;
  const declarationReady = report.status === 'ready-for-signature';
  const preparedEarly = report.status === 'prepared-early';
  const hasSignatureFields = declarationReady || preparedEarly;
  const paragraph = (label, value) => `<p><strong>${label}</strong> ${htmlText(value)}</p>`;
  const legislation = [cra, ...(declaration.otherLegislation ?? [])];
  const specifications = declaration.specifications;
  const list = (items) => `<ul>${items.map((item) => `<li>${htmlText(item)}</li>`).join('')}</ul>`;
  let notice =
    'Review copy in English. Do not sign or publish this copy. Use the conformity report for the current status.';
  if (declarationReady) {
    notice =
      'Unsigned English form. Review the required languages and the software CE placement before signing.';
  }
  if (preparedEarly) {
    notice =
      'Unsigned and unissued. Keep this preparation copy private and leave the issue and signature fields blank.';
  }
  const signature = hasSignatureFields
    ? `<section><h2>Signed for and on behalf of</h2>
<p>${htmlText(manufacturer.name)}</p>
<p>Place and date of issue __________________________________________</p>
<p>Name and function ______________________________________________</p>
<p>Signature ______________________________________________________</p>
</section>`
    : '';

  return htmlDocument(
    hasSignatureFields ? 'EU Declaration of Conformity' : 'Draft EU Declaration of Conformity',
    `<p class="notice${declarationReady ? ' hide-on-print' : ''}">${notice}</p>
${declaration.reference ? paragraph('Declaration reference', declaration.reference) : ''}
${paragraph('Product name and type', `${name} — ${type}`)}
${paragraph('Product identification', identification)}
${paragraph('Manufacturer', `${manufacturer.name} — ${manufacturer.address}`)}
${representative ? paragraph('Authorized representative', `${representative.name} — ${representative.address}`) : ''}
<p>The manufacturer issues this declaration under its sole responsibility.</p>
<p>${hasSignatureFields ? '' : '<strong>Proposed statement.</strong> '}The product identified above conforms to the following Union harmonisation legislation.</p>
${list(legislation)}
<h2>Standards, common specifications or cybersecurity certification</h2>
${specifications.length ? list(specifications) : '<p>No references declared.</p>'}
${paragraph('Conformity assessment', 'Internal control (Module A).')}
${signature}`,
  );
}

function simplifiedDraft(record, report) {
  const { declaration, manufacturer, product } = record;
  const url = declaration.fullDeclarationUrl;
  const location = checkPublicUrl(url)
    ? `<a href="${htmlText(new URL(url).href)}">${htmlText(url)}</a>`
    : '[Exact address of the full declaration pending]';
  const signed = ['signed-record-verified', 'publication-recorded'].includes(report.status);
  const notice = signed
    ? 'English print form. Confirm the customer URL and obtain publication approval before use.'
    : 'English review copy. Use the approved wording with the verified full declaration.';
  return htmlDocument(
    'Simplified EU Declaration of Conformity',
    `<p class="notice${signed ? ' hide-on-print' : ''}">${notice}</p>
<p>${htmlText(manufacturer.name)} declares that ${htmlText(product.name)} (${htmlText(product.type)}; ${htmlText(product.identification)}) complies with Regulation (EU) 2024/2847.</p>
<p>Full EU declaration of conformity: ${location}</p>`,
  );
}

function renderTechnicalIndex(record, report) {
  const lines = [
    '# Technical documentation index — Annex VII',
    '',
    `Product: ${markdownText(record.product.name)} (${markdownText(record.product.id)})`,
    '',
    `Release identification: ${markdownText(record.product.identification)}`,
    '',
    `Assessment status: ${report.status}`,
    '',
    `[CRA Annex VII](${officialSource}#anx_VII)`,
    '',
    ...record.releases.map(
      (release) =>
        `- Release ${release.id}: ${markdownText(release.description)}. Inventory: ${release.inventoryStatus}.`,
    ),
    '',
    '## Materials included',
    '',
  ];
  for (const file of report.files) {
    const location =
      file.status === 'verified'
        ? `[${markdownText(file.label)}](${packageLink(file.path)})`
        : `${markdownText(file.label)} (${file.status})`;
    lines.push(`- ${location}`);
  }
  lines.push(
    '',
    'The source materials retain their original wording. Check any references to separately retained evidence before handing a package to a reviewer.',
    '',
    '[Annex V declaration form](annex-v-en.html) · [Review and sign-off checklist](README.md)',
    '',
  );
  return lines.join('\n');
}

function renderReview(record, report) {
  const { declaration } = record;
  const preparingEarly = report.applicability.status === 'preparing-early';
  const ceLocation =
    declaration.cePlacement === 'website'
      ? `the accompanying website (${declaration.ceWebsiteUrl ?? 'address pending'})`
      : 'the full signed EU declaration';
  const userInformationReady =
    record.userInformation.length > 0 &&
    !report.files.some(
      (file) => file.label.startsWith('User information') && file.status !== 'verified',
    );
  const hasReviewed = [
    'ready-for-signature',
    'signed-record-verified',
    'publication-recorded',
  ].includes(report.status);
  const hasSigned = ['signed-record-verified', 'publication-recorded'].includes(report.status);
  const checked = (result) => (result ? 'x' : ' ');
  const lines = [
    '# Product conformity review',
    '',
    `Product: ${markdownText(record.product.name)}`,
    '',
    `Review fingerprint: \`${report.reviewSha256}\``,
    '',
    `Assessment status: ${report.status}`,
    '',
    markdownText(record.applicability.rationale),
    '',
    `Next action: ${markdownText(report.nextAction)}`,
    '',
    '## Checklist',
    '',
    `- [${checked(report.blockers.length === 0)}] Assemble and verify the review evidence. [Technical documentation index](annex-vii.md)`,
    `- [${checked(userInformationReady)}] Retain the supplied user information with the evidence. Review the wording and required languages before publication.`,
  ];
  if (preparingEarly) {
    lines.push(
      `- [${checked(report.status === 'prepared-early')}] Generate the full unsigned Annex V form for the completed preparation review.`,
      `- [${checked(report.retainedEarly)}] Have the manufacturer review the finished preparation package and retain the unsigned declaration, user information and final evidence dossier in the maintained private location.`,
      `- [${checked(record.earlyHandoff)}] Record who will handle ongoing reporting and security maintenance and when to review applicability again.`,
    );
  } else {
    lines.push(
      `- [${checked(hasReviewed)}] The manufacturer records approval for this exact review fingerprint.`,
      `- [${checked(hasSigned)}] An authorized person completes the place, issue date, name and role and signs the full declaration outside the toolkit. For CE placement on the declaration, incorporate the mark in the document before signing. Retain the signed file and record its fingerprint.`,
      `- [${checked(report.status === 'publication-recorded')}] The manufacturer separately authorizes the user materials and CE marking, then verifies and records publication for the exact release.`,
    );
  }
  lines.push('');
  if (report.blockers.length || report.reviewIssues.length) {
    lines.push('## Items to resolve', '');
    for (const blocker of report.blockers) {
      lines.push(`- ${markdownText(blocker.description)} ${markdownText(blocker.nextAction)}`);
    }
    for (const issue of report.reviewIssues) lines.push(`- ${markdownText(issue)}`);
    lines.push('');
  }
  if (hasReviewed) {
    const { name, role, date } = record.approval;
    lines.push(
      `Manufacturer review recorded by ${markdownText(name)} (${markdownText(role)}) on ${date}.`,
      '',
    );
  }
  if (hasSigned) {
    const { name, role, place, date } = record.signedDeclaration;
    lines.push(
      `Human signature attested for ${markdownText(name)} (${markdownText(role)}), ${markdownText(place)}, ${date}.`,
      '',
    );
  }
  if (report.status === 'publication-recorded') {
    const { approvedBy, approvedOn, date } = record.publication;
    lines.push(
      `Publication authorized by ${markdownText(approvedBy)} on ${approvedOn} and recorded for ${date}.`,
      '',
    );
  }
  if (preparingEarly) {
    lines.push(
      '## Finish early preparation',
      '',
      'When the status is `prepared-early`, open the [full Annex V form](annex-v-en.html) in a browser. Keep the HTML or save a PDF from the print dialog. Preserve the unsigned and unissued notice and leave the issue and signature fields blank. Format any reviewed translations for the same private use, with the notice in the language of the form.',
      '',
      'Keep the final evidence dossier and user information with the declaration. Continue applicable incident reporting, vulnerability handling and release evidence maintenance.',
      '',
      'Recheck the law, product and release before any formal issue. When it is due, use a fresh applicable conformity review for manufacturer approval, authorized signature and separate authorization for publication and CE marking.',
      '',
    );
    if (record.earlyHandoff) {
      lines.push(
        `Maintenance and reporting owner · ${markdownText(record.earlyHandoff.owner)}`,
        '',
        `Applicability review trigger · ${markdownText(record.earlyHandoff.trigger)}`,
        '',
      );
    }
    if (report.retainedEarly) {
      lines.push(
        `Internal manufacturer review recorded by ${markdownText(record.approval.name)} on ${record.approval.date}.`,
        '',
      );
    }
    for (const translation of declaration.translations ?? []) {
      if (
        report.files.some(
          ({ path, status }) => path === translation.full.path && status === 'verified',
        )
      ) {
        lines.push(
          `- [Supplied full declaration · ${markdownText(translation.language)}](${packageLink(translation.full.path)})`,
        );
      }
    }
    return lines.join('\n');
  }
  lines.push(
    '## Declaration and CE marking',
    '',
    'The generated declaration forms are in English. Use translations accepted in each Member State where you supply the product.',
    '',
    '- [Full declaration form — Annex V](annex-v-en.html)',
  );
  if (declaration.accompanies === 'simplified') {
    lines.push(
      '- [Simplified declaration — Annex VI](annex-vi-en.html). Check that its address opens the exact signed full declaration.',
    );
  }
  lines.push(
    `- When applicable, place the official CE marking on ${markdownText(ceLocation)} before placing the product on the market. If you choose a website, verify that users can reach the relevant section easily and directly.`,
    `- Use the official CE artwork and follow the sizing and proportions guidance. [European Commission CE marking artwork](${officialArtwork}).`,
    '- Confirm any other applicable legislation that provides for CE marking and confirm the declaration covers it.',
    '- Retain the signed declaration and technical documentation for at least ten years from market placement or the support period, whichever is longer.',
    '',
    'A verified file fingerprint shows that the retained bytes match the record. The manufacturer reviews the evidence, determines conformity, attests to the signature and confirms publication.',
    '',
    `[CRA Article 28 and CE marking rules](${officialSource}#art_28) · [Annexes V to VIII](${officialSource}#anx_V)`,
    '',
  );
  return lines.join('\n');
}

function exportPackage(output, directory, record, report) {
  // A new directory keeps a previous review intact and restricts access to these drafts.
  try {
    mkdirSync(output, { mode: 0o700 });
  } catch (error) {
    if (error.code === 'EEXIST') {
      throw new Error('The review output already exists. Choose a new private directory.');
    }
    if (error.code === 'ENOENT') {
      throw new Error(
        'The review output parent does not exist. Choose an existing private parent.',
      );
    }
    throw error;
  }
  try {
    const inputs = join(output, 'inputs');
    mkdirSync(inputs, { mode: 0o700 });
    const inputsRoot = realpathSync(inputs);
    for (const file of report.files) {
      if (file.status !== 'verified') continue;
      const target = join(inputsRoot, file.path);
      mkdirSync(dirname(target), { mode: 0o700, recursive: true });
      copyFileSync(resolve(directory, file.path), target);
      if (verifyArtifact(inputsRoot, file, 'private package') !== 'verified') {
        throw new Error('An input changed while copying. Recheck the evidence before exporting.');
      }
    }
    const write = (filename, content) =>
      writeFileSync(join(output, filename), content, { mode: 0o600, flag: 'wx' });
    write('annex-vii.md', renderTechnicalIndex(record, report));
    write('annex-v-en.html', renderDeclaration(record, report));
    if (record.declaration.accompanies === 'simplified') {
      write('annex-vi-en.html', simplifiedDraft(record, report));
    }
    write('source-record.json', `${JSON.stringify(record, null, 2)}\n`);
    write('review.json', `${JSON.stringify(report, null, 2)}\n`);
    write('README.md', renderReview(record, report));
  } catch (error) {
    rmSync(output, { recursive: true, force: true });
    throw error;
  }
}

export function checkConformity(recordFile, output, { retainEarly } = {}) {
  const record = loadRecord(recordFile, 'Conformity record', validateConformity);
  const directory = realpathSync(dirname(resolve(recordFile)));
  const report = inspectRecord(record, directory);
  if (retainEarly) {
    if (
      !output ||
      report.status !== 'prepared-early' ||
      record.signedDeclaration ||
      record.publication
    )
      throw new Error(
        'Retain only a complete early-preparation package without formal issue records.',
      );
    if (record.approval?.reviewSha256 !== report.reviewSha256)
      throw new Error('An internal manufacturer approval for this exact review is required.');
    if (!record.earlyHandoff)
      throw new Error(
        'Record the maintenance owner and future applicability trigger before retaining.',
      );
    report.retainedEarly = true;
    report.nextAction =
      'Keep the retained dossier private and unissued. Follow the recorded handoff.';
  }
  if (output) exportPackage(output, directory, record, report);
  return report;
}

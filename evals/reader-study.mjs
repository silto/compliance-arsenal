import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readerControls } from './reader-controls.mjs';

// Each participant sees only one version of each fictional situation.
// Keep the facilitator's mapping out of the participant files.
export function studyForm(form) {
  if (!['A', 'B'].includes(form)) throw new Error('Choose form A or B.');
  const pairs = new Set(readerControls.map((item) => item.pair));
  return Array.from(pairs, (pair) => {
    const variants = readerControls.filter((item) => item.pair === pair);
    if (variants.length !== 2 || variants[0].understandable === variants[1].understandable)
      throw new Error('Expected one contrast per pair.');
    return variants[form === 'A' ? 0 : 1];
  });
}

const escapeText = (text) =>
  text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');

export function worksheet(form) {
  const items = studyForm(form);
  const questions = [
    'Where does the work stand? What problem is the team trying to prevent?',
    'What would you say or do next? Who should take the next step?',
    'What would that change or settle? What would you still need to ask?',
  ];
  return `<!doctype html>
<html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; form-action 'none'">
<title>First read · Form ${form}</title>
<style>
*{box-sizing:border-box}body{margin:auto;max-width:740px;padding:4vw 20px;font:17px/1.5 system-ui;color:#172e35;background:#f4f4ed}
article{border-top:3px solid #006655;margin-top:3em;padding-top:1.2em;break-after:page}
b{color:#006655;font:700 13px/1.3 system-ui;letter-spacing:.13em;text-transform:uppercase}
h1{font:500 42px/1.1 Georgia,serif;margin:.3em 0}
blockquote{margin:1em 0;padding:1.3em;background:white;border-left:3px solid #ebad5b;white-space:pre-wrap}
label{display:block;font-weight:600;margin:1.3em 0 .4em}
[contenteditable]{background:white;padding:.7em;border:1px solid #91a6a6;min-height:5em;white-space:pre-wrap;overflow-wrap:anywhere}
[contenteditable]:focus{outline:2px solid #006655}
@media print{body{padding:0;font-size:11pt;background:white}article{margin-top:1em}article:last-child{break-after:auto}}
</style>
<main><b>Reader study · Form ${form}</b><h1>What would you do next?</h1>
<p>Imagine you own each product. Read each message once. Answer in your own words, in either French or English. “I can’t tell” is useful. Skip any language you don’t read comfortably.</p>
<p>Type in the boxes or print the pages. Nothing is sent or saved by this page. Print to PDF before closing if you want to keep your answers.</p>
${items
  .map(
    (
      { text },
      index,
    ) => `<article><b>Message ${index + 1} / ${items.length}</b><blockquote>${escapeText(text)}</blockquote>
${questions.map((q, i) => `<label id="q${index}-${i}">${q}</label><div role="textbox" aria-multiline="true" aria-labelledby="q${index}-${i}" contenteditable="plaintext-only"></div>`).join('')}</article>`,
  )
  .join('')}
</main></html>`;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [form, path] = process.argv.slice(2);
  writeFileSync(path, worksheet(form), { flag: 'wx', mode: 0o600 });
}

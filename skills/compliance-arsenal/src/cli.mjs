import { parseArgs } from 'node:util';
import { loadCatalogue } from './catalogue.mjs';
import { checkCase } from './check.mjs';
import { checkConformity } from './conformity.mjs';
import { configureDocumentDestination, initializeProject } from './initialization.mjs';
import { readProgress, saveProgress } from './progress.mjs';
import { checkRelease } from './release.mjs';
import { renderReport } from './report.mjs';
import { loadInputs } from './validation.mjs';

const usage = [
  'Usage: node src/cli.mjs <check|report> --profile <file> --case <file>',
  '       node src/cli.mjs init --repo <repo-root> [--apply]',
  '         [--guide-path <repo-relative-markdown-file>]',
  '         [--case-storage <local|external>] [--case-destination <reference>] [--case-connector <name>]',
  '       node src/cli.mjs catalogue [--section <id>] [--assessment <file>]',
  '       node src/cli.mjs release-check --record <file>',
  '       node src/cli.mjs conformity --record <file> [--output <new-private-directory> [--retain-early]]',
  '       node src/cli.mjs document-destination --repo <repo-root> [--apply]',
  '         [--storage <local|external> --destination <folder-or-reference>] [--connector <name>]',
  '       node src/cli.mjs progress-read --record <markdown> [--observed <json-file|->]',
  '       node src/cli.mjs progress-save --record <markdown> --state <json-file|-> --revision <revision>',
].join('\n');
const [command, ...args] = process.argv.slice(2);

function main() {
  if (command === '--help' || command === '-h') {
    process.stdout.write(`${usage}\n`);
    return;
  }
  if (command === 'init') {
    const { values, tokens } = parseArgs({
      args,
      options: {
        repo: { type: 'string' },
        apply: { type: 'boolean' },
        'guide-path': { type: 'string' },
        'case-storage': { type: 'string' },
        'case-destination': { type: 'string' },
        'case-connector': { type: 'string' },
      },
      tokens: true,
    });
    if (!values.repo || tokens.length !== Object.keys(values).length) throw new Error(usage);
    process.stdout.write(JSON.stringify(initializeProject(values), null, 2) + '\n');
    return;
  }
  if (command === 'document-destination') {
    const { values, tokens } = parseArgs({
      args,
      options: {
        repo: { type: 'string' },
        apply: { type: 'boolean' },
        storage: { type: 'string' },
        destination: { type: 'string' },
        connector: { type: 'string' },
      },
      tokens: true,
    });
    if (!values.repo || tokens.length !== Object.keys(values).length) throw new Error(usage);
    process.stdout.write(JSON.stringify(configureDocumentDestination(values), null, 2) + '\n');
    return;
  }
  if (command === 'catalogue') {
    const { values, tokens } = parseArgs({
      args,
      options: { section: { type: 'string' }, assessment: { type: 'string' } },
      tokens: true,
    });
    if (tokens.length !== Object.keys(values).length) throw new Error(usage);
    const catalogue = loadCatalogue({ section: values.section, assessmentFile: values.assessment });
    process.stdout.write(JSON.stringify(catalogue, null, 2) + '\n');
    return;
  }
  if (command === 'release-check') {
    const { values, tokens } = parseArgs({
      args,
      options: { record: { type: 'string' } },
      tokens: true,
    });
    if (!values.record || tokens.length !== 1) throw new Error(usage);
    const result = checkRelease(values.record);
    process.stdout.write(JSON.stringify(result, null, 2) + '\n');
    if (result.status !== 'passed') process.exitCode = 1;
    return;
  }
  if (command === 'conformity') {
    const { values, tokens } = parseArgs({
      args,
      options: {
        record: { type: 'string' },
        output: { type: 'string' },
        'retain-early': { type: 'boolean' },
      },
      tokens: true,
    });
    if (!values.record || tokens.length !== Object.keys(values).length) throw new Error(usage);
    if (values['retain-early'] && !values.output) throw new Error(usage);
    const result = checkConformity(values.record, values.output, {
      retainEarly: values['retain-early'],
    });
    process.stdout.write(JSON.stringify(result, null, 2) + '\n');
    if (result.status === 'blocked') process.exitCode = 1;
    return;
  }
  if (command === 'progress-read' || command === 'progress-save') {
    const options =
      command === 'progress-read'
        ? { record: { type: 'string' }, observed: { type: 'string' } }
        : { record: { type: 'string' }, state: { type: 'string' }, revision: { type: 'string' } };
    const { values, tokens } = parseArgs({ args, options, tokens: true });
    if (!values.record || tokens.length !== Object.keys(values).length) throw new Error(usage);
    if (command === 'progress-save' && (!values.state || !values.revision)) throw new Error(usage);
    const result =
      command === 'progress-read'
        ? readProgress(values.record, values.observed)
        : saveProgress(values.record, values.state, values.revision);
    process.stdout.write(JSON.stringify(result, null, 2) + '\n');
    return;
  }
  if (command !== 'check' && command !== 'report') throw new Error(usage);
  const { values, tokens } = parseArgs({
    args,
    options: { profile: { type: 'string' }, case: { type: 'string' } },
    tokens: true,
  });
  if (!values.profile || !values.case || tokens.length !== 2) throw new Error(usage);

  const result = checkCase(loadInputs(values.profile, values.case));
  const output =
    command === 'check' ? `${JSON.stringify(result, null, 2)}\n` : renderReport(result);
  process.stdout.write(output);
}

try {
  main();
} catch (error) {
  let label = 'CRA reporting';
  if (command === 'catalogue') label = 'CRA catalogue';
  if (command === 'release-check') label = 'Release evidence';
  if (command === 'conformity') label = 'Conformity review';
  if (command === 'document-destination') label = 'Document destination';
  if (command === 'progress-read' || command === 'progress-save') label = 'Project progress';
  process.stderr.write(`${label}: ${error.message}\n`);
  process.exitCode = 1;
}

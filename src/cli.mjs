import { parseArgs } from 'node:util';
import { loadCatalogue } from './catalogue.mjs';
import { checkCase, checkIntake } from './check.mjs';
import { checkConformity } from './conformity.mjs';
import { configureDocumentDestination, initializeProject } from './initialization.mjs';
import { planRequirements } from './coverage.mjs';
import { readProgress, saveProgress } from './progress.mjs';
import { checkRelease } from './release.mjs';
import { renderReport } from './report.mjs';
import { loadInputs, loadIntake } from './validation.mjs';

const usage = [
  'Usage: node src/cli.mjs <check|report> --profile <file> --case <file>',
  '       node src/cli.mjs intake --case <file|-> --as-of <utc-timestamp>',
  '       node src/cli.mjs init --repo <repo-root> [--apply]',
  '         [--guide-path <repo-relative-markdown-file>]',
  '         [--case-storage <local|external>] [--case-destination <reference>] [--case-connector <name>]',
  '       node src/cli.mjs catalogue [--section <id>] [--assessment <file>]',
  '       node src/cli.mjs release-check --record <file>',
  '       node src/cli.mjs conformity --record <file> [--output <new-private-directory> [--retain-early]]',
  '       node src/cli.mjs document-destination --repo <repo-root> [--apply]',
  '         [--storage <local|external> --destination <folder-or-reference>] [--connector <name>]',
  '       node src/cli.mjs progress-read --record <markdown> [--observed <json-file|->]',
  '         [--view summary|inputs|facts|queue|next|step|coverage|impact|handoff|full] [--step <id>] [--offset <n>]',
  '         [--release <file> --conformity <file>] [--emergency]',
  '       node src/cli.mjs progress-plan [--view summary|full] [--route unresolved|module-a|module-b-c|module-h|certificate]',
  '       node src/cli.mjs progress-save --record <markdown> (--state <json-file|-> | --patch <json-file|->) --revision <revision> [--seed [--route <id>]]',
].join('\n');
const [command, ...args] = process.argv.slice(2);

function main() {
  if (command === '--help' || command === '-h') {
    process.stdout.write(`${usage}\n`);
    return;
  }
  if (command === 'intake') {
    const { values, tokens } = parseArgs({
      args,
      options: { case: { type: 'string' }, 'as-of': { type: 'string' } },
      tokens: true,
    });
    if (!values.case || !values['as-of'] || tokens.length !== 2) throw new Error(usage);
    process.stdout.write(
      JSON.stringify(checkIntake(loadIntake(values.case, values['as-of'])), null, 2) + '\n',
    );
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
  if (command?.startsWith('progress-')) {
    const string = { type: 'string' };
    const flag = { type: 'boolean' };
    const commands = {
      'progress-plan': { route: string, view: string },
      'progress-read': {
        record: string,
        observed: string,
        view: string,
        step: string,
        offset: string,
        release: string,
        conformity: string,
        emergency: flag,
      },
      'progress-save': {
        record: string,
        state: string,
        patch: string,
        revision: string,
        seed: flag,
        route: string,
      },
    };
    if (!Object.hasOwn(commands, command)) throw new Error(usage);
    const { values, tokens } = parseArgs({ args, options: commands[command], tokens: true });
    if (
      tokens.length !== Object.keys(values).length ||
      (command !== 'progress-plan' && !values.record)
    )
      throw new Error(usage);
    let result;
    if (command === 'progress-read') {
      if ((values.view === 'step') !== Boolean(values.step)) throw new Error(usage);
      if (values.offset !== undefined && (values.view !== 'queue' || !/^\d+$/.test(values.offset)))
        throw new Error(usage);
      result = readProgress(values.record, values.observed, { view: 'summary', ...values });
    } else if (command === 'progress-plan') {
      if (![undefined, 'summary', 'full'].includes(values.view)) throw new Error(usage);
      const plan = planRequirements(values.route);
      result = values.view === 'full' ? plan : { ...plan, steps: plan.steps.map((s) => s.id) };
    } else {
      if (
        !values.revision ||
        Boolean(values.state) === Boolean(values.patch) ||
        (values.route && !values.seed)
      )
        throw new Error(usage);
      result = saveProgress(values.record, values.patch ?? values.state, values.revision, values);
    }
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
  if (command?.startsWith('progress-')) label = 'Project progress';
  process.stderr.write(`${label}: ${error.message}\n`);
  process.exitCode = 1;
}

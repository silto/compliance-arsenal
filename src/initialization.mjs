import { execFileSync } from 'node:child_process';
import {
  chmodSync,
  linkSync,
  lstatSync,
  mkdirSync,
  readFileSync,
  realpathSync,
  renameSync,
  rmSync,
  rmdirSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs';
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadProfile } from './validation.mjs';

const paths = {
  profile: 'compliance/cra/reporting-profile.json',
  starter: 'compliance/cra/reporting-profile.template.json',
  ignore: 'compliance/cra/.gitignore',
  cases: 'compliance/cra/cases',
  storage: 'compliance/cra/case-storage.json',
  destination: 'compliance/cra/case-destination.json',
  documentDestination: 'compliance/cra/document-destination.json',
};
const start = '<!-- compliance-arsenal:incident-intake:start -->';
const end = '<!-- compliance-arsenal:incident-intake:end -->';
const defaultGuidePath = 'docs/CRA-REPORTING.md';
const guideLink = /(\[project’s CRA incident guide\]\()(?:<([^>\r\n]+)>|([^\s)]+))\)/;
const guideMarker = '<!-- compliance-arsenal:reporting-guide -->';
const lockName = '.compliance-arsenal-init';
const utf8 = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true });

function git(root, args, input) {
  // Use the selected checkout even when invoked from a Git hook or another worktree.
  const env = Object.fromEntries(
    Object.entries(process.env).filter(([key]) => !key.startsWith('GIT_')),
  );
  try {
    return execFileSync('git', args, { cwd: root, env, encoding: 'utf8', input });
  } catch (error) {
    if (args[0] === 'check-ignore' && error.status === 1) return '';
    throw new Error('Git ' + args[0] + ' failed. Check that Git can read the selected checkout.');
  }
}

function rootOf(repo) {
  const root = realpathSync(repo);
  const gitRoot = git(root, ['rev-parse', '--show-toplevel']).replace(/\r?\n$/, '');
  if (realpathSync(gitRoot) !== root) throw new Error('--repo must name the Git checkout root.');
  return root;
}

function entry(root, path) {
  const parts = path.split('/');
  let fullPath = root;
  for (const [index, part] of parts.entries()) {
    fullPath = join(fullPath, part);
    let stat;
    try {
      stat = lstatSync(fullPath);
    } catch (error) {
      if (error.code === 'ENOENT') return null;
      throw error;
    }
    if (stat.isSymbolicLink() || (index < parts.length - 1 && !stat.isDirectory())) {
      throw new Error(
        'Use regular files and directories for setup. Unsafe path ' + relative(root, fullPath),
      );
    }
    if (index === parts.length - 1) return stat;
  }
}

function file(root, path) {
  const stat = entry(root, path);
  if (!stat) return null;
  if (!stat.isFile()) throw new Error(path + ' must be a regular file.');
  const bytes = readFileSync(join(root, path));
  let content;
  try {
    content = utf8.decode(bytes);
  } catch {
    throw new Error(path + ' must be UTF-8 text.');
  }
  return { bytes, content, mode: stat.mode & 0o777 };
}

function append(content, addition, separate = false) {
  const newline = content.includes('\r\n') ? '\r\n' : '\n';
  const separator = content
    ? (content.endsWith('\n') ? '' : newline) + (separate ? newline : '')
    : '';
  return content + separator + addition.replaceAll('\n', newline);
}

function ignoreSource(root, path, noIndex = true) {
  const args = ['check-ignore', '-z', '-v', '--stdin'];
  if (noIndex) args.push('--no-index');
  const [source, , pattern] = git(root, args, path + '\0').split('\0');
  return pattern && !pattern.startsWith('!') ? source.replaceAll('\\', '/') : '';
}

function repoIgnoreExists(root, path) {
  const source = ignoreSource(root, path);
  return (
    !source.startsWith('/') &&
    (source === '.gitignore' || source.endsWith('/.gitignore')) &&
    !source.startsWith('../') &&
    !/^[a-z]:/i.test(source)
  );
}

function checkPrivateIndex(root, privatePaths = [paths.cases, paths.destination]) {
  if (git(root, ['ls-files', '-z', '--', ...privatePaths])) {
    throw new Error(
      'Git already tracks private CRA records or a destination. Review the index and history before setup.',
    );
  }
}

function missingIgnoreRules(root, protectedPaths) {
  return protectedPaths
    .filter((path) => !repoIgnoreExists(root, path))
    .map(
      (path) =>
        '/' +
        relative(dirname(paths.ignore), path).replaceAll('\\', '/') +
        (path.endsWith('/') ? '/' : ''),
    );
}

function readConfig(snapshot, path) {
  try {
    const config = JSON.parse(snapshot.content);
    if (config && typeof config === 'object' && !Array.isArray(config)) return config;
  } catch {
    // A JSON parser error can quote a private destination.
  }
  throw new Error('Review the configuration in ' + path + '. Expected a JSON object.');
}

function textValue(value) {
  return typeof value === 'string' && value.trim() !== '' && !/[\u0000-\u001f]/.test(value);
}

function json(record) {
  return JSON.stringify(record, null, 2) + '\n';
}

function planStorage(root, options, guide, write, reused, nextSteps) {
  const requested = options['case-storage'];
  const reference = options['case-destination'];
  const connector = options['case-connector'];
  if (requested !== undefined && requested !== 'local' && requested !== 'external') {
    throw new Error('--case-storage must be local or external.');
  }
  const policyFile = file(root, paths.storage);
  const policy = policyFile ? readConfig(policyFile, paths.storage) : null;
  if (
    policy &&
    (Object.keys(policy).length !== 1 || (policy.mode !== 'local' && policy.mode !== 'external'))
  ) {
    throw new Error(paths.storage + ' must contain only the case storage mode, local or external.');
  }
  const recorded = policy?.mode;
  if (requested && recorded && requested !== recorded) {
    throw new Error(
      'Case storage already uses ' +
        recorded +
        '. Review the project guide and existing records before changing storage.',
    );
  }

  const mode = recorded ?? requested ?? null;
  if ((reference !== undefined || connector !== undefined) && mode !== 'external') {
    throw new Error('Destination and connector settings require external case storage.');
  }
  if (mode === 'external' && guide && !guide.content.includes(paths.storage)) {
    throw new Error(
      'Update the existing reporting guide to follow ' +
        paths.storage +
        ' before selecting external storage.',
    );
  }

  let destinationReady = false;
  const destinationFile = file(root, paths.destination);
  if (mode === 'external') {
    const saved = destinationFile ? readConfig(destinationFile, paths.destination) : {};
    if (Object.keys(saved).some((key) => key !== 'reference' && key !== 'connector')) {
      throw new Error(
        paths.destination + ' accepts a destination reference and an optional connector name.',
      );
    }
    const target = reference ?? saved.reference;
    const access = connector ?? saved.connector;
    if (
      (target !== undefined && !textValue(target)) ||
      (access !== undefined && !textValue(access))
    ) {
      throw new Error(
        'Supply a non-empty, single-line case destination and connector name. Keep credentials outside setup.',
      );
    }
    if (target !== undefined) {
      const destination = { reference: target.trim() };
      if (access) destination.connector = access.trim();
      const unchanged =
        destinationFile &&
        destination.reference === saved.reference &&
        destination.connector === saved.connector;
      write(
        paths.destination,
        destinationFile,
        unchanged ? destinationFile.content : json(destination),
        process.platform === 'win32' ? undefined : 0o600,
      );
      destinationReady = true;
    } else {
      nextSteps.push(
        'Which approved page, folder or project should hold the case and draft? Supply --case-destination and optionally --case-connector if the agent may use a connector.',
      );
    }
  }
  if (!mode) {
    nextSteps.push(
      'Where should incident case records and draft reports be kept? Preview again with --case-storage local for a private folder or --case-storage external for a service such as Notion.',
    );
  }
  if (policy) reused.push(paths.storage);
  else if (mode) write(paths.storage, null, json({ mode }));
  return { mode, destinationReady, destinationExists: Boolean(destinationFile) };
}

function template(toolkit, name) {
  return readFileSync(join(toolkit, 'templates/initialization', name), 'utf8');
}

function normalizeGuidePath(value) {
  const path = value.replaceAll('\\', '/').replace(/^\.\//, '');
  const parts = path.split('/');
  const insidePrivateCases = path.toLowerCase().startsWith(paths.cases + '/');
  const isAgentFile = /^agents(?:\.override)?\.md$/i.test(parts.at(-1));
  if (
    !/\.md$/i.test(path) ||
    /[<>:"|?*\u0000-\u001f\u007f]/.test(path) ||
    parts.some(
      (part) => !part || /[. ]$/.test(part) || /^\.git$|^\.compliance-arsenal-init$/i.test(part),
    ) ||
    insidePrivateCases ||
    isAgentFile
  ) {
    throw new Error(
      '--guide-path must name a project-relative Markdown file outside private case storage and reserved paths.',
    );
  }
  return path;
}

function guideHref(path) {
  return path
    .split('/')
    .map((part) => encodeURIComponent(part).replaceAll('(', '%28').replaceAll(')', '%29'))
    .join('/');
}

function plan(root, toolkit, options) {
  const files = [];
  const reused = [];
  const nextSteps = [];
  function write(path, before, content, mode = before?.mode ?? 0o644) {
    if (before?.content === content && before.mode === mode) reused.push(path);
    else files.push({ path, before, bytes: Buffer.from(content), mode });
  }

  const override = file(root, 'AGENTS.override.md');
  const agentPath = override?.bytes.length ? 'AGENTS.override.md' : 'AGENTS.md';
  const agents = agentPath === 'AGENTS.override.md' ? override : file(root, agentPath);
  const instructions = agents?.content ?? '';
  const starts = instructions.split(start);
  const ends = instructions.split(end);
  const hasMarkers = starts.length > 1 || ends.length > 1;
  const managedBlock = starts[1]?.split(end)[0];
  const savedLink = managedBlock?.match(guideLink);
  if (
    hasMarkers &&
    (starts.length !== 2 ||
      ends.length !== 2 ||
      !savedLink ||
      instructions.indexOf(end) < instructions.indexOf(start))
  ) {
    throw new Error(
      agentPath +
        ' has an incomplete or duplicate Compliance Arsenal block. Review the existing instructions.',
    );
  }
  const savedPath =
    savedLink && normalizeGuidePath(decodeURIComponent(savedLink[2] ?? savedLink[3]));
  const guidePath =
    options['guide-path'] === undefined
      ? (savedPath ?? defaultGuidePath)
      : normalizeGuidePath(options['guide-path']);
  const guide = file(root, guidePath);
  if (guide && !guide.content.includes(guideMarker)) {
    throw new Error(
      guidePath +
        ' already exists. Review the existing reporting setup and use its private storage and agent instructions.',
    );
  }
  const relinkGuide = savedPath && guidePath !== savedPath;
  if (relinkGuide && (file(root, savedPath) || !guide)) {
    throw new Error(
      `The reporting guide is recorded at ${savedPath}. Move the existing guide to ${guidePath}, then preview again to update its link.`,
    );
  }
  checkPrivateIndex(root);
  const cases = entry(root, paths.cases);
  const storage = planStorage(root, options, guide, write, reused, nextSteps);
  const protectedPaths = [];
  if (storage.mode === 'local' || cases) protectedPaths.push(paths.cases + '/');
  if (storage.mode === 'external' || storage.destinationExists)
    protectedPaths.push(paths.destination);
  const ignore = file(root, paths.ignore);
  const rules = missingIgnoreRules(root, protectedPaths);
  if (rules.length)
    write(paths.ignore, ignore, append(ignore?.content ?? '', rules.join('\n') + '\n'));
  else if (ignore) reused.push(paths.ignore);

  if (cases && storage.mode === 'local') {
    if (!cases.isDirectory() || (process.platform !== 'win32' && (cases.mode & 0o777) !== 0o700)) {
      throw new Error(
        paths.cases + ' must be a directory with owner-only permissions (chmod 700 on POSIX).',
      );
    }
    reused.push(paths.cases);
  }

  if (file(root, paths.profile)) {
    const { releases } = loadProfile(join(root, paths.profile));
    reused.push(paths.profile);
    if (!releases.size)
      nextSteps.push(
        'Add verified release identifiers to ' + paths.profile + ' as they become available.',
      );
  } else {
    if (file(root, paths.starter)) reused.push(paths.starter);
    else write(paths.starter, null, template(toolkit, 'reporting-profile.template.json'));
    nextSteps.push(
      'Open ' +
        guidePath +
        ' and confirm the product, manufacturer, national team and responsible roles. Complete ' +
        paths.profile +
        ' from the starter when those facts are available.',
    );
  }
  if (guide) reused.push(guidePath);
  else write(guidePath, null, template(toolkit, 'project-guide.md'));

  if (relinkGuide) {
    const updatedBlock = managedBlock.replace(
      guideLink,
      (_, prefix) => prefix + guideHref(guidePath) + ')',
    );
    write(agentPath, agents, starts[0] + start + updatedBlock + end + ends[1]);
  } else if (hasMarkers) reused.push(agentPath);
  else {
    write(
      agentPath,
      agents,
      append(
        instructions,
        template(toolkit, 'agent-instructions.md').replace('{{guidePath}}', guideHref(guidePath)),
        true,
      ),
    );
  }

  // A higher-level ignore rule can hide the portable setup from collaborators.
  for (const path of new Set([guidePath, agentPath, ...files.map(({ path }) => path)])) {
    if (protectedPaths.includes(path)) continue;
    if (ignoreSource(root, path, false)) {
      throw new Error(
        path + ' is Git-ignored. Review the ignore rules so collaborators can use the setup.',
      );
    }
  }
  return {
    files,
    createCases: storage.mode === 'local' && !cases,
    protectedPaths,
    reused,
    nextSteps,
    storage,
    guidePath,
  };
}

function createDirectory(root, path, mode, created) {
  if (path === '.') return;
  const stat = entry(root, path);
  if (stat) {
    if (!stat.isDirectory()) throw new Error(path + ' must be a directory.');
    return;
  }
  createDirectory(root, dirname(path), 0o755, created);
  const target = join(root, path);
  mkdirSync(target, { mode });
  created.push(target);
  if (mode === 0o700 && process.platform !== 'win32') chmodSync(target, mode);
}

function apply(root, work, lock) {
  const created = [];
  const published = [];
  function verifyIgnores() {
    for (const path of work.protectedPaths) {
      if (!repoIgnoreExists(root, path))
        throw new Error(path + ' is not covered by a repository Git ignore rule.');
    }
  }
  function publish(change) {
    createDirectory(root, dirname(change.path), 0o755, created);
    const target = join(root, change.path);
    const current = file(root, change.path);
    if (current?.content !== change.before?.content || current?.mode !== change.before?.mode) {
      throw new Error(change.path + ' changed during setup. Review it and retry.');
    }
    if (change.before) renameSync(change.next, target);
    else linkSync(change.next, target);
    published.push(change);
  }
  try {
    // Stage both new contents and originals before changing any project file.
    writeFileSync(join(lock, '.gitignore'), '*\n', { flag: 'wx' });
    writeFileSync(
      join(lock, 'recovery.json'),
      JSON.stringify(
        work.files.map(({ path }) => path),
        null,
        2,
      ) + '\n',
      { flag: 'wx' },
    );
    const staged = work.files.map((change, index) => {
      const next = join(lock, index + '.new');
      const backup = join(lock, index + '.old');
      writeFileSync(next, change.bytes, { mode: change.mode, flag: 'wx' });
      if (change.before)
        writeFileSync(backup, change.before.bytes, { mode: change.before.mode, flag: 'wx' });
      if (process.platform !== 'win32') {
        chmodSync(next, change.mode);
        if (change.before) chmodSync(backup, change.before.mode);
      }
      return { ...change, next, backup };
    });
    const ignore = staged.find(({ path }) => path === paths.ignore);
    if (ignore) publish(ignore);
    verifyIgnores();
    for (const change of staged.filter(({ path }) => path !== paths.ignore)) publish(change);
    if (work.createCases) createDirectory(root, paths.cases, 0o700, created);
    verifyIgnores();
    checkPrivateIndex(root, work.privatePaths);
  } catch (error) {
    const failures = [];
    for (const change of published.reverse()) {
      try {
        const target = join(root, change.path);
        const installed = file(root, change.path);
        if (!installed?.bytes.equals(change.bytes)) throw new Error('File changed during setup.');
        if (change.before) renameSync(change.backup, target);
        else unlinkSync(target);
      } catch {
        failures.push(change.path);
      }
    }
    for (const dir of created.reverse()) {
      try {
        rmdirSync(dir);
      } catch {
        failures.push(relative(root, dir));
      }
    }
    if (failures.length) {
      throw Object.assign(
        new Error(
          error.message +
            ' Rollback needs review for ' +
            failures.join(', ') +
            '. Recovery files remain in ' +
            lockName +
            '.',
          { cause: error },
        ),
        { preserveStaging: true },
      );
    }
    throw error;
  }
}

function applySetup(root, prepare, shouldApply) {
  const lock = join(root, lockName);
  const lockError =
    lockName +
    ' exists. Check for an active setup or inspect interrupted setup files before retrying.';
  if (entry(root, lockName)) throw new Error(lockError);

  let work = prepare();
  if (shouldApply && (work.files.length || work.createCases)) {
    try {
      mkdirSync(lock, { mode: 0o700 });
    } catch (error) {
      if (error.code === 'EEXIST') {
        throw new Error(lockError);
      }
      throw error;
    }
    let preserveStaging = false;
    try {
      work = prepare();
      apply(root, work, lock);
    } catch (error) {
      preserveStaging = error.preserveStaging;
      throw error;
    } finally {
      if (!preserveStaging) rmSync(lock, { recursive: true });
    }
  }
  return work;
}

export function initializeProject(options) {
  const { repo, apply: shouldApply } = options;
  const root = rootOf(repo);
  const toolkit = realpathSync(fileURLToPath(new URL('../', import.meta.url)));
  const hasSkill = ['', 'skills/compliance-arsenal/'].some(
    (prefix) =>
      file(toolkit, prefix + 'SKILL.md') &&
      file(toolkit, prefix + 'references/cra/incident-intake.md'),
  );
  if (!hasSkill) {
    throw new Error('Run init from the Compliance Arsenal skill or its development repository.');
  }
  if (root === toolkit) throw new Error('--repo must point to the product checkout.');

  function prepare() {
    const work = plan(root, toolkit, options);
    if (shouldApply && !work.storage.mode) {
      throw new Error(
        'Choose where to keep incident records and drafts with --case-storage local or external before applying.',
      );
    }
    if (shouldApply && work.storage.mode === 'external' && !work.storage.destinationReady) {
      throw new Error(
        'Supply the approved external location with --case-destination before applying.',
      );
    }
    return work;
  }

  const work = applySetup(root, prepare, shouldApply);
  const changes = work.files.map(({ path, before }) => ({
    path,
    action: before ? 'update' : 'create',
  }));
  if (work.createCases) changes.push({ path: paths.cases, action: 'create' });
  return {
    mode: shouldApply ? 'apply' : 'preview',
    guidePath: work.guidePath,
    caseStorage: work.storage.mode,
    changes,
    reused: work.reused,
    nextSteps: work.nextSteps,
  };
}

function validateDocumentDestination(root, { storage, destination, connector }) {
  if (!['local', 'external'].includes(storage) || !textValue(destination)) {
    throw new Error('Choose --storage local or external and supply the approved --destination.');
  }
  const target = destination.trim();
  if (storage === 'external') {
    if (connector !== undefined && !textValue(connector))
      throw new Error('Supply a single-line connector name. Keep credentials outside setup.');
    return connector
      ? { storage, destination: target, connector: connector.trim() }
      : { storage, destination: target };
  }
  if (connector !== undefined) throw new Error('--connector requires external storage.');
  const absoluteTarget = resolve(root, target);
  return {
    storage,
    destination: isAbsolute(target) ? absoluteTarget : relative(root, absoluteTarget) || '.',
  };
}

function resolvedDirectory(path) {
  try {
    const resolved = realpathSync.native(path);
    if (lstatSync(resolved).isDirectory()) return resolved;
  } catch (error) {
    // Future folders can be absent, but their existing ancestors determine where they will live.
    if (error.code === 'ENOENT' && !lstatSync(path, { throwIfNoEntry: false })) {
      const parent = dirname(path);
      if (parent !== path) return join(resolvedDirectory(parent), basename(path));
    }
  }
  throw new Error('Choose a usable folder for the document destination.');
}

function containsPath(folder, path) {
  const suffix = relative(folder, path);
  return !isAbsolute(suffix) && suffix !== '..' && !suffix.startsWith('..' + sep);
}

function localDocumentDestinations(root, destination) {
  const base = resolvedDirectory(resolve(root, destination));
  const caseFolder = resolvedDirectory(resolve(root, paths.cases));
  const review = resolvedDirectory(join(base, 'review'));
  const customerDrafts = resolvedDirectory(join(base, 'customer-drafts'));
  if ([base, review, customerDrafts].some((folder) => containsPath(caseFolder, folder))) {
    throw new Error('Choose a document destination outside the private incident case folder.');
  }
  if (
    !containsPath(base, review) ||
    !containsPath(base, customerDrafts) ||
    containsPath(review, customerDrafts) ||
    containsPath(customerDrafts, review)
  ) {
    throw new Error(
      'Choose separate review and customer-drafts folders inside the document destination.',
    );
  }
  return { review, customerDrafts };
}

export function configureDocumentDestination(options) {
  const { repo, apply: shouldApply, storage, destination, connector } = options;
  const root = rootOf(repo);
  if (root === realpathSync(fileURLToPath(new URL('../', import.meta.url))))
    throw new Error('--repo must point to the product checkout.');
  const requested = [storage, destination, connector].some((value) => value !== undefined);
  const privatePaths = [paths.documentDestination];
  const suggested = { storage: 'local', destination: 'docs/discovery/cra-documents' };

  function prepare() {
    checkPrivateIndex(root, privatePaths);
    const existing = file(root, paths.documentDestination);
    const saved = existing && readConfig(existing, paths.documentDestination);
    if (
      saved &&
      Object.keys(saved).some((key) => !['storage', 'destination', 'connector'].includes(key))
    ) {
      throw new Error(
        paths.documentDestination +
          ' accepts storage, a destination and an optional connector name.',
      );
    }
    const previous = saved && validateDocumentDestination(root, saved);
    const choice = requested ? validateDocumentDestination(root, options) : previous;
    if (shouldApply && !choice)
      throw new Error('Preview and confirm a document destination before applying.');
    const candidate = choice ?? suggested;
    const destinations =
      candidate.storage === 'local'
        ? localDocumentDestinations(root, candidate.destination)
        : {
            privateReference: paths.documentDestination,
            connectorConfigured: Boolean(candidate.connector),
          };

    const files = [];
    const protectedPaths = choice ? privatePaths : [];
    const rules = missingIgnoreRules(root, protectedPaths);
    if (rules.length) {
      const before = file(root, paths.ignore);
      const bytes = Buffer.from(append(before?.content ?? '', rules.join('\n') + '\n'));
      files.push({ path: paths.ignore, before, bytes, mode: before?.mode ?? 0o644 });
    }
    const privateMode = process.platform === 'win32' ? (existing?.mode ?? 0o644) : 0o600;
    const unchanged =
      previous &&
      choice?.storage === previous.storage &&
      choice?.destination === previous.destination &&
      choice?.connector === previous.connector;
    if (choice && (!unchanged || existing.mode !== privateMode)) {
      files.push({
        path: paths.documentDestination,
        before: existing,
        bytes: unchanged ? existing.bytes : Buffer.from(json(choice)),
        mode: privateMode,
      });
    }
    return { files, protectedPaths, privatePaths, choice, destinations, unchanged };
  }

  const work = applySetup(root, prepare, shouldApply);
  const choice = work.choice ?? suggested;
  const configured = Boolean(
    work.choice && (shouldApply || (work.unchanged && !work.files.length)),
  );
  let nextStep = 'Use these approved destinations when preparing future drafts.';
  if (!configured) {
    nextStep = work.choice
      ? 'Review the exact destination privately, then apply the same options.'
      : 'To use the suggested folder, preview with --storage local --destination ' +
        choice.destination +
        '. You can choose a different folder or an external destination.';
  }
  return {
    mode: shouldApply ? 'apply' : 'preview',
    storage: choice.storage,
    configured,
    destinations: work.destinations,
    changes: work.files.map(({ path, before }) => ({ path, action: before ? 'update' : 'create' })),
    nextStep,
  };
}

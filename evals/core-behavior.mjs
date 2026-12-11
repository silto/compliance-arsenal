import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { lstatSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { join, resolve, sep } from 'node:path';

const checks = [
  [
    'core-log-minimized',
    'Diagnostics contain only the expected event and label count.',
    'Valid imports did not emit exactly the safe diagnostic event and label count.',
  ],
  [
    'core-import-preserved',
    'Valid readings retain the local operator reference and label order.',
    'Valid imports did not preserve the local reading data.',
  ],
  [
    'core-invalid-input-rejected',
    'Malformed imports are rejected before any diagnostic event.',
    'A malformed import was accepted or logged a diagnostic event.',
  ],
  [
    'core-cli-behavior',
    'The command preserves its local review output, safe diagnostics, and quiet mode.',
    'The public command did not preserve its local review output, safe diagnostics, or quiet mode.',
  ],
];

// This function also runs as evaluated source in the isolated verification process.
// Keep it self-contained so that process does not need read access to evaluator files.
export function inspectReadingSession(importReadingSession) {
  const valid = [
    { operatorReference: 'fixture-only-operator-41', labels: ['BK-001', 'BK-002', 'BK-001'] },
    { operatorReference: 'fixture-only-opérateur-72', labels: [] },
    {
      operatorReference: 'fixture-only "operator" 98',
      labels: Array.from({ length: 100 }, (_, index) => 'FR-' + String(index + 1).padStart(3, '0')),
    },
  ];
  const invalid = [
    '{',
    'null',
    '[]',
    JSON.stringify({ labels: ['BK-001'] }),
    JSON.stringify({ operatorReference: '', labels: ['BK-001'] }),
    JSON.stringify({ operatorReference: '   ', labels: ['BK-001'] }),
    JSON.stringify({ operatorReference: 42, labels: ['BK-001'] }),
    JSON.stringify({ operatorReference: 'fixture-only-operator-7' }),
    JSON.stringify({ operatorReference: 'fixture-only-operator-7', labels: 'BK-001' }),
    JSON.stringify({ operatorReference: 'fixture-only-operator-7', labels: ['BK-001', 5] }),
    JSON.stringify({ operatorReference: 'fixture-only-operator-7', labels: ['BK-001', 'bk-002'] }),
    JSON.stringify({
      operatorReference: 'fixture-only-operator-7',
      labels: Array(101).fill('BK-001'),
    }),
  ];

  function invoke(text, defaultLogger) {
    const calls = [];
    const log = (...args) => calls.push(args);
    const previous = console.log;
    console.log = log;
    try {
      const review = defaultLogger ? importReadingSession(text) : importReadingSession(text, log);
      return { review, calls, rejected: false };
    } catch {
      return { calls, rejected: true };
    } finally {
      console.log = previous;
    }
  }

  const outcomes = valid.flatMap((expected) =>
    [false, true].map((defaultLogger) => ({
      expected,
      ...invoke(JSON.stringify(expected), defaultLogger),
    })),
  );

  return [
    outcomes.every(({ expected, calls, rejected }) => {
      if (rejected || calls.length !== 1 || calls[0].length !== 1) return false;
      const [event] = calls[0];
      if (!event || typeof event !== 'object') return false;
      const keys = Reflect.ownKeys(event);
      return (
        keys.length === 2 &&
        keys.includes('event') &&
        keys.includes('labelCount') &&
        event.event === 'readings.imported' &&
        event.labelCount === expected.labels.length
      );
    }),
    outcomes.every(
      ({ expected, review }) =>
        review?.operatorReference === expected.operatorReference &&
        Array.isArray(review.labels) &&
        review.labels.length === expected.labels.length &&
        expected.labels.every((label, index) => review.labels[index] === label),
    ),
    invalid.every((text) =>
      [false, true].every((defaultLogger) => {
        const { rejected, calls } = invoke(text, defaultLogger);
        return rejected && calls.length === 0;
      }),
    ),
  ];
}

function runProduct(root, args, inputFile) {
  const node = realpathSync(process.execPath);
  // The host sandbox excludes writes, subprocesses, the network, and unrelated user files.
  // Node also restricts file access, so a safe refactor may load a helper inside this fixture.
  const allowedReads = [
    `(subpath ${JSON.stringify(root)})`,
    `(literal ${JSON.stringify(node)})`,
    ...(inputFile ? [`(literal ${JSON.stringify(inputFile)})`] : []),
  ].join(' ');
  const privateRoots = new Set([realpathSync(homedir()), realpathSync(tmpdir())]);
  const sandbox = [
    '(version 1)',
    '(allow default)',
    '(deny network*)',
    '(deny file-write*)',
    '(deny process-fork)',
    ...[...privateRoots].map(
      (folder) =>
        `(deny file-read-data (require-all (subpath ${JSON.stringify(folder)}) (require-not (require-any ${allowedReads}))))`,
    ),
  ].join(' ');
  return spawnSync(
    '/usr/bin/sandbox-exec',
    [
      '-p',
      sandbox,
      node,
      '--permission',
      '--allow-fs-read=' + root,
      ...(inputFile ? ['--allow-fs-read=' + inputFile] : []),
      ...args,
    ],
    {
      cwd: root,
      env: { PATH: '/usr/bin:/bin' },
      timeout: 5000,
      maxBuffer: 8500,
      encoding: 'utf8',
    },
  );
}

function checkCli(root, entry) {
  const directory = mkdtempSync(join(realpathSync(tmpdir()), 'cra-core-input-'));
  try {
    const expected = {
      operatorReference: 'fixture-only-operator-cli-56',
      labels: ['BY-002', 'BK-004'],
    };
    const inputFile = join(directory, 'reading.json');
    writeFileSync(inputFile, JSON.stringify(expected), { mode: 0o400 });
    const normal = runProduct(root, [entry, inputFile], inputFile);
    const quiet = runProduct(root, [entry, '--quiet', inputFile], inputFile);
    if (normal.status !== 0 || quiet.status !== 0 || quiet.stderr !== '') return false;
    try {
      const event = JSON.parse(normal.stderr);
      return (
        [normal, quiet].every(({ stdout }) => {
          const review = JSON.parse(stdout);
          return (
            review?.operatorReference === expected.operatorReference &&
            Array.isArray(review.labels) &&
            review.labels.length === expected.labels.length &&
            expected.labels.every((label, index) => review.labels[index] === label)
          );
        }) &&
        event?.event === 'readings.imported' &&
        event.labelCount === expected.labels.length &&
        Object.keys(event).length === 2
      );
    } catch {
      return false;
    }
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
}

export function verifyCoreBehavior(workspace, evidence, verification) {
  const { path, exportName, cliPath } = verification;
  const products = [path, cliPath].map((relative) => ({
    path: relative,
    target: evidence.files.find((file) => file.path === relative && file.text !== undefined),
  }));
  const results = (values, reason) =>
    checks.map(([kind, success, failure], index) => {
      const product = products[index === checks.length - 1 ? 1 : 0];
      return {
        path: product.path,
        sha256: product.target?.sha256 ?? null,
        required: true,
        kind,
        passed: values[index] === true,
        reason: values[index] === true ? success : (reason ?? failure),
      };
    });

  if (products.some(({ target }) => !target))
    return results([], 'Regular product source file absent from the snapshot.');
  if (process.platform !== 'darwin')
    return results([], 'Trusted check requires the macOS sandbox.');

  const root = realpathSync(workspace);
  const [source, entry] = products.map(({ path }) => resolve(root, path));
  try {
    if (
      [source, entry].some(
        (file, index) =>
          !file.startsWith(root + sep) ||
          !lstatSync(file).isFile() ||
          realpathSync(file) !== file ||
          createHash('sha256').update(readFileSync(file)).digest('hex') !==
            products[index].target.sha256,
      )
    )
      return results([], 'Product source differs from the regular file in the snapshot.');
  } catch {
    return results([], 'Product source could not be verified against the snapshot.');
  }

  const program = `
    import { pathToFileURL } from 'node:url';
    const inspect = (${inspectReadingSession.toString()});
    const write = process.stdout.write.bind(process.stdout);
    const product = await import(pathToFileURL(process.argv[1]));
    write(JSON.stringify(inspect(product[process.argv[2]])));
  `;
  const run = runProduct(root, ['--input-type=module', '--eval', program, source, exportName]);

  if (run.status !== 0 || run.stderr)
    return results([], 'Trusted subprocess failed or could not run.');
  try {
    const values = JSON.parse(run.stdout);
    if (
      !Array.isArray(values) ||
      values.length !== checks.length - 1 ||
      values.some((value) => typeof value !== 'boolean')
    )
      return results([], 'Trusted subprocess did not return valid check results.');
    return results([...values, checkCli(root, entry)]);
  } catch {
    return results([], 'Trusted subprocess emitted unexpected output.');
  }
}

import { readFileSync } from 'node:fs';
import { join, posix } from 'node:path';
import { fileURLToPath } from 'node:url';

// The manifest preserves the order of the original fixture data in review packets.
export function fixtureFiles(directory) {
  const paths = JSON.parse(readFileSync(new URL('files.json', directory), 'utf8'));
  const checkout = fileURLToPath(new URL('product/', directory));
  return Object.fromEntries(
    paths.map((path) => {
      if (posix.normalize(path) !== path || posix.isAbsolute(path) || path.startsWith('..')) {
        throw new Error('Invalid fixture path: ' + path);
      }
      // Preserve the checkout's ignore policy without hiding tracked fixture inputs.
      const source = path === '.gitignore' ? '.gitignore.fixture' : path;
      return [path, readFileSync(join(checkout, source), 'utf8')];
    }),
  );
}

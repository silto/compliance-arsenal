import { lstatSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

// Read local suite declarations as data. Never load a provider, hook or
// transform selected by an export. Keep the evaluator optional for CLI users.
const evaluator = createRequire(import.meta.url);
export function localSuite(url) {
  if (!lstatSync(url).isFile()) throw new Error('Expected a regular suite file: ' + url);
  const pin = evaluator('./package-lock.json').packages['node_modules/js-yaml'].version;
  if (evaluator('js-yaml/package.json').version !== pin)
    throw new Error('Unexpected YAML parser version');
  return evaluator('js-yaml').load(readFileSync(url, 'utf8'));
}

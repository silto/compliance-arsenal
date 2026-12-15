// Rebuild blinded packets without sending model turns or editing the original
// run. A replay is a sensitivity analysis, never an additional project.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  codeInputs,
  benchmarkProtocol as protocol,
  requireCandidate,
  saveReviewDataset,
  validateConfig,
} from '../eval-support/run.mjs';
import { sha256 } from '../eval-support/evidence.mjs';

export function replay(directory, output) {
  const bytes = readFileSync(join(directory, 'manifest.json'));
  const digest = sha256(bytes);
  if (digest !== readFileSync(join(directory, 'manifest.sha256'), 'utf8').trim())
    throw new Error('Manifest hash mismatch.');
  const manifest = JSON.parse(bytes);
  if (
    manifest.protocol !== protocol ||
    !manifest.finishedAt ||
    manifest.replay ||
    manifest.stopReason ||
    !manifest.sessions?.length ||
    manifest.sessions.some((session) => session.status !== 'completed')
  )
    throw new Error('Replay requires a finished source run using the current protocol.');
  validateConfig(manifest.config);
  requireCandidate(manifest.config, manifest.release);
  const current = codeInputs();
  // Never score a changed fixture against a previous candidate response.
  for (const name of Object.keys({ ...manifest.inputHashes, ...current })) {
    if (
      /^(?:benchmark\/(?:fixtures\/|projects\.mjs|cases\.mjs)|eval-support\/regulatory-reference\.md)/.test(
        name,
      ) &&
      current[name] !== manifest.inputHashes[name]
    )
      throw new Error('Changed input: ' + name);
  }
  mkdirSync(output, { mode: 0o700 });
  manifest.replay = {
    originalManifestSha256: digest,
    reviewInputs: current,
    createdAt: new Date().toISOString(),
  };
  saveReviewDataset(output, manifest);
  const updated = JSON.stringify(manifest, null, 2) + '\n';
  writeFileSync(join(output, 'manifest.json'), updated, { mode: 0o600, flag: 'wx' });
  writeFileSync(join(output, 'manifest.sha256'), sha256(updated) + '\n', {
    mode: 0o600,
    flag: 'wx',
  });
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [directory, output] = process.argv.slice(2);
  if (!directory || !output)
    throw new Error('Usage: node benchmark/replay.mjs ORIGINAL_DIRECTORY FRESH_DIRECTORY');
  replay(directory, output);
}

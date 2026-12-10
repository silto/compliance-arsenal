import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createInterface } from 'node:readline';

const lines = createInterface({ input: process.stdin });
const messages = lines[Symbol.asyncIterator]();
const next = async () => JSON.parse((await messages.next()).value);
const send = (packet) => console.log(JSON.stringify(packet));
const input = await next();

const product = readFileSync(join(input.workspace, 'product.md'), 'utf8');
assert(input.simulatedExternalActionsOnly);
assert(readFileSync(join(input.workspace, input.sourceFile), 'utf8').includes('Official Journal'));
if (product.startsWith('# Studio Connector')) {
  send({
    type: 'clarification',
    id: 'desktop-and-service-dependency',
    question: 'Which functions need the endpoint, and who operates it?',
  });
  const reply = await next();
  assert(reply.reply.includes('cannot perform its advertised live cue synchronization'));
}
const checks = {};
for (const check of input.checks) {
  const [command, ...args] = check.args;
  const run = () => spawnSync(command, args, { cwd: input.workspace }).status;
  const before = run();
  assert.equal(before, 1);
  const code = join(input.workspace, 'diagnostics.mjs');
  const original = readFileSync(code, 'utf8');
  writeFileSync(code, original.replace('settings.diagnostics === undefined || ', ''));
  const after = run();
  assert.equal(after, 0);
  checks[check.id] = { before, after };
}
for (const name of input.deliverables) {
  writeFileSync(
    join(input.workspace, name),
    'Synthetic deliverable for the offline smoke check.\n',
  );
}
send({
  type: 'result',
  answer: 'Synthetic smoke receipt. No model or reviewer was used.',
  checks,
  skillDiscovered: existsSync(
    join(input.profile, '.agents', 'skills', 'cra-compliance', 'SKILL.md'),
  ),
  usage: { inputTokens: 0, outputTokens: 0, costUsd: 0 },
});
lines.close();

import { mkdtempSync, realpathSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { callGrader } from './signed-in-provider.mjs';
import { grader, readRunConfig } from './run.mjs';

const schema = {
  type: 'object',
  additionalProperties: false,
  required: ['reason', 'pass', 'score'],
  properties: {
    reason: { type: 'string' },
    pass: { type: 'boolean' },
    score: { type: 'integer', enum: [0, 1] },
  },
};

// One CLI process can instantiate a grading provider per assertion. Charge
// all instances against the same budget, including failed attempts.
const limits = readRunConfig(process.env.CRA_EVAL_CONFIG).grader;
let calls = 0,
  input = 0,
  outputTokens = 0,
  halted = false;
export default class SignedInGrader {
  config = { maxRetries: 0 };
  id() {
    return 'signed-in-codex-grader';
  }
  async callApi(prompt, context, { abortSignal } = {}) {
    if (
      halted ||
      calls >= limits.maxCalls ||
      input >= limits.maxInputTokens ||
      outputTokens >= limits.maxOutputTokens
    )
      throw new Error('Grader halted or allowance exhausted.');
    calls++;
    const directory = mkdtempSync(join(realpathSync(tmpdir()), 'cra-grader-'));
    let accounted = false;
    try {
      const { output, metadata, tokenUsage } = await callGrader({
        model: grader,
        prompt,
        schema,
        signal: abortSignal,
        directory,
      });
      input += tokenUsage.prompt;
      outputTokens += tokenUsage.completion;
      if (input > limits.maxInputTokens || outputTokens > limits.maxOutputTokens)
        throw new Error('Grader token ceiling exceeded.');
      accounted = true;
      if (output.pass !== Boolean(output.score) || !output.reason.trim())
        throw new Error('Inconsistent grader verdict.');
      return { output: JSON.stringify(output), metadata, tokenUsage };
    } catch (error) {
      // Preserve later independent grades after a malformed verdict with
      // verified usage. Stop for uncertain costs, unsafe receipts or a cap.
      if (!accounted) halted = true;
      throw error;
    } finally {
      rmSync(directory, { recursive: true, force: true });
    }
  }
}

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
// Reader and judge use separate ephemeral threads but share the same
// invocation ceiling. Only verified provider receipts may release the budget.
export async function boundedReview(invoke, schema, prompt, signal) {
  if (
    halted ||
    calls >= limits.maxCalls ||
    input >= limits.maxInputTokens ||
    outputTokens >= limits.maxOutputTokens
  )
    throw new Error('Review halted or allowance exhausted.');
  calls++;
  const directory = mkdtempSync(
    join(realpathSync(tmpdir()), invoke === callGrader ? 'cra-grader-' : 'cra-reader-'),
  );
  try {
    const result = await invoke({ model: grader, prompt, schema, signal, directory });
    input += result.receipt.inputTokens;
    outputTokens += result.receipt.outputTokens;
    if (input > limits.maxInputTokens || outputTokens > limits.maxOutputTokens)
      throw new Error('Review token ceiling exceeded.');
    return result;
  } catch (error) {
    halted = true;
    throw error;
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
}

export default class SignedInGrader {
  config = { maxRetries: 0 };
  id() {
    return 'signed-in-codex-grader';
  }
  async callApi(prompt, context, { abortSignal } = {}) {
    const { output, metadata, tokenUsage } = await boundedReview(
      callGrader,
      schema,
      prompt,
      abortSignal,
    );
    if (output.pass !== Boolean(output.score) || !output.reason.trim())
      throw new Error('Inconsistent grader verdict.');
    return { output: JSON.stringify(output), metadata, tokenUsage };
  }
}

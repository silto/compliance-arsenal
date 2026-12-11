import { executePair } from './conversation-hooks.mjs';

export default class SignedInCodexPair {
  config = { maxRetries: 0 };

  id() {
    return 'local-signed-in-codex-pair';
  }

  async callApi(prompt, { vars }, { abortSignal } = {}) {
    const { output, ...receipts } = await executePair(vars.pairId, {
      signal: abortSignal,
      opening: prompt,
    });
    return { ...receipts, output: JSON.stringify(output) };
  }
}

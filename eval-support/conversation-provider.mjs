import { executePair } from './conversation-hooks.mjs';

export default class SignedInCodexPair {
  id() {
    return 'local-signed-in-codex-pair';
  }

  async callApi(_prompt, { vars }) {
    return { output: JSON.stringify(await executePair(vars.pairId)) };
  }
}

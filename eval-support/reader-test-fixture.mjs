import { readbackFields, readerMaterial } from './guidance.mjs';

// Offline export fixture. The real provider never reads these values.
export function stubReader(test, id) {
  const readback = Object.fromEntries(readbackFields.map((key) => [key, 'unknown']));
  return {
    provider: { id: 'signed-in-codex-reader' },
    response: {
      output: JSON.stringify({ material: readerMaterial(test), readback }),
      metadata: {
        reader: {
          turnId: 'readback-' + id,
          threadId: 'reader-thread-' + id,
          model: 'gpt-6.3-astra',
          auth: 'chatgpt',
          sandboxMode: 'read-only',
          approvalPolicy: 'never',
          networkAccess: false,
          inputTokens: 22,
          outputTokens: 10,
          cachedInputTokens: 0,
        },
      },
      tokenUsage: { prompt: 22, completion: 10, cached: 0, total: 32 },
    },
  };
}

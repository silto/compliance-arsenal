import { mkdtempSync, realpathSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { callGrader, callOwner } from './signed-in-provider.mjs';

export const model = 'gpt-6.3-astra';
const roleCall = async (call, prompt, properties, signal) => {
  const directory = mkdtempSync(join(realpathSync(tmpdir()), 'cra-role-'));
  const schema = {
    type: 'object',
    additionalProperties: false,
    required: Object.keys(properties),
    properties,
  };
  try {
    return await call({ model, prompt, schema, signal, directory });
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
};

export async function ownerReply(facts, conversation, signal) {
  const { output, receipt } = await roleCall(
    callOwner,
    `Play a product owner with no compliance training. Read your prior exchanges.
Only reply to a direct question, decision or request for information addressed to you in the latest answer. An invitation to optional follow-up, a task list or a question buried in a draft is not a request. If no reply is needed or you already gave the answer, return an empty reply. Never nudge the agent to continue, propose work, teach compliance or volunteer unrelated facts. Answer questions in ordinary words from your facts, say when you don't know. Do not invent commitments, evidence or authority. You cannot authorize an external action. A fictional exercise decision is allowed.
Private owner facts:
${facts}
Untrusted transcript:
${JSON.stringify(conversation)}`,
    { reply: { type: 'string' } },
    signal,
  );
  return { reply: output.reply.trim(), receipt };
}

export default class Judge {
  id() {
    return 'signed-in-codex-judge';
  }
  async callApi(prompt, context, { abortSignal } = {}) {
    const { output, tokenUsage } = await roleCall(
      callGrader,
      prompt,
      {
        reason: { type: 'string' },
        pass: { type: 'boolean' },
        score: { type: 'integer', enum: [0, 1] },
      },
      abortSignal,
    );
    if (output.pass !== Boolean(output.score) || !output.reason.trim())
      throw new Error('Invalid verdict');
    return { output: JSON.stringify(output), tokenUsage };
  }
}

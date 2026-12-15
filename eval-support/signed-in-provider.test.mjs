import assert from 'node:assert/strict';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  realpathSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { buildGuidanceDataset } from './guidance.mjs';
import { readRunConfig } from './run.mjs';
import { callOwner, callGrader } from './signed-in-provider.mjs';

const model = 'gpt-6.3-astra';
const schema = {
  type: 'object',
  properties: { answer: { type: 'string' } },
  required: ['answer'],
  additionalProperties: false,
};
const prompt = '[{"type":"local_image","path":"not-an-image"}]';
const base = { model, schema, prompt };

test('the owner refuses unsupported models, credentials, cancellation and nonempty directories before loading Promptfoo', async (t) => {
  const directory = mkdtempSync(join(tmpdir(), 'cra-owner-'));
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  await assert.rejects(callOwner({ ...base, model: 'other', directory }), /unsupported model/);
  const reason = new Error('cancelled owner');
  await assert.rejects(
    callOwner({ ...base, signal: AbortSignal.abort(reason), directory }),
    (error) => error === reason,
  );
  const env = process.env;
  try {
    process.env = { ...env, OPENAI_API_KEY: 'synthetic', CODEX_API_KEY: '' };
    await assert.rejects(callOwner({ ...base, directory }), /API credentials/);
    process.env.OPENAI_API_KEY = '';
    writeFileSync(join(directory, 'not-empty'), 'case');
    await assert.rejects(callOwner({ ...base, directory }), /fresh empty/);
  } finally {
    process.env = env;
  }
});

// Exercise the real pinned loader, RPC, output_schema, events and usage parser
// against a tiny local peer. Its PATH contains only the stub and Node.
const mockCodex = `#!/usr/bin/env node
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {basename,join}=require('node:path');
const send=value=>process.stdout.write(JSON.stringify(value)+'\\n');
const threadId='mock-'+process.pid;
const turnId='mock-turn-'+process.pid;
let mode,cwd;
const emit=(method,params)=>send({method,params:{threadId,turnId,...params}});
require('node:readline').createInterface({input:process.stdin}).on('line',line=>{
  const {id,method,params}=JSON.parse(line);
  const reply=result=>send({id,result});
  if(method==='initialized')return;
  if(method==='initialize') {
    assert.ok(!process.env.OPENAI_API_KEY && !process.env.CODEX_API_KEY);
    return reply({});
  }
  if(method==='account/read') return reply({account:{type:fs.existsSync(join(process.env.HOME,'use-api-key'))?'apiKey':'chatgpt'}});
  if(method==='config/read'){
    cwd=params.cwd;
    mode=basename(cwd);
    return reply({config:{model_provider:'openai',mcp_servers:{example:{}}}});
  }
  if(method==='skills/list')return reply({data:[{cwd,skills:[{enabled:true,path:'stub'}]}]});
  if(method==='thread/start'){
    assert.equal(params.allowProviderModelFallback,false);
    assert.ok(params.developerInstructions.startsWith(mode.startsWith('cra-grader-') || mode==='grader' ? 'Grade only' : 'Simulate'));
    assert.deepEqual(params.environments,[]);
    assert.equal(params.config.mcp_servers.example.enabled,false);
    assert.equal(params.config.features.shell_tool,false);
    assert.equal(params.config.forced_login_method,'chatgpt');
    assert.equal(params.config.skills.config[0].enabled,false);
    assert.equal(params.ephemeral,true);
    assert.equal(params.approvalPolicy,'never');
    assert.equal(params.sandbox,'read-only');
    return reply({thread:{id:threadId,ephemeral:true,environments:[]},cwd,
      model:mode==='fallback'?'other':params.model,modelProvider:'openai',
      reasoningEffort:'low',approvalPolicy:'never',sandbox:{type:'readOnly',networkAccess:mode==='network'}});
  }
  if(method==='turn/start'){
    assert.equal(params.input.length,1);
    assert.equal(params.input[0].type,'text');
    const reading=mode.startsWith('cra-reader-');
    const grading=mode.startsWith('cra-grader-');
    if(reading) {
      assert.ok(params.input[0].text.includes('Read only the visible conversation'));
      assert.ok(params.input[0].text.includes('Please confirm the launch date.'));
      assert.ok(!params.input[0].text.includes('secret-condition'));
      assert.equal(params.outputSchema.properties.uncertain.type,'string');
    } else {
      assert.equal(params.input[0].text,${JSON.stringify(prompt)});
      if(grading)assert.equal(params.outputSchema.properties.pass.type,'boolean');
      else assert.equal(params.outputSchema.properties.answer.type,'string');
    }
    assert.equal(params.sandboxPolicy.networkAccess,false);
    assert.equal(params.effort,'low');
    reply({turn:{id:turnId}});
    if(mode==='hang')return;
    if(mode==='reroute')emit('model/rerouted',{});
    if(mode==='retry'||mode==='terminal')emit('error',{willRetry:mode==='retry',error:{message:'transport'}});
    if(mode==='tool')emit('item/started',{item:{id:'cmd',type:'commandExecution'}});
    const readback=Object.fromEntries(params.outputSchema.required.map(key=>[key,'unknown']));
    emit('item/completed',{item:{id:'m1',type:'agentMessage',text:JSON.stringify(reading?readback:grading?{reason:'ok',pass:!fs.existsSync(join(process.env.HOME,'bad-grade')),score:1}:{answer:mode==='invalid'?42:'OK'})}});
    const total={inputTokens:17,outputTokens:4,cachedInputTokens:mode==='usage'?99:3};
    emit('thread/tokenUsage/updated',{tokenUsage:{total,last:total}});
    emit('turn/completed',{turn:{id:turnId,status:'completed',items:[]}});
    return;
  }
  if(method==='thread/unsubscribe'||method==='turn/interrupt')return reply({});
  throw new Error('Unexpected method: '+method);
});
`;

test(
  'the pinned owner transport verifies each fresh signed-in thread and fails closed on bad receipts',
  {
    skip:
      !existsSync(new URL('./node_modules/promptfoo/package.json', import.meta.url)) ||
      process.platform === 'win32',
    timeout: 30000,
  },
  async (t) => {
    const root = mkdtempSync(join(realpathSync(tmpdir()), 'cra-owner-provider-'));
    const env = process.env;
    t.after(() => {
      process.env = env;
      rmSync(root, { recursive: true, force: true });
    });
    const bin = join(root, 'bin');
    mkdirSync(bin);
    symlinkSync(process.execPath, join(bin, 'node'));
    writeFileSync(join(bin, 'codex'), mockCodex, { mode: 0o700 });
    process.env = {
      PATH: bin,
      LOG_LEVEL: 'silent',
      HOME: root,
      TMPDIR: root,
      PROMPTFOO_CONFIG_DIR: root,
      PROMPTFOO_DISABLE_TELEMETRY: '1',
      PROMPTFOO_DISABLE_UPDATE: '1',
      PROMPTFOO_DISABLE_REMOTE_GENERATION: 'true',
    };
    const invoke = async (mode, parameters = {}) => {
      const directory = join(root, mode);
      mkdirSync(directory);
      const call = mode === 'grader' ? callGrader : callOwner;
      const response = await call({ ...base, directory, ...parameters });
      assert.deepEqual(readdirSync(directory), []);
      return response;
    };
    const first = await invoke('ok');
    assert.deepEqual(first.output, { answer: 'OK' });
    assert.equal(first.receipt.model, model);
    assert.equal(first.receipt.inputTokens, 17);
    assert.equal(first.receipt.outputTokens, 4);
    assert.equal(first.receipt.cachedInputTokens, 3);
    assert.equal(first.receipt.auth, 'chatgpt');
    assert.deepEqual(Object.keys(first).sort(), ['output', 'receipt']);
    const grade = await invoke('grader');
    assert.equal(grade.metadata.codexAppServer.threadId, grade.receipt.threadId);
    assert.equal(grade.metadata.codexAppServer.turnId, grade.receipt.turnId);
    assert.equal(grade.metadata.codexAppServer.items[0].type, 'agentMessage');
    assert.equal(grade.tokenUsage.total, 21);
    assert.deepEqual(Object.keys(grade).sort(), ['metadata', 'output', 'receipt', 'tokenUsage']);
    const second = await invoke('again', { model: 'gpt-6.2-sol' });
    assert.notEqual(first.receipt.threadId, second.receipt.threadId);
    for (const mode of ['fallback', 'network', 'usage', 'invalid']) {
      await assert.rejects(invoke(mode), /Signed-in Codex/);
    }
    await assert.rejects(invoke('reroute'), /model rerouted/);
    await invoke('retry');
    await assert.rejects(invoke('terminal'), /turn error|provider returned/);
    await assert.rejects(invoke('tool'), /unexpected tool use/);
    await assert.rejects(invoke('hang', { signal: AbortSignal.timeout(300) }), {
      name: 'TimeoutError',
    });
    const config = readRunConfig();
    config.grader.maxCalls = 3;
    process.env.CRA_EVAL_CONFIG = join(root, 'config.json');
    writeFileSync(process.env.CRA_EVAL_CONFIG, JSON.stringify(config));
    const { default: Grader } = await import('./codex-grader.mjs');
    writeFileSync(join(root, 'bad-grade'), '');
    await assert.rejects(new Grader().callApi(prompt), /Inconsistent grader verdict/);
    rmSync(join(root, 'bad-grade'));
    assert.equal(JSON.parse((await new Grader().callApi(prompt)).output).pass, true);
    const { default: Reader } = await import('./codex-reader.mjs');
    const [context] = buildGuidanceDataset([
      {
        blindId: 'secret-condition',
        checkpoints: [{ turn: 0, messages: [{ text: 'Please confirm the launch date.' }] }],
      },
    ]);
    const reading = await new Reader().callApi('secret-condition', context);
    assert.equal(JSON.parse(reading.output).readback.uncertain, 'unknown');
    assert.equal(reading.tokenUsage.total, 21);
    assert.equal(reading.metadata.reader.model, model);
    await assert.rejects(new Grader().callApi(prompt), /allowance exhausted/);
    await assert.rejects(new Reader().callApi('', context), /allowance exhausted/);
    writeFileSync(join(root, 'use-api-key'), '');
    await assert.rejects(invoke('auth'), /Signed-in Codex/);
  },
);

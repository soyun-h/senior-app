import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
import ts from 'typescript';

const read = path => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const compile = file => ts.transpileModule(read(`src/features/account/${file}.ts`), {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
}).outputText;

const policy = { exports: {} };
vm.runInNewContext(compile('conversationMemoryPolicy'), policy);
const legacyKey = 'conversations:a';
const activeKey = 'conversations:v2:a';
const grant = (generation = 'g1', accountId = 'a') => ({ state: 'confirmed', accountId, generation });

function fixture() {
  const legacy = '{"sessions":[{"id":"legacy"}],"messages":[]}';
  const store = new Map([[legacyKey, legacy]]);
  const events = [];
  let id = 0, sendError = false, onSend = () => {};
  const browserStore = {
    async getItem(key) { events.push(['read', key]); return store.get(key); },
    async setItem(key, value) { events.push(['write', key]); store.set(key, value); },
    async removeItem(key) { events.push(['remove', key]); store.delete(key); },
  };
  const client = { from: table => ({ async upsert(rows) {
    events.push(['send', table, rows]);
    onSend(table);
    return { error: sendError };
  } }) };
  const context = { exports: {}, require: name => name === './client' ? {
    browserStore, newId: () => String(++id),
  } : policy.exports };
  vm.runInNewContext(compile('conversations'), context);
  return { store, legacy, events, create: (readConsent, owner = 'a') => new context.exports.Conversations(client, owner, readConsent),
    fail: () => { sendError = true; }, onSend: callback => { onSend = callback; } };
}

test('production default, deny, undecided, withdrawal and lookup errors cause zero persistence or transmission', async () => {
  const f = fixture();
  for (const source of [undefined, ...['denied', 'undecided', 'withdrawn', 'lookup-failed'].map(state => async () => ({ state })),
    async () => { throw new Error('offline'); }, async () => grant('g1', 'b')]) {
    const repo = f.create(source);
    const handle = repo.open('char1');
    assert.equal(await repo.record(handle, 'turn', 'utterance', 'reply'), false);
    await repo.close(handle);
    await repo.flush();
    assert.equal(await repo.pendingCount(), 0);
  }
  assert.deepEqual(f.events, []);
  assert.equal(f.store.get(legacyKey), f.legacy);
});

test('only injected confirmation writes and sends fresh rows; legacy data is excluded and survives logout', async () => {
  const f = fixture();
  const repo = f.create(async () => grant());
  const handle = repo.open('char1');
  assert.equal(await repo.record(handle, 'turn', 'utterance', 'reply'), true);
  await repo.close(handle);
  assert.equal(await repo.pendingCount(), 1);
  await repo.flush();
  const sent = f.events.filter(([kind]) => kind === 'send');
  assert.deepEqual(sent.map(([, table]) => table), ['conversations', 'messages']);
  assert.equal(sent[1][2].length, 2);
  assert.equal(sent[0][2].accountId, undefined);
  assert(sent[1][2].every(row => row.user_id === 'a' && row.generation === undefined));
  assert.equal(await repo.pendingCount(), 0);
  await repo.clear();
  assert.equal(f.store.get(legacyKey), f.legacy);
  await repo.clear({ accountDeleted: true });
  assert.equal(f.store.has(legacyKey), false);
});

test('withdrawal during session upload stops the message call and preserves the queue byte for byte', async () => {
  const f = fixture();
  let consent = grant();
  const repo = f.create(async () => consent);
  const handle = repo.open('char1');
  await repo.record(handle, 'turn', 'utterance');
  const queued = f.store.get(activeKey);
  f.onSend(() => { consent = { state: 'withdrawn' }; });
  await repo.flush();
  assert.deepEqual(f.events.filter(([kind]) => kind === 'send').map(([, table]) => table), ['conversations']);
  assert.equal(await repo.record(handle, 'later', 'blocked'), false);
  await repo.close(handle);
  await repo.flush();
  assert.equal(await repo.pendingCount(), 0);
  assert.equal(f.store.get(activeKey), queued);
});

test('old generation, expired messages and foreign account envelopes are never sent or removed', async () => {
  const f = fixture();
  let consent = grant();
  const repo = f.create(async () => consent);
  const handle = repo.open('char1');
  await repo.record(handle, 'turn', 'old generation');
  consent = grant('g2');
  assert.equal(await repo.record(handle, 'later', 'blocked generation'), false);
  const pending = JSON.parse(f.store.get(activeKey));
  const other = repo.open('char1');
  await repo.record(other, 'expired', 'expired message');
  const current = JSON.parse(f.store.get(activeKey))[1];
  current.messages[0].created_at = new Date(Date.now() - 30 * 86400000).toISOString();
  const foreign = { ...current, accountId: 'b', messages: [{ ...current.messages[0], created_at: new Date().toISOString() }] };
  const saved = JSON.stringify([...pending, current, foreign]);
  f.store.set(activeKey, saved);
  await repo.flush();
  assert.equal(await repo.pendingCount(), 0);
  const repoB = f.create(async () => grant('g2', 'b'), 'b');
  assert.equal(await repoB.record(other, 'foreign', 'blocked'), false);
  assert.equal(f.store.get(activeKey), saved);
  assert(!f.events.some(([type]) => type === 'send'));
});

test('failed upload leaves fresh pending work eligible for a later retry', async () => {
  const f = fixture();
  const repo = f.create(async () => grant());
  await repo.record(repo.open('char1'), 'turn', 'pending');
  const queued = f.store.get(activeKey);
  f.fail();
  await repo.flush();
  assert.equal(await repo.pendingCount(), 1);
  assert.equal(f.store.get(activeKey), queued);
});

test('answer rendering and speech are independent of successful recording', () => {
  const hook = read('src/features/avatar/useHomeVoiceConversation.ts');
  assert.match(hook, /demoReply\(character, utterance\)/);
  assert.match(hook, /setUtterance\(utterance\);\s*setText\(reply\)/);
  assert.match(hook, /void conversations\.record[\s\S]*if \(recorded\) void account\?\.retry/);
  assert.match(hook, /await speakKorean\(reply, signal/);
});

test('typed turn still renders the rule reply and runs TTS with production-default storage denied', async () => {
  const f = fixture();
  const rendered = [];
  const spoken = [];
  const hookCode = ts.transpileModule(read('src/features/avatar/useHomeVoiceConversation.ts'), {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
  }).outputText;
  const mocks = {
    react: {
      useState: value => [value, next => { if (typeof next === 'string') rendered.push(next); }],
      useRef: value => ({ current: value }),
      useEffect() {},
    },
    '../account/Account': { useAccount: () => ({ conversations: f.create(), profile: { speak: true }, retry: assert.fail }) },
    '../account/client': { newId: () => 'turn' },
    './characterBrain': { demoReply: (_, input) => ({ text: 'reply: ' + input }) },
    './voiceIO': { async speakKorean(text) { spoken.push(text); } },
    '../android/bridge': { android: null },
    './homeVoiceLoop': { runHomeVoice: task => task() },
  };
  const context = { exports: {}, require: name => mocks[name], AbortController };
  vm.runInNewContext(hookCode, context);
  const voice = context.exports.useHomeVoiceConversation({ id: 'char1' }, () => {}, false, true, () => {});
  voice.submit('hello');
  await new Promise(resolve => setImmediate(resolve));
  assert(rendered.includes('hello'));
  assert(rendered.includes('reply: hello'));
  assert.deepEqual(spoken, ['reply: hello']);
  assert.deepEqual(f.events, []);
});

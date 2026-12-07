import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
import ts from 'typescript';

const read = path => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const compile = path => ts.transpileModule(read(path), {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
}).outputText;
const run = (path, imports = {}, globals = {}) => {
  const context = { exports: {}, require: key => imports[key], ...globals };
  vm.runInNewContext(compile(path), context);
  return context.exports;
};

const account = '11111111-1111-4111-8111-111111111111';
const other = '22222222-2222-4222-8222-222222222222';
const turn = '33333333-3333-4333-8333-333333333333';
const generation = '44444444-4444-4444-8444-444444444444';
const nextGeneration = '55555555-5555-4555-8555-555555555555';
const legacy = '{"sessions":[{"id":"legacy"}],"messages":[]}';
const row = { version: 'mock-v1', revision: 1, decision: 'granted', generation,
  decided_at: new Date(Date.now() - 1000).toISOString(), deletion_pending: false };
const ok = data => ({ data, error: null });

function memoryWithdrawals() {
  const entries = new Map();
  return {
    entries, coordinationScope: {}, canSave: () => true,
    async read(owner) { return entries.get(owner); },
    async update(owner, change) {
      const next = change(entries.get(owner));
      if (next) entries.set(owner, next); else entries.delete(owner);
    },
  };
}

function fixture() {
  let consent = ok([row]), onSave = () => ok(2), id = 0;
  const events = [];
  const storage = new Map([[ `conversations:${account}`, legacy ], [ `conversations:v2:${account}`, legacy ]]);
  const policy = run('src/features/account/conversationMemoryPolicy.ts');
  const { createConversationRpc } = run('src/features/account/conversationRpc.ts', {
    '../account/conversationMemoryPolicy': policy, './conversationMemoryPolicy': policy,
  }, { AbortController, AbortSignal });
  const rpc = createConversationRpc(account, async (owner, name, args, signal) => {
    events.push({ owner, name, args, signal });
    assert.equal(owner, account);
    if (name === 'allit_get_consent') return consent;
    if (name === 'allit_set_consent') {
      consent = ok([args.choice === 'granted' ? row : withdrawnRow]);
      return ok(generation);
    }
    return onSave();
  }, memoryWithdrawals());
  const { Conversations } = run('src/features/account/conversations.ts', {
    './client': { browserStore: { async removeItem(key) { storage.delete(key); } },
      newId: () => `66666666-6666-4666-8666-${String(++id).padStart(12, '0')}` },
  });
  const client = { from: assert.fail };
  return { rpc, events, storage, async activate() {
    consent = ok([]);
    assert.equal(await rpc.setConsent(consentRequest), true);
    events.length = 0;
  }, create: (adapter, owner = account) => new Conversations(client, owner, adapter),
    changeConsent: value => { consent = value; }, onSave: handler => { onSave = handler; } };
}

test('production default performs no RPC, and injected non-consent performs no save or storage calls', async () => {
  const f = fixture();
  const defaultRepo = f.create();
  assert.equal(await defaultRepo.record(defaultRepo.open('char1'), turn, 'user', 'reply'), false);
  await defaultRepo.flush();
  assert.equal(f.events.length, 0);
  await f.activate();
  const repo = f.create(f.rpc);
  for (const state of ['denied', 'undecided', 'withdrawn']) {
    f.changeConsent(ok([{ ...row, decision: state, generation: null }]));
    assert.equal(await repo.record(repo.open('char1'), turn, 'user', 'reply'), false);
  }
  f.changeConsent({ data: null, error: { code: 'PGRST202' } });
  assert.equal(await repo.record(repo.open('char1'), turn, 'user', 'reply'), false);
  assert.equal(f.events.filter(e => e.name === 'allit_save_conversation').length, 0);
  assert.equal(await repo.pendingCount(), 0);
  assert.deepEqual([...f.storage.values()], [legacy, legacy]);
});

test('valid injected consent sends one exact SQL batch for simultaneous and repeated successful turns', async () => {
  const f = fixture();
  await f.activate();
  const repo = f.create(f.rpc);
  const session = repo.open('char1');
  const first = repo.record(session, turn, 'user', 'reply');
  assert.equal(first, repo.record(session, turn, 'user', 'reply'));
  assert.equal(await first, true);
  assert.equal(await repo.record(session, turn, 'user', 'reply'), true);
  const sends = f.events.filter(e => e.name === 'allit_save_conversation');
  assert.equal(sends.length, 1);
  const args = JSON.parse(JSON.stringify(sends[0].args));
  assert.deepEqual(Object.keys(args).sort(), ['batch','character_key','generation_id','session_id']);
  assert.equal(args.generation_id, generation);
  assert.deepEqual(args.batch.map(({ created_at, ...message }) => message), [
    { turn_id: turn, role: 'user', content: 'user' },
    { turn_id: turn, role: 'assistant', content: 'reply' },
  ]);
  assert.equal(args.batch[0].created_at, args.batch[1].created_at);
  assert.deepEqual([...f.storage.values()], [legacy, legacy]);
});

test('withdrawal invalidates an in-flight save and sends its exact versioned, idempotent RPC request', async () => {
  const f = fixture();
  await f.activate();
  let release;
  f.onSave(() => new Promise(resolve => { release = resolve; }));
  const repo = f.create(f.rpc);
  const session = repo.open('char1');
  const pending = repo.record(session, turn, 'user', 'reply');
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(await f.rpc.setConsent({ version: row.version, choice: 'withdrawn', requestId: withdrawalId, expectedRevision: 1 }), true);
  assert.equal(f.events.find(e => e.name === 'allit_save_conversation').signal.aborted, true);
  const call = f.events.find(e => e.name === 'allit_set_consent' && e.args.choice === 'withdrawn');
  assert.deepEqual(JSON.parse(JSON.stringify(call.args)), { target_item: 'conversation_memory',
    document_version: row.version, choice: 'withdrawn', request_key: withdrawalId, expected_revision: 1 });
  f.changeConsent(ok([{ ...row, decision: 'withdrawn', generation: null, revision: 2 }]));
  release(ok(2));
  assert.equal(await pending, false);
  assert.equal(await repo.record(session, turn, 'user', 'reply'), false);
  assert.equal(f.events.filter(e => e.name === 'allit_save_conversation').length, 1);
});

test('invalid generations, expired content, and cross-account handles are refused', async () => {
  const f = fixture();
  await f.activate();
  const repo = f.create(f.rpc);
  const session = repo.open('char1');
  const batch = [{ turn_id: turn, role: 'user', content: 'expired', created_at: new Date(Date.now() - 30 * 86400000).toISOString() }];
  const expected = { state: 'confirmed', accountId: account, generation };
  assert.equal(await f.rpc.save(session, expected, batch), 'blocked');
  batch[0].created_at = new Date().toISOString();
  assert.equal(await f.rpc.save(session, { ...expected, generation: nextGeneration }, batch), 'blocked');
  assert.equal(await f.create(f.rpc, other).record(session, turn, 'blocked'), false);
  assert.equal(await f.rpc.save({ ...session, accountId: other }, expected, batch), 'blocked');
  assert(!f.events.some(e => e.name === 'allit_save_conversation'));
});

test('network retries use the same batch in memory and a definitive RPC rejection never falls back', async () => {
  const f = fixture();
  await f.activate();
  const repo = f.create(f.rpc);
  f.onSave(() => { throw new Error('offline'); });
  await assert.rejects(repo.record(repo.open('char1'), turn, 'user', 'reply'), /저장하지 못했어요/);
  const sends = f.events.filter(e => e.name === 'allit_save_conversation');
  assert.equal(sends.length, 2);
  assert.equal(sends[0].args.batch, sends[1].args.batch);
  assert.deepEqual([...f.storage.values()], [legacy, legacy]);
  f.events.length = 0;
  f.onSave(() => ({ data: null, error: { code: '42501' }, status: 403 }));
  assert.equal(await repo.record(repo.open('char1'), turn, 'user', 'reply'), false);
  assert.equal(f.events.filter(e => e.name === 'allit_save_conversation').length, 1);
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
    '../account/client': { newId: () => turn },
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

test('withdrawal blocks new saves while in progress and after an ambiguous failure', async () => {
  const policy = run('src/features/account/conversationMemoryPolicy.ts');
  const { createConversationRpc } = run('src/features/account/conversationRpc.ts', {
    './conversationMemoryPolicy': policy,
  }, { AbortController, AbortSignal });
  let release, sends = 0;
  const rpc = createConversationRpc(account, async (_account, name) => {
    if (name === 'allit_get_consent') return ok([row]);
    if (name === 'allit_set_consent') return new Promise(resolve => { release = resolve; });
    sends++;
    return ok(1);
  }, memoryWithdrawals());
  const withdrawal = rpc.setConsent({ version: row.version, choice: 'withdrawn', requestId: turn, expectedRevision: 1 });
  const args = [{ accountId: account, id: other, character: 'char1' }, { state: 'confirmed', accountId: account, generation },
    [{ turn_id: turn, role: 'user', content: 'user', created_at: new Date().toISOString() }]];
  assert.equal(await rpc.save(...args), 'blocked');
  await tick();
  release({ data: null, error: { code: 'NETWORK' } });
  assert.equal(await withdrawal, false);
  assert.equal(await rpc.save(...args), 'blocked');
  assert.equal(sends, 0);
});

test('real transport checks the expected account and pins the authenticated token before RPC dispatch', async () => {
  let current = { user: { id: account }, access_token: 'synthetic-a' };
  let capturedToken, routed = 0;
  const { createSupabaseAccountRpc } = run('src/features/account/conversationRpc.ts', {
    '@supabase/supabase-js': { createClient: (_url, _key, options) => ({
      rpc: () => ({ async abortSignal() {
        current = { user: { id: other }, access_token: 'synthetic-b' };
        capturedToken = await options.accessToken();
        routed++;
        return ok([]);
      } }),
    }) },
  });
  const client = { auth: { async getSession() { return ok({ session: current }); } } };
  const rpc = createSupabaseAccountRpc(client, 'synthetic', 'synthetic');
  const signal = new AbortController().signal;
  await rpc(account, 'allit_get_consent', { target_item: 'conversation_memory' }, signal);
  assert.equal(capturedToken, 'synthetic-a');
  assert.equal((await rpc(account, 'allit_get_consent', { target_item: 'conversation_memory' }, signal)).error.code, '42501');
  assert.equal(routed, 1);
});

const withdrawalId = '77777777-7777-4777-8777-777777777777';
const freshRequestId = '88888888-8888-4888-8888-888888888888';
const consentRequest = { version: row.version, choice: 'granted', requestId: turn, expectedRevision: 0 };
const withdrawalRequest = { version: row.version, choice: 'withdrawn', requestId: withdrawalId, expectedRevision: 1 };
const regrantRequest = { version: row.version, choice: 'granted', requestId: freshRequestId, expectedRevision: 2 };
const withdrawnRow = { ...row, decision: 'withdrawn', generation: null, revision: 2 };
const regrantedRow = { ...row, generation: nextGeneration, revision: 3 };
const tick = () => new Promise(resolve => setImmediate(resolve));

function loadControlledRpc() {
  const policy = run('src/features/account/conversationMemoryPolicy.ts');
  return run('src/features/account/conversationRpc.ts',
    { './conversationMemoryPolicy': policy }, { AbortController, AbortSignal }).createConversationRpc;
}

const sharedControlledRpc = loadControlledRpc();
function controlledConsent(owner = account, store = memoryWithdrawals(), createConversationRpc = sharedControlledRpc) {
  const pending = [];
  let server = row, saves = 0, deferLookup = false, deferSave = false;
  const rpc = createConversationRpc(owner, (caller, name, args, signal) => {
    assert.equal(caller, owner);
    if (name === 'allit_get_consent' && !deferLookup) return Promise.resolve(ok(server ? [server] : []));
    if (name === 'allit_save_conversation') { saves++; if (!deferSave) return Promise.resolve(ok(1)); }
    return new Promise(resolve => { pending.push({ name, args, signal, resolve }); });
  }, store);
  const save = (id = generation) => rpc.save({ accountId: owner, id: turn, character: 'char1' },
    { state: 'confirmed', accountId: owner, generation: id },
    [{ turn_id: turn, role: 'user', content: 'synthetic', created_at: new Date().toISOString() }]);
  return { rpc, pending, save, count: () => saves, server: value => { server = value; },
    deferLookup: () => { deferLookup = true; }, deferSave: () => { deferSave = true; } };
}

async function activateControlled(f) {
  f.server(undefined);
  const grant = f.rpc.setConsent(consentRequest);
  await tick();
  f.server(row);
  f.pending.shift().resolve(ok(generation));
  assert.equal(await grant, true);
}

for (const failFirst of [false, true]) {
  test(`delayed grant cannot resume saving when withdrawal ${failFirst ? 'has failed' : 'is in flight'}`, async () => {
    const f = controlledConsent();
    f.server(undefined);
    const old = f.rpc.setConsent(consentRequest);
    await tick();
    f.server(row);
    const withdrawal = f.rpc.setConsent(withdrawalRequest);
    await tick();
    assert.equal(f.pending[0].signal.aborted, true);
    const failWithdrawal = () => f.pending[1].resolve({ data: null, error: { code: 'NETWORK' } });
    if (failFirst) {
      failWithdrawal();
      assert.equal(await withdrawal, false);
    }
    f.pending[0].resolve(ok(generation));
    assert.equal(await old, false);
    assert.equal((await f.rpc.lookup()).consent.state, 'confirmed');
    assert.equal(await f.rpc.setConsent(consentRequest), false);
    assert.equal(await f.save(), 'blocked');
    assert.equal(f.pending.length, 2);
    if (!failFirst) {
      failWithdrawal();
      assert.equal(await withdrawal, false);
    }
    assert.equal(await f.save(), 'blocked');
    assert.equal(f.count(), 0);
  });
}

test('historical grant receipt cannot lift withdrawal; explicit fresh grant plus a new matching state can', async () => {
  const f = controlledConsent();
  const withdrawal = f.rpc.setConsent(withdrawalRequest);
  await tick();
  f.pending.shift().resolve({ data: null, error: { code: 'NETWORK' } });
  assert.equal(await withdrawal, false);
  assert.equal(await f.rpc.setConsent(consentRequest), false);
  assert.equal(await f.save(), 'blocked');

  f.server(withdrawnRow);
  const recovery = f.rpc.retryWithdrawal();
  await tick();
  f.pending.shift().resolve(ok(generation));
  assert.equal(await recovery, 'confirmed');
  const replay = f.rpc.setConsent(regrantRequest);
  await tick();
  f.pending.shift().resolve(ok(generation));
  assert.equal(await replay, false);
  assert.equal(await f.save(), 'blocked');

  const fresh = f.rpc.setConsent({ ...regrantRequest, requestId: '99999999-9999-4999-8999-999999999999' });
  await tick();
  f.server(regrantedRow);
  f.pending.shift().resolve(ok(nextGeneration));
  assert.equal(await fresh, true);
  assert.equal(await f.save(nextGeneration), 'saved');
  assert.equal(f.count(), 1);
});

test('logout invalidation drops late regrant verification and does not change another account', async () => {
  const a = controlledConsent();
  const b = controlledConsent(other);
  const withdrawal = a.rpc.setConsent(withdrawalRequest);
  await tick();
  a.server(withdrawnRow);
  a.pending.shift().resolve(ok(generation));
  assert.equal(await withdrawal, true);

  const fresh = a.rpc.setConsent(regrantRequest);
  await tick();
  a.deferLookup();
  a.pending.shift().resolve(ok(nextGeneration));
  await tick();
  assert.equal(a.pending[0].name, 'allit_get_consent');
  a.rpc.invalidate();
  assert.equal(a.pending[0].signal.aborted, true);
  a.pending.shift().resolve(ok([regrantedRow]));
  assert.equal(await fresh, false);
  assert.equal(await a.save(nextGeneration), 'blocked');
  assert.equal(await b.save(), 'blocked');
  await activateControlled(b);
  assert.equal(await b.save(), 'saved');
  assert.equal(a.count(), 0);
  assert.equal(b.count(), 1);
});

test('persisted pending withdrawal survives reconnect, account switch and adapter recreation', async () => {
  const store = memoryWithdrawals();
  const a = controlledConsent(account, store);
  const begun = a.rpc.setConsent(withdrawalRequest);
  await tick();
  assert.equal(store.entries.get(account).status, 'pending');
  assert.deepEqual(Object.keys(store.entries.get(account)).sort(),
    ['choice', 'createdAt', 'expectedRevision', 'requestId', 'status', 'version']);
  a.rpc.invalidate();
  const b = controlledConsent(other, store);
  assert.equal(await b.save(), 'blocked');
  await activateControlled(b);
  assert.equal(await b.save(), 'saved');
  const restarted = controlledConsent(account, store);
  assert.equal(await restarted.save(), 'blocked');
  a.pending.shift().resolve(ok(nextGeneration));
  assert.equal(await begun, false);
  assert.equal(store.entries.get(account).status, 'pending');

  const retry = restarted.rpc.retryWithdrawal();
  await tick();
  assert.equal(restarted.pending[0].args.request_key, withdrawalRequest.requestId);
  restarted.server(withdrawnRow);
  restarted.pending.shift().resolve(ok(nextGeneration));
  assert.equal(await retry, 'confirmed');
  assert.equal(store.entries.get(account).status, 'confirmed');
  assert.equal(await restarted.save(), 'blocked');

  const relogged = controlledConsent(account, store);
  relogged.server(withdrawnRow);
  const fresh = relogged.rpc.setConsent(regrantRequest);
  await tick();
  relogged.server(regrantedRow);
  relogged.pending.shift().resolve(ok(nextGeneration));
  assert.equal(await fresh, true);
  assert.equal(store.entries.get(account).status, 'authorized');
  assert.equal(await relogged.save(nextGeneration), 'saved');
});

test('stale withdrawal receipt and storage failure keep saving disabled', async () => {
  const store = memoryWithdrawals();
  const first = controlledConsent(account, store);
  const withdrawal = first.rpc.setConsent(withdrawalRequest);
  await tick();
  first.pending.shift().resolve({ data: null, error: { code: 'NETWORK' } });
  assert.equal(await withdrawal, false);

  const second = controlledConsent(account, store);
  second.server(regrantedRow);
  const retry = second.rpc.retryWithdrawal();
  await tick();
  assert.equal(second.pending[0].args.request_key, withdrawalRequest.requestId);
  second.pending.shift().resolve({ data: null, error: { code: '22023' } });
  assert.equal(await retry, 'stale');
  assert.equal(await second.save(nextGeneration), 'blocked');
  assert.equal(store.entries.get(account).status, 'pending');

  const broken = controlledConsent(account, {
    coordinationScope: {}, canSave: () => true,
    async read() { throw new Error('unavailable'); },
    async update() { throw new Error('unavailable'); },
  });
  assert.equal(await broken.rpc.setConsent(withdrawalRequest), false);
  assert.equal(await broken.rpc.retryWithdrawal(), 'pending');
  assert.equal(await broken.save(), 'blocked');
  assert.equal(broken.pending.length, 0);
  assert.equal(broken.count(), 0);
});

test('account deletion removes only the confirmed account record; failure and uncertainty preserve it', async () => {
  const { clearWithdrawalAfterAccountDeletion } = run('src/features/account/conversationWithdrawalStore.ts');
  const store = memoryWithdrawals();
  const a = controlledConsent(account, store);
  const b = controlledConsent(other, store);
  for (const f of [a, b]) {
    const pending = f.rpc.setConsent(withdrawalRequest);
    await tick();
    f.pending.shift().resolve({ data: null, error: { code: 'NETWORK' } });
    assert.equal(await pending, false);
    f.rpc.invalidate();
  }
  const original = store.entries.get(account);
  const otherRecord = store.entries.get(other);
  for (const result of [{ data: null, error: new Error('offline') }, { data: { deleted: false }, error: null },
    { data: { deleted: true }, error: new Error('unexpected error') }]) {
    assert.equal(await clearWithdrawalAfterAccountDeletion(store, account, result), 'unconfirmed');
    assert.equal(store.entries.get(account), original);
  }
  assert.equal(await clearWithdrawalAfterAccountDeletion({ update: async () => { throw new Error('disk'); } },
    account, { data: { deleted: true }, error: null }), 'cleanup-failed');
  assert.equal(store.entries.get(account), original);
  assert.equal(await clearWithdrawalAfterAccountDeletion(store, account, { data: { deleted: true }, error: null }), 'cleared');
  assert.equal(store.entries.has(account), false);
  assert.equal(store.entries.get(other), otherRecord);
  const reloggedB = controlledConsent(other, store);
  assert.equal(await reloggedB.save(), 'blocked');
  assert.equal(store.entries.get(other).status, 'pending');
});

test('storage loss or failed initial withdrawal write cannot authorize saving from an old server grant', async () => {
  const store = memoryWithdrawals();
  const a = controlledConsent(account, store);
  await activateControlled(a);
  assert.equal(await a.save(), 'saved');
  const withdrawal = a.rpc.setConsent(withdrawalRequest);
  await tick();
  store.entries.clear();
  a.rpc.invalidate();
  a.pending.shift().resolve(ok(nextGeneration));
  assert.equal(await withdrawal, false);
  const restarted = controlledConsent(account, store);
  assert.equal((await restarted.rpc.lookup()).consent.state, 'confirmed');
  assert.equal(await restarted.rpc.retryWithdrawal(), 'none');
  assert.equal(await restarted.save(), 'blocked');
  assert.equal(await restarted.rpc.setConsent({ ...consentRequest, expectedRevision: 1 }), false);
  assert.equal(restarted.count(), 0);

  const healthy = memoryWithdrawals();
  let failWrites = false;
  const brokenWrite = controlledConsent(account, { ...healthy, async update(owner, change) {
    if (failWrites) throw new Error('quota');
    return healthy.update(owner, change);
  } });
  await activateControlled(brokenWrite);
  failWrites = true;
  assert.equal(await brokenWrite.rpc.setConsent(withdrawalRequest), false);
  assert.equal(await brokenWrite.save(), 'blocked');
  assert.equal(await controlledConsent(account, healthy).save(), 'blocked');
});

test('a read failure after authorization disables saving even if the store later becomes readable', async () => {
  const store = memoryWithdrawals();
  let fail = false;
  const f = controlledConsent(account, { ...store, async read(owner) {
    if (fail) throw new Error('IDB read failed');
    return store.read(owner);
  } });
  await activateControlled(f);
  fail = true;
  assert.equal(await f.save(), 'blocked');
  fail = false;
  assert.equal(await f.save(), 'blocked');
  assert.equal(f.count(), 0);
});

test('storage loss during the same adapter lifetime invalidates its prior authorization', async () => {
  const store = memoryWithdrawals();
  const f = controlledConsent(account, store);
  await activateControlled(f);
  assert.equal(await f.save(), 'saved');
  store.entries.clear();
  assert.equal(await f.save(), 'blocked');
  assert.equal(f.count(), 1);
});

test('same-scope adapters stop immediately even when the withdrawal cannot be stored', async () => {
  const store = memoryWithdrawals();
  const a = controlledConsent(account, { ...store, async update() { throw new Error('quota'); } });
  const b = controlledConsent(account, store);
  await activateControlled(b);
  b.deferSave();
  const inFlight = b.save();
  await tick();
  assert.equal(b.pending[0].name, 'allit_save_conversation');
  const withdrawing = a.rpc.setConsent(withdrawalRequest);
  assert.equal(b.pending[0].signal.aborted, true);
  assert.equal(await b.save(), 'blocked');
  assert.equal(await withdrawing, false);
  assert.equal(store.entries.get(account).status, 'authorized');
  assert.equal((await b.rpc.lookup()).consent.state, 'confirmed');
  b.pending.shift().resolve(ok(1));
  assert.equal(await inFlight, 'blocked');
  a.rpc.invalidate();
  assert.equal(await b.save(), 'blocked');
  assert.equal(b.count(), 1);
});

test('a late grant in another adapter cannot clear a shared block; only a freshly verified generation is enabled', async () => {
  const store = memoryWithdrawals();
  const a = controlledConsent(account, store);
  const b = controlledConsent(account, store);
  b.server(undefined);
  const delayedGrant = b.rpc.setConsent(consentRequest);
  await tick();
  const withdrawal = a.rpc.setConsent(withdrawalRequest);
  await tick();
  assert.equal(b.pending[0].signal.aborted, true);
  b.pending.shift().resolve(ok(generation));
  assert.equal(await delayedGrant, false);
  assert.equal(await b.save(), 'blocked');

  a.server(withdrawnRow);
  a.pending.shift().resolve(ok(nextGeneration));
  assert.equal(await withdrawal, true);
  const newGrant = a.rpc.setConsent(regrantRequest);
  await tick();
  a.server(regrantedRow);
  a.pending.shift().resolve(ok(nextGeneration));
  assert.equal(await newGrant, true);
  assert.equal(await a.save(generation), 'blocked');
  assert.equal(await a.save(nextGeneration), 'saved');
  b.server(regrantedRow);
  assert.equal(await b.save(nextGeneration), 'blocked');
});

test('shared runtime gates distinct store wrappers by project and does not block other accounts or projects', async () => {
  const store = { ...memoryWithdrawals(), coordinationScope: 'project-alpha' };
  const sameProject = { ...store };
  const otherProject = { ...memoryWithdrawals(), coordinationScope: 'project-beta' };
  const a = controlledConsent(account, store);
  const same = controlledConsent(account, sameProject);
  const b = controlledConsent(other, store);
  const projectPeer = controlledConsent(account, otherProject);
  await activateControlled(same);
  await activateControlled(b);
  await activateControlled(projectPeer);
  const withdrawal = a.rpc.setConsent(withdrawalRequest);
  assert.equal(await same.save(), 'blocked');
  assert.equal(await b.save(), 'saved');
  assert.equal(await projectPeer.save(), 'saved');
  await tick();
  a.pending.shift().resolve({ data: null, error: { code: 'NETWORK' } });
  assert.equal(await withdrawal, false);
});

test('an isolated runtime without proven coordination stays blocked with no cross-context message', async () => {
  const store = { ...memoryWithdrawals(), coordinationScope: 'isolated-project', canSave: undefined };
  const first = controlledConsent(account, store);
  const isolated = controlledConsent(account, store, loadControlledRpc());
  await activateControlled(isolated);
  // No notifications are delivered between these module instances.
  assert.equal(await isolated.save(), 'blocked');
  const withdrawal = first.rpc.setConsent(withdrawalRequest);
  assert.equal(await isolated.save(), 'blocked');
  await tick();
  first.pending.shift().resolve({ data: null, error: { code: 'NETWORK' } });
  assert.equal(await withdrawal, false);
  assert.equal(await isolated.save(), 'blocked');
  assert.equal(isolated.count(), 0);
});

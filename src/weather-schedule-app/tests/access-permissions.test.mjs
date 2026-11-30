import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
import ts from 'typescript';

const read = path => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const code = ts.transpileModule(read('src/features/onboarding/accessPermissions.ts'), {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
}).outputText;
const context = { exports: {} };
vm.runInNewContext(code, context);
const { createAccessPermissions } = context.exports;

function fixture({ notifications = false, exact = false, microphone = false, allow = true } = {}) {
  const calls = [];
  const signal = new AbortController();
  const status = () => ({ notifications, exact });
  const flow = createAccessPermissions({
    async status() { calls.push('status'); return status(); },
    async requestNotifications() { calls.push('notifications'); notifications = allow; return status(); },
    async homeMicrophoneStatus() { calls.push('microphone-status'); return { granted: microphone }; },
    async openSettings({ kind }) { calls.push(kind); },
  }, async () => { calls.push('microphone'); return microphone = allow; });
  return { flow, calls, signal, grantExact: () => { exact = true; } };
}

test('requests sequentially, returns real state and never opens exact settings automatically', async () => {
  const { flow, calls, signal } = fixture();
  const result = await flow.request('consenting-account', signal.signal);
  assert.equal(result.alarms.notifications, true);
  assert.equal(result.microphone, true);
  assert.equal(result.alarms.exact, false);
  assert.deepEqual(calls, ['status', 'notifications', 'microphone-status', 'microphone', 'status', 'microphone-status']);
});

test('already granted permissions never re-prompt, and absent consent skips microphone', async () => {
  const { flow, calls, signal } = fixture({ notifications: true, microphone: true });
  await flow.request('consenting-account', signal.signal);
  assert.deepEqual(calls, ['status', 'microphone-status', 'status', 'microphone-status']);
  calls.length = 0;
  await flow.request(undefined, signal.signal);
  assert.deepEqual(calls, ['status', 'status']);
});

test('denial stays denied, concurrent taps coalesce, and explicit retry is possible', async () => {
  const { flow, calls, signal } = fixture({ allow: false });
  const first = flow.request('consenting-account', signal.signal);
  assert.equal(first, flow.request('consenting-account', signal.signal));
  assert.equal(first, flow.refresh());
  assert.equal((await first).microphone, false);
  assert.equal(calls.filter(call => call === 'notifications').length, 1);
  assert.equal((await flow.request(undefined, signal.signal)).alarms.notifications, false);
  assert.equal(calls.filter(call => call === 'notifications').length, 2);
  assert.equal(calls.filter(call => call === 'microphone').length, 1);
});

test('explicit exact settings and return refresh read the OS without permission prompts', async () => {
  const { flow, calls, grantExact } = fixture();
  await flow.openExactSettings();
  grantExact();
  assert.equal((await flow.refresh()).alarms.exact, true);
  await flow.openExactSettings();
  assert.deepEqual(calls, ['status', 'exact', 'status', 'status']);
});

test('unsupported platforms and a cancelled flow never call a permission request', async () => {
  const { flow, calls, signal } = fixture();
  signal.abort();
  assert.equal(await flow.request('consenting-account', signal.signal), undefined);
  assert.deepEqual(calls, []);
  const unsupported = createAccessPermissions(null, assert.fail);
  assert.equal(await unsupported.request(undefined, new AbortController().signal), undefined);
  await unsupported.openExactSettings();
  assert.doesNotMatch(read('dev/onboarding/index.tsx'), /AndroidAccessPermissionDialog/);
  assert.match(read('src/components/onboarding/AndroidAccessPermissionDialog.tsx'), /consent === 'granted' \? accountId : undefined/);
});

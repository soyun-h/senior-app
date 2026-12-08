import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
import ts from 'typescript';

const read = path => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const source = ts.transpileModule(read('src/features/avatar/homeVoiceConsent.ts'), {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
}).outputText;

function fixture() {
  const storage = new Map([['allit:home-auto-voice:v1:alice', 'on']]);
  let permission = true;
  let prompts = 0;
  const context = { exports: {}, require: name => name === '../android/bridge' ? {
    android: { async requestHomeMicrophone() { prompts++; return { granted: permission }; } },
  } : {
    __esModule: true,
    default: {
      async getItem(key) { return storage.get(key); },
      async setItem(key, value) { storage.set(key, value); },
    },
  } };
  vm.runInNewContext(source, context);
  return { ...context.exports, prompts: () => prompts, denyPermission: () => { permission = false; } };
}

test('old toggle, anonymous sessions and a disconnected permission flow cannot enable automatic listening', async () => {
  const api = fixture();
  assert.equal(await api.readHomeVoiceConsent('alice'), 'undecided');
  assert.equal(await api.readHomeVoiceConsent(undefined), 'undecided');
  assert.equal(api.homeVoiceAllowed(false, 'granted'), false);
  for (const state of ['undecided', 'declined']) assert.equal(api.homeVoiceAllowed(true, state), false);
  assert.equal(api.homeVoiceAllowed(true, 'granted'), true);
  assert.equal(await api.requestHomeVoiceMicrophone('alice'), false);
  assert.equal(api.prompts(), 0);
});

test('a distinct explicit consent precedes the OS request, and denial does not rewrite consent', async () => {
  const api = fixture();
  await api.saveHomeVoiceConsent('alice', 'granted');
  assert.equal(api.prompts(), 0);
  api.denyPermission();
  assert.equal(await api.requestHomeVoiceMicrophone('alice'), false);
  assert.equal(api.prompts(), 1);
  assert.equal(await api.readHomeVoiceConsent('alice'), 'granted');
});

test('consent is isolated per account and withdrawal notifies the active consumer', async () => {
  const api = fixture();
  await api.saveHomeVoiceConsent('alice', 'granted');
  assert.equal(await api.readHomeVoiceConsent('bob'), 'undecided');
  const events = [];
  const unsubscribe = api.onHomeVoiceConsentChange((...event) => events.push(event));
  await api.saveHomeVoiceConsent('alice', 'declined');
  assert.deepEqual(events, [['alice', 'declined']]);
  unsubscribe();
  assert.equal(await api.readHomeVoiceConsent('alice'), 'declined');
  assert.equal(await api.requestHomeVoiceMicrophone('alice'), false);
  assert.equal(api.prompts(), 0);
  await assert.rejects(api.saveHomeVoiceConsent('', 'granted'), /로그인/);
});

test('the retired settings route cannot open controls, and home checks native permission before recognition', () => {
  const app = read('App.tsx');
  assert.match(app, /onHomeVoice=\{ignoreRetiredVoiceMenu\}/);
  assert.doesNotMatch(app, /textComposerOpen=|voiceConsentControlsConnected=/);
  const home = read('src/screens/HomeScreen.tsx');
  assert.match(home, /voiceConsentControlsConnected = false/);
  assert.match(home, /voice\.submit\(draft\)/);
  const hook = read('src/features/avatar/useHomeVoiceConversation.ts');
  assert.match(hook, /if \(!automatic \|\| !foreground \|\| !android\) return/);
  assert.match(hook, /homeMicrophoneStatus\(\)[\s\S]*await listenForTurns/);
  assert.doesNotMatch(hook, /requestHomeMicrophone/);
});

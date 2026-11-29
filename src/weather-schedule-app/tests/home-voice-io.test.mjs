import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import vm from 'node:vm';
import ts from 'typescript';

const code = ts.transpileModule(readFileSync(new URL('../src/features/avatar/voiceIO.ts', import.meta.url), 'utf8'), {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
}).outputText;

function fixture() {
  const listeners = new Map();
  let recognition, speech, stopped;
  const bridge = {
    addListener: async (event, callback) => {
      listeners.set(event, callback);
      return { ready: Promise.resolve(), remove: async () => { listeners.delete(event); } };
    },
    recognizeOnHome({ key }) {
      return new Promise(resolve => { recognition = { key, resolve }; });
    },
    async stopHomeRecognition({ key }) {
      stopped = key;
      recognition.resolve({});
    },
    speak({ key }) {
      return new Promise(resolve => { speech = { key, resolve }; });
    },
    async stopVoice({ key }) {
      stopped = key;
      speech.resolve();
    },
  };
  const context = { exports: {}, require: () => ({ android: bridge }), setTimeout, clearTimeout };
  vm.runInNewContext(code, context);
  return {
    api: context.exports, listeners, recognition: () => recognition, speech: () => speech, stopped: () => stopped,
    emit: (event, details) => listeners.get(event)?.(details),
  };
}

test('home recognition publishes only current-session partials and returns the final text', async () => {
  const system = fixture();
  const progress = [];
  const session = new AbortController();
  const pending = system.api.recognizeKorean(session.signal, (...parts) => progress.push(parts));
  await new Promise(resolve => setImmediate(resolve));
  const { key, resolve } = system.recognition();
  system.emit('recognitionProgress', { key: 'previous', phase: 'partial', text: '이전 입력' });
  system.emit('recognitionProgress', { key, phase: 'listening' });
  system.emit('recognitionProgress', { key, phase: 'partial', text: '오늘' });
  resolve({ text: '오늘 날씨' });
  assert.equal(await pending, '오늘 날씨');
  assert.deepEqual(progress, [['listening', undefined], ['partial', '오늘']]);
  assert.equal(system.listeners.size, 0);
});

test('stopping home recognition cancels the active native session and removes its listener', async () => {
  const system = fixture();
  const session = new AbortController();
  const pending = system.api.recognizeKorean(session.signal);
  await new Promise(resolve => setImmediate(resolve));
  session.abort();
  assert.equal(await pending, undefined);
  assert.equal(system.stopped(), system.recognition().key);
  assert.equal(system.listeners.size, 0);
});

test('TTS progress and cancellation belong to the current answer', async () => {
  const system = fixture();
  const progress = [];
  const session = new AbortController();
  const pending = system.api.speakKorean('오늘도 반가워요.', session.signal, (...parts) => progress.push(parts));
  await new Promise(resolve => setImmediate(resolve));
  const { key } = system.speech();
  system.emit('speechProgress', { key: 'previous', phase: 'range', start: 90 });
  system.emit('speechProgress', { key, phase: 'start' });
  system.emit('speechProgress', { key, phase: 'range', start: 4 });
  session.abort();
  system.emit('speechProgress', { key, phase: 'range', start: 6 });
  await pending;
  assert.deepEqual(progress, [['start', undefined], ['range', 4]]);
  assert.equal(system.stopped(), key);
  assert.equal(system.listeners.size, 0);
});

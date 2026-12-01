import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
import ts from 'typescript';

const code = ts.transpileModule(readFileSync(new URL('../src/features/avatar/homeVoiceLoop.ts', import.meta.url), 'utf8'), {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
}).outputText;

function load() {
  const context = { exports: {}, setTimeout, clearTimeout };
  vm.runInNewContext(code, context);
  return context.exports;
}

test('a turn waits for TTS to finish before starting another recognition', async () => {
  const { listenForTurns } = load();
  const controller = new AbortController();
  const events = [];
  let finishSpeech;
  const pending = listenForTurns(controller.signal, async () => {
    events.push('recognition');
    if (events.length > 1) controller.abort();
    return '오늘 날씨';
  }, async text => {
    events.push(text);
    await new Promise(resolve => { finishSpeech = resolve; });
  }, async ms => { events.push(ms); });
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(events, ['recognition', '오늘 날씨']);
  finishSpeech();
  await pending;
  assert.deepEqual(events, ['recognition', '오늘 날씨', 650, 'recognition']);
});

test('silence backs off and stops after four empty sessions', async () => {
  const { listenForTurns } = load();
  const controller = new AbortController();
  const delays = [];
  let attempts = 0;
  await assert.rejects(listenForTurns(controller.signal, async () => { attempts++; }, assert.fail,
    async ms => { delays.push(ms); }), /말이 들리지 않아/);
  assert.equal(attempts, 4);
  assert.deepEqual(delays, [1500, 3000, 4500]);
});

test('recognition errors stop the loop, and cancelled results are ignored', async () => {
  const { listenForTurns } = load();
  const controller = new AbortController();
  let attempts = 0;
  await assert.rejects(listenForTurns(controller.signal, async () => { attempts++; throw new Error('permission'); },
    assert.fail, assert.fail), /permission/);
  assert.equal(attempts, 1);
  await listenForTurns(controller.signal, async () => { controller.abort(); return 'late result'; }, assert.fail, assert.fail);
});

test('a remounted home waits for previous native cancellation before starting', async () => {
  const { runHomeVoice } = load();
  const events = [];
  let cancelComplete;
  const previous = runHomeVoice(async () => {
    events.push('old');
    await new Promise(resolve => { cancelComplete = resolve; });
    events.push('stopped');
  });
  const next = runHomeVoice(async () => { events.push('new'); });
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(events, ['old']);
  cancelComplete();
  await Promise.all([previous, next]);
  assert.deepEqual(events, ['old', 'stopped', 'new']);
});

test('leaving home interrupts the silence backoff immediately', async () => {
  const { listenForTurns } = load();
  const controller = new AbortController();
  let attempts = 0;
  const pending = listenForTurns(controller.signal, async () => { attempts++; }, assert.fail);
  await new Promise(resolve => setImmediate(resolve));
  controller.abort();
  await pending;
  assert.equal(attempts, 1);
});

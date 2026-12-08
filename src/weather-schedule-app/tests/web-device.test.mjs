import assert from 'node:assert/strict';
import { test } from 'node:test';
import { pickPhotoFromGallery, sharePhoto, startForegroundAlarms, upcomingAlarms, webDeviceAvailable } from '../src/features/web/webDevice.ts';

function fakeTimers() {
  const queue = [];
  return {
    queue,
    set(fn, ms) { const h = { fn, ms }; queue.push(h); return h; },
    clear(h) { const i = queue.indexOf(h); if (i >= 0) queue.splice(i, 1); },
    run() { const items = queue.splice(0); for (const h of items) h.fn(); },
  };
}

test('web device parts stay quiet outside a browser', async () => {
  assert.equal(webDeviceAvailable(), false);
  assert.equal(await pickPhotoFromGallery(), undefined);
  assert.equal(await sharePhoto('none', 'hi'), false);
});

test('upcoming alarms keep recent and future ones in time order', () => {
  const now = 1_000_000;
  const list = upcomingAlarms([{ key: 'late', at: now + 5000 }, { key: 'old', at: now - 3_600_000 }, { key: 'soon', at: now + 1000 }, { key: 'missed', at: now - 60_000 }], now);
  assert.deepEqual(list.map(a => a.key), ['missed', 'soon', 'late']);
});

test('foreground alarms ring once each at their time and stop cleanly', () => {
  const timers = fakeTimers();
  const now = 1_000_000;
  const rang = [];
  const stop = startForegroundAlarms([{ key: 'a', at: now + 1000 }, { key: 'b', at: now - 1000 }, { key: 'old', at: now - 3_600_000 }], key => rang.push(key), () => now, timers);
  assert.deepEqual(timers.queue.map(h => h.ms).sort((x, y) => x - y), [0, 1000]);
  timers.run();
  assert.deepEqual(rang.sort(), ['a', 'b']);
  stop();
  assert.equal(timers.queue.length, 0);
});

test('far-away alarms wait in day-sized steps instead of firing early', () => {
  const timers = fakeTimers();
  let now = 0;
  const rang = [];
  startForegroundAlarms([{ key: 'far', at: 40 * 86_400_000 }], key => rang.push(key), () => now, timers);
  assert.equal(timers.queue[0].ms, 86_400_000);
  now = 86_400_000; timers.run();
  assert.deepEqual(rang, []);
  assert.equal(timers.queue.length, 1);
});

test('web alarms are made only for enabled, unfinished schedules on their days', async () => {
  const { webAlarmsFor } = await import('../src/features/web/webDevice.ts');
  const base = { hour: 9, minute: 5, notificationsEnabled: true, completedDates: [] };
  const list = webAlarmsFor([
    { ...base, id: 'a' },
    { ...base, id: 'off', notificationsEnabled: false },
    { ...base, id: 'done', completedDates: ['2026-12-01'] },
    { ...base, id: 'other-day' },
  ], ['2026-12-01'], (s) => s.id !== 'other-day');
  assert.deepEqual(list.map(a => a.key), ['web-a@2026-12-01']);
  assert.equal(list[0].at, Date.parse('2026-12-01T00:05:00Z'));
});

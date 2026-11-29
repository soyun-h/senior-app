import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { birthdayLines } from '../src/features/avatar/birthdayGreeting.ts';
import { HOLIDAYS, holidayLines, holidayOn, homeEvent } from '../src/features/avatar/homeEvents.ts';
import { homeDialogue } from '../src/features/avatar/homeDialoguePresentation.ts';

const at = (year, month, day, hour = 9) => new Date(year, month - 1, day, hour);
const ids = ['char1', 'char2', 'char3', 'char4', 'char5'];

test('seollal and chuseok last three days: the day before, the day, and the day after', () => {
  assert.equal(holidayOn(at(2027, 2, 6)), 'seollal');
  assert.equal(holidayOn(at(2027, 2, 7)), 'seollal');
  assert.equal(holidayOn(at(2027, 2, 8, 23)), 'seollal');
  assert.equal(holidayOn(at(2027, 2, 9)), undefined);
  assert.equal(holidayOn(at(2027, 9, 14)), 'chuseok');
  assert.equal(holidayOn(at(2027, 9, 16)), 'chuseok');
  assert.equal(holidayOn(at(2027, 9, 17)), undefined);
  assert.equal(holidayOn(at(2028, 1, 25)), 'seollal');
  assert.equal(holidayOn(at(2027, 5, 5)), undefined);
});

test('holiday event uses the hanbok image and a holiday line for every character', () => {
  for (const id of ids) {
    const seollal = homeEvent(id, { now: at(2027, 2, 7) });
    assert.deepEqual(seollal, { kind: 'seollal', key: 'seollal:2027-02-07', text: holidayLines.seollal[id], pose: 'hanbok' });
    assert.match(seollal.text, /새해 복/);
    const chuseok = homeEvent(id, { now: at(2027, 9, 15) });
    assert.equal(chuseok.pose, 'hanbok');
    assert.match(chuseok.text, /송편/);
  }
  assert.equal(new Set(Object.values(holidayLines.seollal)).size, 5);
  assert.equal(new Set(Object.values(holidayLines.chuseok)).size, 5);
});

test('birthday event uses the cake image, and wins when it falls on a holiday', () => {
  const event = homeEvent('char3', { birthday: '1950-02-07', now: at(2027, 2, 7) });
  assert.deepEqual(event, { kind: 'birthday', key: 'birthday:2027-02-07', text: birthdayLines.char3, pose: 'birthday' });
  assert.equal(homeEvent('char3', { birthday: '1950-03-01', now: at(2027, 3, 2) }), undefined);
});

test('the first home line is still the usual weather or greeting line on event days', () => {
  const context = { schedules: [], condition: 'rain', birthday: '1948-03-15', now: at(2027, 3, 15, 10) };
  assert.equal(homeDialogue('char1', context).situation, 'rain');
  assert.equal(homeDialogue('char1', { ...context, condition: 'clear', now: at(2027, 2, 7, 10) }).situation, 'greeting');
});

test('every year in the holiday table has valid dates', () => {
  for (const [year, days] of Object.entries(HOLIDAYS)) {
    for (const value of Object.values(days)) {
      const [month, day] = value.split('-').map(Number);
      const date = new Date(Number(year), month - 1, day);
      assert.equal(date.getMonth() + 1, month, `${year} ${value}`);
    }
  }
});

test('every character has a hanbok image and outline', () => {
  const assets = readFileSync(new URL('../src/features/avatar/characterAssets.ts', import.meta.url), 'utf8');
  const outlines = JSON.parse(readFileSync(new URL('../src/features/avatar/characterOutlines.json', import.meta.url), 'utf8'));
  for (const id of ids) {
    assert.ok(assets.includes(`hanbok: require('../../../assets/characters/${id}/${id}_idle_hanbok.jpg')`), id);
    const outline = outlines[`${id}_idle_hanbok`];
    assert.ok(outline && outline.width === 810 && outline.height === 1080 && outline.path.startsWith('M'), id);
  }
});

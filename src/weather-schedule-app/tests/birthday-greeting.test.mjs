import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { birthdayLines, isBirthday } from '../src/features/avatar/birthdayGreeting.ts';
import { homeDialogue } from '../src/features/avatar/homeDialoguePresentation.ts';
import { homeEvent } from '../src/features/avatar/homeEvents.ts';

const at = (month, day, hour = 9) => new Date(2027, month - 1, day, hour);

test('birthday is matched by month and day, with or without a year', () => {
  assert.equal(isBirthday('1948-03-15', at(3, 15)), true);
  assert.equal(isBirthday('03-15', at(3, 15)), true);
  assert.equal(isBirthday('1948-03-15', at(3, 16)), false);
  assert.equal(isBirthday(undefined, at(3, 15)), false);
  assert.equal(isBirthday('', at(3, 15)), false);
  assert.equal(isBirthday('not a date', at(3, 15)), false);
});

test('a February 29 birthday is celebrated on February 28 in common years', () => {
  assert.equal(isBirthday('1944-02-29', new Date(2027, 1, 28)), true);
  assert.equal(isBirthday('1944-02-29', new Date(2028, 1, 28)), false);
  assert.equal(isBirthday('1944-02-29', new Date(2028, 1, 29)), true);
});

test('on the birthday the first line is still the weather line, then the birthday event follows', () => {
  const busy = { schedules: [{ time: '8:00', completed: false }], condition: 'thunder', birthday: '1948-03-15' };
  for (const id of Object.keys(birthdayLines)) {
    assert.equal(homeDialogue(id, { ...busy, now: at(3, 15, 23) }).situation, 'thunder');
    const event = homeEvent(id, { birthday: busy.birthday, now: at(3, 15, 23) });
    assert.equal(event.kind, 'birthday');
    assert.equal(event.pose, 'birthday');
    assert.equal(event.text, birthdayLines[id]);
  }
  assert.equal(homeEvent('char1', { birthday: busy.birthday, now: at(3, 16, 23) }), undefined);
});

test('five different birthday lines, and every character has a birthday image and outline', () => {
  assert.equal(new Set(Object.values(birthdayLines)).size, 5);
  const assets = readFileSync(new URL('../src/features/avatar/characterAssets.ts', import.meta.url), 'utf8');
  const outlines = JSON.parse(readFileSync(new URL('../src/features/avatar/characterOutlines.json', import.meta.url), 'utf8'));
  for (const id of Object.keys(birthdayLines)) {
    assert.ok(assets.includes(`birthday: require('../../../assets/characters/${id}/${id}_birthday.jpg')`), id);
    const outline = outlines[`${id}_birthday`];
    assert.ok(outline && outline.width === 810 && outline.height === 1080 && outline.path.startsWith('M'), id);
  }
});

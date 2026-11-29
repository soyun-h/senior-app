import assert from 'node:assert/strict';
import { test } from 'node:test';
import { layoutSpeechLines, speechScrollOffset, spokenCharacter } from '../src/features/avatar/speechScroll.ts';

const text = '나 · 안녕하세요\n안녕하세요. 반가워요. 좋은 하루 보내세요.';
const pieces = ['나 · 안녕하세요\n', '안녕하세요. 반가워요.', '좋은 하루 보내세요.'];
const lines = layoutSpeechLines(text, pieces.map((line, index) => ({ text: line, y: index * 26, height: 26 })));

test('spoken ranges align to visible line starts, including a user transcript prefix', () => {
  assert.equal(lines[1].start, text.indexOf(pieces[1]));
  assert.equal(lines[2].start, text.indexOf(pieces[2]));
  assert.equal(speechScrollOffset(lines, lines[2].start + 2, 0, 52, 78), 26);
  assert.equal(speechScrollOffset(lines, lines[1].start, 26, 52, 78), undefined);
  assert.equal(speechScrollOffset(lines, 0, 26, 52, 78), 0);
});

test('short answers and already visible lines do not scroll', () => {
  assert.equal(speechScrollOffset(lines, 20, 0, 85, 78), undefined);
  assert.equal(speechScrollOffset(lines, 0, 0, 52, 78), undefined);
});

test('a real range takes precedence over the bounded start-based estimate', () => {
  assert.equal(spokenCharacter({ startedAt: 1000 }, 20, 1400), undefined);
  assert.equal(spokenCharacter({ startedAt: 1000 }, 20, 1900), 6);
  assert.equal(spokenCharacter({ startedAt: 1000, range: 2 }, 20, 4000), 2);
  assert.equal(spokenCharacter({ startedAt: 1000 }, 20, 25000), 19);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { classifyVideoCallAnswer, videoCallScript } from '../src/features/android/videoCall.ts';

test('accepts clear affirmative photo responses', () => {
  for (const value of ['네.', '응', '좋아요', '할게요', '사진 찍을게요']) {
    assert.equal(classifyVideoCallAnswer(value), 'photo');
  }
});

test('negative wording takes precedence over positive words', () => {
  for (const value of ['아니요', '싫어요', '안 할래요', '건너뛸게요', '네, 사진은 안 찍을게요', '좋아요, 그렇지만 하지 마세요']) {
    assert.equal(classifyVideoCallAnswer(value), 'skip');
  }
});

test('ambiguous or empty responses require a choice', () => {
  for (const value of [undefined, ' ', '음', '나중에 생각해 볼게요', '네? 다시 말씀해 주세요']) {
    assert.equal(classifyVideoCallAnswer(value), undefined);
  }
});

test('script includes the actual occurrence and no hard-coded medication', () => {
  const script = videoCallScript('산책하기', '오후 6:00');
  assert.match(script[1], /오후 6:00.*산책하기/u);
  assert.match(script[2], /사진으로 기록/u);
});

test('long titles are read in short captions with the photo question last', () => {
  const script = videoCallScript('가나다라마바사'.repeat(11), '오후 6:00');
  assert(script.length > 3);
  assert(script.slice(1, -1).every(line => line.length <= 31));
  assert.match(script.at(-1), /사진으로 기록/u);
});

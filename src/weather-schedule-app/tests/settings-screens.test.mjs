import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { clampBirthDay, dayValues, loginLabel, MONTH_VALUES, yearValues } from '../src/features/settings/settingsFlow.ts';
import { MEMORY_TEXT, memoryConsentLink, memoryMenuDetail } from '../src/features/settings/memoryConsent.ts';
import { DEFAULT_PREFERENCES, parsePreferences, scaled, voiceRate, voiceVolume } from '../src/features/settings/preferences.ts';

const read = path => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

test('birth date wheel values', () => {
  const years = yearValues(new Date(2026, 10, 30));
  assert.equal(years[0], '2026');
  assert.equal(years.at(-1), '1920');
  assert.equal(MONTH_VALUES.length, 12);
  assert.equal(dayValues('1968', '2').length, 29);
  assert.equal(dayValues('1967', '2').length, 28);
  assert.deepEqual(clampBirthDay({ year: '1967', month: '2', day: '30' }), { year: '1967', month: '2', day: '28' });
  assert.deepEqual(clampBirthDay({ year: '1968', month: '', day: '30' }), { year: '1968', month: '', day: '30' });
});

test('login label shows the provider', () => {
  assert.equal(loginLabel('kakao'), '카카오 로그인');
  assert.equal(loginLabel('google', 'a@b.com'), '구글 로그인 · a@b.com');
  assert.equal(loginLabel(undefined), undefined);
});

test('the settings menu keeps every existing function (team rule 3)', () => {
  const care = read('src/screens/AndroidCareScreen.tsx');
  const screens = read('src/features/settings/SettingsScreens.tsx');
  for (const label of ['사진 인증 기록', '알림 권한 요청', '알림 채널 설정', '알람 및 리마인더 설정', '전체 화면 알람 설정', '시험 알람 예약', '시험 알람 취소', '시험 카메라 열기'])
    assert.ok(care.includes(label), label);
  for (const label of ['회원정보', '캐릭터', '가족정보', '문의사항', '로그아웃', '동기화 다시 시도', '이 기기의 기존 자료 가져오기', '개인정보 처리방침', '회원 탈퇴',
    '계정과 데이터 최종 삭제', '부를 이름', '캐릭터 대답 소리로 듣기', '전화번호부에서 고르기', '기본 보호자로 지정'])
    assert.ok(screens.includes(label), label);
  assert.match(screens, /aitkdydwk2026@gmail\.com/);
  // 화면 글자에서 '말벗'·'아바타'는 모두 '캐릭터'로 바뀌었다.
  assert.doesNotMatch(care, /label: '말벗'/);
  assert.doesNotMatch(screens, /말벗|아바타/);
});

test('display preferences are read safely and change sizes and voice', () => {
  assert.deepEqual(parsePreferences(null), DEFAULT_PREFERENCES);
  assert.deepEqual(parsePreferences('not json'), DEFAULT_PREFERENCES);
  assert.deepEqual(parsePreferences('{"textSize":"huge","voiceSpeed":"slow"}'), { ...DEFAULT_PREFERENCES, voiceSpeed: 'slow' });
  const big = parsePreferences('{"textSize":"xlarge","voiceSpeed":"slow","voiceVolume":"low"}');
  assert.equal(scaled(17, DEFAULT_PREFERENCES), 17);
  assert.equal(scaled(17, big), 22);
  assert.ok(voiceRate(big) < 1);
  assert.ok(voiceVolume(big) < 1);
});

test('display settings page is reachable from the settings menu', () => {
  const care = read('src/screens/AndroidCareScreen.tsx');
  const screens = read('src/features/settings/SettingsScreens.tsx');
  const app = read('App.tsx');
  assert.match(screens, /label="보기·듣기"/);
  assert.match(care, /page === 'display'\) return <DisplaySettings/);
  assert.match(app, /screen === 'display'/);
  assert.match(read('src/features/avatar/useHomeDialogueAudio.ts'), /setPlaybackRate\(voiceRate/);
  assert.match(read('src/components/home/CharacterDialogue.tsx'), /scaled\(17, prefs\)/);
});

test('conversation memory screen covers every consent state and stays honest before it is connected', () => {
  for (const state of ['confirmed', 'denied', 'undecided', 'withdrawn', 'lookup-failed', 'unavailable']) assert.ok(MEMORY_TEXT[state].title, state);
  assert.equal(memoryConsentLink, null);
  assert.equal(memoryMenuDetail('unavailable'), '준비 중');
  assert.equal(memoryMenuDetail('confirmed'), '켜짐');
  assert.equal(memoryMenuDetail('withdrawn'), '꺼짐');
  const care = read('src/screens/AndroidCareScreen.tsx');
  const screens = read('src/features/settings/SettingsScreens.tsx');
  assert.match(screens, /label="대화 기억"/);
  assert.match(care, /page === 'memory' && account\) return <MemorySettingsPage/);
  assert.match(read('App.tsx'), /screen === 'memory'/);
  assert.match(screens, /기억 기능 끄기 \(동의 철회\)/);
});

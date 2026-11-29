/*
 * 생일 축하 화면.
 * 어르신 생일에 홈을 열면 첫 대사(날씨·인사)가 끝난 뒤, 캐릭터가 케이크를 든 이미지(`birthday` 자세)와 축하 대사를 잠깐 보여 준다(homeEvents.ts).
 * 생일 대사는 아직 녹음이 없어 대사창 글자로만 나온다. 녹음이 생기면 characterVoices.ts에 연결한다.
 */
import type { CharacterId } from './characterTypes.ts';

export const birthdayLines = {
  char1: '생신 축하드려요! 나비가 케이크 들고 왔어요. 오늘은 제일 행복한 하루 보내세요!',
  char2: '생신 축하드려요. 오늘은 할 일보다 즐거운 일을 먼저 챙기셔도 돼요.',
  char3: '생신 축하드려요. 오늘 하루 따뜻하고 건강하게, 마음껏 웃으며 보내세요.',
  char4: '생신 축하드려요! 오늘은 우리 주인공의 날이에요. 신나게 보내요!',
  char5: '생신 축하드려요. 케이크는 제가 골랐어요. 맛있게 드세요.',
} as const satisfies Record<CharacterId, string>;

/**
 * 오늘이 생일인지 본다. birthday는 'YYYY-MM-DD' 또는 'MM-DD'.
 * 2월 29일생은 윤년이 아닌 해에는 2월 28일에 축하한다.
 */
export function isBirthday(birthday: string | null | undefined, now: Date): boolean {
  const match = /(\d{1,2})-(\d{1,2})$/.exec(String(birthday ?? '').trim());
  if (!match) return false;
  const month = Number(match[1]), day = Number(match[2]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const year = now.getFullYear();
  const leap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
  const celebrateDay = month === 2 && day === 29 && !leap ? 28 : day;
  return now.getMonth() + 1 === month && now.getDate() === celebrateDay;
}

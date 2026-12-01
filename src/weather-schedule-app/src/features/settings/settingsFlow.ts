/* 설정 화면의 계산 부분(화면 코드와 나눠서 node 테스트로 확인한다). */
import type { BirthDateFields } from '../account/birthDate.ts';

/** 생년월일 휠: 올해부터 1920년까지, 최근 연도가 위 */
export function yearValues(now = new Date()): string[] {
  const years: string[] = [];
  for (let y = now.getFullYear(); y >= 1920; y--) years.push(String(y));
  return years;
}
export const MONTH_VALUES = Array.from({ length: 12 }, (_, i) => String(i + 1));
export function dayValues(year: string, month: string): string[] {
  const days = new Date(Number(year) || 2000, Number(month) || 1, 0).getDate();
  return Array.from({ length: days }, (_, i) => String(i + 1));
}
/** 연·월을 바꿔 없는 날(예: 2월 31일)이 되면 그 달 마지막 날로 맞춘다. */
export function clampBirthDay(fields: BirthDateFields): BirthDateFields {
  if (!fields.year || !fields.month || !fields.day) return fields;
  const last = dayValues(fields.year, fields.month).length;
  return Number(fields.day) > last ? { ...fields, day: String(last) } : fields;
}
/** 설정 아래쪽 '로그인 방식' 글자 */
export function loginLabel(provider: string | undefined, email?: string | null): string | undefined {
  const name = provider === 'kakao' ? '카카오 로그인' : provider === 'google' ? '구글 로그인' : undefined;
  if (!name) return undefined;
  return email ? `${name} · ${email}` : name;
}

export type BirthDateFields = { year: string; month: string; day: string };
type BirthDateResult = { value: string | null; error?: never } | { value?: never; error: string };

export function birthDateFields(value: string | null): BirthDateFields {
  const [year = '', month = '', day = ''] = value?.split('-') ?? [];
  return { year, month, day };
}

export function parseBirthDate({ year, month, day }: BirthDateFields, today = new Date()): BirthDateResult {
  if (!year && !month && !day) return { value: null };
  if (!year || !month || !day) return { error: '태어난 해, 월, 일을 모두 입력해 주세요.' };
  const invalid = { error: '생년월일을 다시 확인해 주세요. 예: 1950년 3월 15일' };
  if (!/^\d{4}$/.test(year) || !/^\d{1,2}$/.test(month) || !/^\d{1,2}$/.test(day)) return invalid;
  const y = Number(year), m = Number(month), d = Number(day);
  const date = new Date(0);
  date.setUTCFullYear(y, m - 1, d);
  if (y < 1 || date.getUTCFullYear() !== y || date.getUTCMonth() !== m - 1 || date.getUTCDate() !== d) return invalid;
  const value = `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`;
  const todayKey = today.getFullYear() * 10000 + (today.getMonth() + 1) * 100 + today.getDate();
  if (y * 10000 + m * 100 + d > todayKey) return { error: '생년월일은 오늘보다 늦을 수 없어요.' };
  return { value };
}

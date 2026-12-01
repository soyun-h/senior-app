import { dateKeyAt } from '../schedules/model';

export type BirthPart = 'year' | 'month' | 'day';
export type BirthParts = Partial<Record<BirthPart, number>>;
export type OnboardingIdentity = { name: string; birthDate: string };

export const firstBirthYear = 1900;

function daysInMonth(year: number, month: number) {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

export function birthOptions(part: BirthPart, birth: BirthParts, today = dateKeyAt()) {
  const [year, month, day] = today.split('-').map(Number);
  if (part === 'year') return Array.from({ length: year - firstBirthYear + 1 }, (_, i) => firstBirthYear + i);
  if (part === 'month') return Array.from({ length: birth.year === year ? month : 12 }, (_, i) => i + 1);
  const max = daysInMonth(birth.year ?? 2000, birth.month ?? 1);
  const limit = birth.year === year && birth.month === month ? day : max;
  return Array.from({ length: limit }, (_, i) => i + 1);
}

export function applyBirthPart(birth: BirthParts, part: BirthPart, value: number, today = dateKeyAt()): BirthParts {
  const next = { ...birth, [part]: value };
  if (next.month !== undefined && !birthOptions('month', next, today).includes(next.month)) delete next.month;
  if (next.day !== undefined && !birthOptions('day', next, today).includes(next.day)) delete next.day;
  return next;
}

export function validatedIdentity(inputName: string, birth: BirthParts, today = dateKeyAt()): OnboardingIdentity | undefined {
  const name = inputName.trim();
  if (!name || name.length > 80) return;
  const { year, month, day } = birth;
  if (year === undefined || month === undefined || day === undefined ||
      !birthOptions('year', birth, today).includes(year) || !birthOptions('month', birth, today).includes(month) ||
      !birthOptions('day', birth, today).includes(day)) return;
  const birthDate = [year, month, day].map(value => String(value).padStart(2, '0')).join('-');
  if (birthDate > today) return;
  return { name, birthDate };
}

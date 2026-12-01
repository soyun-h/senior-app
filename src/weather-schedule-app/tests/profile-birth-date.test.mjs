import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { birthDateFields, parseBirthDate } from '../src/features/account/birthDate.ts';

const today = new Date(2026, 10, 29, 0, 5);
const parse = (year, month, day) => parseBirthDate({ year, month, day }, today);

test('optional birth dates are normalized without a time or timezone', () => {
  assert.deepEqual(parse('', '', ''), { value: null });
  assert.deepEqual(birthDateFields(null), { year: '', month: '', day: '' });
  assert.deepEqual(parse('1950', '3', '5'), { value: '1950-03-05' });
  assert.deepEqual(parseBirthDate(birthDateFields('1948-02-29'), today), { value: '1948-02-29' });
  assert.deepEqual(parse('2026', '11', '29'), { value: '2026-11-29' });
});

test('birth dates reject missing fields, invalid calendar dates, and future dates', () => {
  for (const fields of [
    ['1950', '3', ''], ['50', '3', '15'], ['0000', '1', '1'], ['1950', '13', '1'],
    ['1950', '4', '31'], ['1900', '2', '29'], ['1950', '03', '0'], ['1950', '1.5', '1'],
  ]) assert.equal(typeof parse(...fields).error, 'string', fields.join('-'));
  assert.match(parse('2026', '11', '30').error, /오늘보다/);
});

test('birth date uses the single team migration and saves straight to the profile', () => {
  // 생년월일 DB 파일은 김가은 님 브랜치의 202611300001_profile_birth_date.sql 하나로 정했다.
  assert.equal(existsSync(new URL('../../../supabase/migrations/202611290001_profile_birth_date.sql', import.meta.url)), false);
  const account = readFileSync(new URL('../src/features/account/Account.tsx', import.meta.url), 'utf8');
  assert.match(account, /from\('profiles'\)\.update\(\{ birth_date: value\.birthDate \}\)\.eq\('user_id', id\)/);
  assert.doesNotMatch(account, /speak: value\.speak, birth_date/);
});

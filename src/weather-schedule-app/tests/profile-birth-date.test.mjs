import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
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

test('birth date migration keeps a nullable date and a compatible authenticated profile RPC', () => {
  const sql = readFileSync(new URL('../../../supabase/migrations/202611290001_profile_birth_date.sql', import.meta.url), 'utf8');
  assert.match(sql, /alter table public\.profiles add column birth_date date;/i);
  assert.match(sql, /check\s*\(birth_date\s*<=\s*current_date\)/i);
  assert.match(sql, /drop function public\.allit_save_profile\(text,text,text,boolean\);/i);
  assert.match(sql, /create function public\.allit_save_profile\(name text, title text, selected_character text, speak boolean, birth_date date default null\)/i);
  assert.match(sql, /security invoker set search_path = ''/i);
  assert.match(sql, /birth_date=excluded\.birth_date/i);
  assert.match(sql, /onboarding_completed_at=coalesce\(profile\.onboarding_completed_at,excluded\.onboarding_completed_at\)/i);
  assert.match(sql, /revoke all on function public\.allit_save_profile\(text,text,text,boolean,date\) from public, anon;/i);
  assert.match(sql, /grant execute on function public\.allit_save_profile\(text,text,text,boolean,date\) to authenticated;/i);
});

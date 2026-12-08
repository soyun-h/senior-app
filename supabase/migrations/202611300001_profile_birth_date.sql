begin;

alter table public.profiles
  add column birth_date date,
  add constraint allit_profile_birth_date
    check (
      birth_date is null or (
        birth_date >= date '1900-01-01' and
        birth_date <= (now() at time zone 'Asia/Seoul')::date
      )
    );

commit;

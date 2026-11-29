begin;
alter table public.profiles add column birth_date date;
alter table public.profiles add constraint profiles_birth_date_not_future check (birth_date <= current_date);

-- One RPC signature supports both four- and five-argument calls.
drop function public.allit_save_profile(text,text,text,boolean);
create function public.allit_save_profile(name text, title text, selected_character text, speak boolean, birth_date date default null) returns void
language plpgsql security invoker set search_path = '' as $$
begin
  insert into public.profiles as profile (user_id,display_name,preferred_title,selected_character_id,onboarding_completed_at,birth_date)
  values (auth.uid(), name, title, selected_character, now(), birth_date) on conflict (user_id) do update set
    display_name=excluded.display_name, preferred_title=excluded.preferred_title, selected_character_id=excluded.selected_character_id,
    onboarding_completed_at=coalesce(profile.onboarding_completed_at,excluded.onboarding_completed_at),
    birth_date=excluded.birth_date;
  insert into public.user_settings(user_id,speak_replies) values (auth.uid(),speak)
  on conflict (user_id) do update set speak_replies=excluded.speak_replies;
end $$;
revoke all on function public.allit_save_profile(text,text,text,boolean,date) from public, anon;
grant execute on function public.allit_save_profile(text,text,text,boolean,date) to authenticated;
commit;

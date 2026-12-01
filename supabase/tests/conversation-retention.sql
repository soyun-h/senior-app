-- Disposable PostgreSQL only. All records below are synthetic and rolled back.
begin;
insert into auth.users(id) values ('11111111-1111-4111-8111-111111111111'), ('22222222-2222-4222-8222-222222222222');
insert into public.conversations(id,user_id,character_id) values
  ('a0000000-0000-4000-8000-000000000000','11111111-1111-4111-8111-111111111111','char1');
insert into public.messages(user_id,conversation_id,turn_id,role,content,created_at)
values ('11111111-1111-4111-8111-111111111111','a0000000-0000-4000-8000-000000000000',
  gen_random_uuid(),'user','legacy fixture',clock_timestamp()-interval '800 hours');

create function pg_temp.msg(at_time timestamptz, turn uuid default gen_random_uuid()) returns jsonb language sql as $$
  select jsonb_build_array(jsonb_build_object('turn_id', turn, 'role', 'user', 'content', 'synthetic', 'created_at', at_time));
$$;
create function pg_temp.reject_save(generation_id uuid, batch jsonb, session_id uuid default gen_random_uuid())
returns void language plpgsql as $$
begin
  perform public.allit_save_conversation(session_id, 'char1', generation_id, batch);
  raise exception 'expected save to fail';
exception when insufficient_privilege or invalid_parameter_value then null;
end;
$$;
set local role anon;
do $$begin
  if has_function_privilege('public.allit_set_consent(text,text,text,uuid,bigint)','execute')
    or has_function_privilege('public.allit_save_conversation(uuid,text,uuid,jsonb)','execute')
    or has_function_privilege('public.allit_purge_conversations(integer)','execute') then
    raise exception 'anonymous permission RPC execution';
  end if;
end$$;
set local role authenticated;
select set_config('request.jwt.claim.sub','11111111-1111-4111-8111-111111111111',true);
do $$begin
  begin
    perform public.allit_set_consent('conversation_memory','synthetic-v1','granted',gen_random_uuid(),0);
    raise exception 'consent granted without an active document';
  exception when insufficient_privilege then null; end;
  perform pg_temp.reject_save(gen_random_uuid(),pg_temp.msg(clock_timestamp()));
  if exists(select 1 from public.messages) then raise exception 'legacy data visible'; end if;
end$$;
reset role;

insert into allit_private.consent_documents(item,version,active) values
 ('conversation_memory','synthetic-v0',false), ('conversation_memory','synthetic-v1',true),
 ('automatic_voice','synthetic-v1',true), ('sensitive_information','synthetic-v1',true);
set local role authenticated;
do $$declare
  generation_id uuid;
  denied_id uuid;
  grant_request uuid := gen_random_uuid();
  session_id uuid := gen_random_uuid();
  rejected_session uuid := gen_random_uuid();
  turn uuid := gen_random_uuid();
  old_expiry timestamptz;
  old_created timestamptz;
begin
  perform public.allit_set_consent('automatic_voice','synthetic-v1','granted',gen_random_uuid(),0);
  perform public.allit_set_consent('sensitive_information','synthetic-v1','denied',gen_random_uuid(),0);
  perform pg_temp.reject_save(gen_random_uuid(),pg_temp.msg(clock_timestamp()));
  denied_id := public.allit_set_consent('conversation_memory','synthetic-v1','denied',gen_random_uuid(),0);
  perform pg_temp.reject_save(denied_id,pg_temp.msg(clock_timestamp()));
  begin
    perform public.allit_set_consent('conversation_memory','synthetic-v0','granted',gen_random_uuid(),1);
    raise exception 'inactive document accepted';
  exception when insufficient_privilege then null; end;
  generation_id := public.allit_set_consent('conversation_memory','synthetic-v1','granted',grant_request,1);
  perform set_config('test.grant_request',grant_request::text,true);
  perform set_config('test.generation',generation_id::text,true);
  perform set_config('test.session',session_id::text,true);
  if public.allit_set_consent('conversation_memory','synthetic-v1','granted',grant_request,1) <> generation_id then
    raise exception 'repeated consent changed generation';
  end if;
  begin
    perform public.allit_set_consent('conversation_memory','synthetic-v1','denied',grant_request,1);
    raise exception 'request ID accepted with a changed decision';
  exception when invalid_parameter_value then null; end;
  begin
    perform public.allit_set_consent('automatic_voice','synthetic-v1','granted',grant_request,1);
    raise exception 'request ID accepted with a changed item';
  exception when invalid_parameter_value then null; end;
  perform pg_temp.reject_save(generation_id,pg_temp.msg(clock_timestamp()-interval '1 second'));
  perform pg_temp.reject_save(generation_id,pg_temp.msg(clock_timestamp()+interval '1 second'));
  perform pg_temp.reject_save(generation_id,pg_temp.msg(clock_timestamp()) || '[{}]',rejected_session);
  if public.allit_save_conversation(session_id,'char1',generation_id,pg_temp.msg(clock_timestamp(),turn)) <> 1 then
    raise exception 'valid consent write failed';
  end if;
  select expires_at,created_at into strict old_expiry,old_created from public.messages where turn_id=turn;
  if public.allit_save_conversation(session_id,'char1',generation_id,pg_temp.msg(clock_timestamp(),turn)) <> 0
    or not exists (select 1 from public.messages where turn_id=turn and expires_at=old_expiry and created_at=old_created) then
    raise exception 'replay extended retention';
  end if;
  if exists(select 1 from public.conversations where id=rejected_session) then raise exception 'partial write'; end if;
  begin insert into public.conversations(id,user_id,character_id) values(gen_random_uuid(),auth.uid(),'char1');
    raise exception 'direct session insert succeeded'; exception when insufficient_privilege then null; end;
  begin update public.conversations set ended_at=clock_timestamp() where id=session_id;
    raise exception 'direct session update succeeded'; exception when insufficient_privilege then null; end;
  begin delete from public.conversations where id=session_id;
    raise exception 'direct session delete succeeded'; exception when insufficient_privilege then null; end;
  begin insert into public.messages(user_id,conversation_id,turn_id,role,content) values(auth.uid(),session_id,gen_random_uuid(),'user','synthetic');
    raise exception 'direct message insert succeeded'; exception when insufficient_privilege then null; end;
  begin update public.messages set content='changed' where turn_id=turn;
    raise exception 'direct message update succeeded'; exception when insufficient_privilege then null; end;
  begin delete from public.messages where turn_id=turn;
    raise exception 'direct message delete succeeded'; exception when insufficient_privilege then null; end;
  begin perform public.allit_purge_conversations(); raise exception 'client ran cleanup';
  exception when insufficient_privilege then null; end;
end$$;

select set_config('request.jwt.claim.sub','22222222-2222-4222-8222-222222222222',true);
do $$declare generation_id uuid; begin
  if exists(select 1 from public.allit_get_consent('conversation_memory')) then
    raise exception 'other account consent exposed';
  end if;
  begin
    perform public.allit_set_consent('conversation_memory','synthetic-v1','withdrawn',
      current_setting('test.grant_request')::uuid,2);
    raise exception 'foreign decision changed';
  exception when invalid_parameter_value then null; end;
  generation_id := public.allit_set_consent('conversation_memory','synthetic-v1','granted',gen_random_uuid(),0);
  perform set_config('test.other_generation',generation_id::text,true);
  if exists(select 1 from public.messages) then raise exception 'cross-owner read'; end if;
  perform pg_temp.reject_save(generation_id,pg_temp.msg(clock_timestamp()),current_setting('test.session')::uuid);
  perform pg_temp.reject_save(current_setting('test.generation')::uuid,pg_temp.msg(clock_timestamp()));
end$$;

reset role;
-- Age B's synthetic consent to test the retention boundary separately.
update allit_private.current_consents set decided_at=clock_timestamp()-interval '800 hours'
  where user_id='22222222-2222-4222-8222-222222222222' and item='conversation_memory';
set local role authenticated;
do $$declare
  generation_id uuid := current_setting('test.other_generation')::uuid;
  boundary timestamptz := clock_timestamp()-interval '720 hours';
  session_id uuid := gen_random_uuid();
  turn uuid := gen_random_uuid();
begin
  perform pg_temp.reject_save(generation_id,pg_temp.msg(boundary));
  if public.allit_save_conversation(session_id,'char1',generation_id,pg_temp.msg(boundary+interval '1 minute',turn)) <> 1 then
    raise exception 'unexpired write rejected';
  end if;
  perform set_config('test.expire_session',session_id::text,true);
  perform set_config('test.expire_turn',turn::text,true);
end$$;
reset role;
with age as (select clock_timestamp()-interval '721 hours' as created)
update public.messages set created_at=age.created, expires_at=age.created+interval '720 hours'
from age where conversation_id=current_setting('test.expire_session')::uuid;
set local role authenticated;
do $$begin
  if exists(select 1 from public.messages) then raise exception 'expired message visible'; end if;
end$$;

select set_config('request.jwt.claim.sub','11111111-1111-4111-8111-111111111111',true);
do $$declare next_generation uuid; begin
  perform public.allit_set_consent('conversation_memory','synthetic-v1','withdrawn',gen_random_uuid(),2);
  if public.allit_set_consent('conversation_memory','synthetic-v1','granted',current_setting('test.grant_request')::uuid,1)
      <> current_setting('test.generation')::uuid then
    raise exception 'replayed request did not return original receipt';
  end if;
  begin
    perform public.allit_set_consent('conversation_memory','synthetic-v1','granted',gen_random_uuid(),2);
    raise exception 'delayed decision reactivated consent';
  exception when invalid_parameter_value then null; end;
  if not exists (select 1 from public.allit_get_consent('conversation_memory')
      where decision='withdrawn' and revision=3 and generation is null) then
    raise exception 'replayed request mutated withdrawn state';
  end if;
  if exists(select 1 from public.messages) then raise exception 'withdrawn message visible'; end if;
  perform pg_temp.reject_save(current_setting('test.generation')::uuid,pg_temp.msg(clock_timestamp()));
  next_generation := public.allit_set_consent('conversation_memory','synthetic-v1','granted',gen_random_uuid(),3);
  if next_generation = current_setting('test.generation')::uuid then raise exception 'consent generation reused'; end if;
  perform pg_temp.reject_save(current_setting('test.generation')::uuid,pg_temp.msg(clock_timestamp()));
  if public.allit_save_conversation(gen_random_uuid(),'char1',next_generation,pg_temp.msg(clock_timestamp())) <> 1 then
    raise exception 'new generation not writable';
  end if;
end$$;

set local role service_role;
do $$declare result record; begin
  select * into result from public.allit_purge_conversations(1);
  if result.messages_deleted <> 1 then raise exception 'batch exceeded limit or skipped eligible work'; end if;
  select * into result from public.allit_purge_conversations();
  if result.messages_deleted <> 1 then raise exception 'second batch did not finish'; end if;
  select * into result from public.allit_purge_conversations();
  if result.messages_deleted <> 0 or result.sessions_deleted <> 0 or result.withdrawals_completed <> 0 then
    raise exception 'repeated cleanup changed data';
  end if;
end$$;
reset role;
do $$begin
  if (select count(*) from allit_private.consent_decisions where request_id=current_setting('test.grant_request')::uuid) <> 1 then
    raise exception 'duplicate request created duplicate history';
  end if;
  if (select count(*) from public.messages) <> 2 or
     not exists(select 1 from public.messages where consent_generation is null) or
     not exists(select 1 from allit_private.conversation_deletions where status='completed')
  then raise exception 'cleanup affected legacy or active rows'; end if;
end$$;
set local role authenticated;
select set_config('request.jwt.claim.sub','22222222-2222-4222-8222-222222222222',true);
do $$begin
  if public.allit_save_conversation(current_setting('test.expire_session')::uuid,'char1',
    current_setting('test.other_generation')::uuid,pg_temp.msg(clock_timestamp(),current_setting('test.expire_turn')::uuid)) <> 0 then
    raise exception 'expired turn restored with a later timestamp';
  end if;
end$$;
reset role;
select public.allit_begin_account_deletion('11111111-1111-4111-8111-111111111111');
set local role authenticated;
select set_config('request.jwt.claim.sub','11111111-1111-4111-8111-111111111111',true);
do $$begin
  perform pg_temp.reject_save(gen_random_uuid(),pg_temp.msg(clock_timestamp()));
end$$;
reset role;
delete from auth.users where id='11111111-1111-4111-8111-111111111111';
do $$declare owner_id uuid := '11111111-1111-4111-8111-111111111111'; begin
  if exists(select 1 from public.conversations where user_id=owner_id) or exists(select 1 from public.messages where user_id=owner_id)
     or exists(select 1 from allit_private.current_consents where user_id=owner_id)
     or exists(select 1 from allit_private.consent_decisions where user_id=owner_id)
     or exists(select 1 from allit_private.conversation_receipts where user_id=owner_id)
     or exists(select 1 from allit_private.conversation_deletions where user_id=owner_id)
     or not exists(select 1 from allit_private.current_consents where user_id='22222222-2222-4222-8222-222222222222')
  then raise exception 'account deletion cascade leaked or crossed accounts'; end if;
end$$;
rollback;

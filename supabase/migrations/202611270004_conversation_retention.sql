begin;

create table allit_private.consent_documents (
  item text not null check (item in ('conversation_memory', 'automatic_voice', 'sensitive_information')),
  version text not null check (char_length(btrim(version)) between 1 and 100),
  active boolean not null default false,
  primary key (item, version)
);
create unique index consent_one_active_version on allit_private.consent_documents(item) where active;

create table allit_private.consent_decisions (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  item text not null,
  version text not null,
  decision text not null check (decision in ('granted', 'denied', 'withdrawn')),
  generation uuid not null,
  decided_at timestamptz not null,
  request_id uuid not null,
  expected_revision bigint not null check (expected_revision >= 0),
  unique (user_id, request_id),
  foreign key (item, version) references allit_private.consent_documents(item, version)
);

create table allit_private.current_consents (
  user_id uuid not null references auth.users(id) on delete cascade,
  item text not null,
  version text not null,
  decision text not null check (decision in ('granted', 'denied', 'withdrawn')),
  generation uuid not null,
  decided_at timestamptz not null,
  revision bigint not null check (revision > 0),
  primary key (user_id, item),
  foreign key (item, version) references allit_private.consent_documents(item, version)
);

create table allit_private.conversation_deletions (
  user_id uuid not null references auth.users(id) on delete cascade,
  generation uuid not null,
  status text not null default 'pending' check (status in ('pending', 'completed')),
  requested_at timestamptz not null default clock_timestamp(),
  completed_at timestamptz,
  primary key (user_id, generation)
);

-- Null generation denotes pre-policy data. No backfill or deletion of those rows.
alter table public.conversations add column consent_generation uuid,
  add unique (user_id, id, consent_generation);
alter table public.messages add column consent_generation uuid,
  add column expires_at timestamptz,
  add constraint message_retention_consistent check (
    (consent_generation is null and expires_at is null)
    or (consent_generation is not null and expires_at is not null and expires_at = created_at + interval '720 hours')
  ),
  add foreign key (user_id, conversation_id, consent_generation)
    references public.conversations(user_id, id, consent_generation) on delete cascade;
create index messages_expiry on public.messages(expires_at) where consent_generation is not null;
create index conversations_generation on public.conversations(user_id, consent_generation);
create index conversation_deletions_pending on allit_private.conversation_deletions(user_id) where status = 'pending';

-- Content-free replay keys survive raw-message expiry for the active generation.
create table allit_private.conversation_receipts (
  user_id uuid not null references auth.users(id) on delete cascade,
  generation uuid not null,
  conversation_id uuid not null,
  turn_id uuid not null,
  role text not null check (role in ('user', 'assistant')),
  primary key (user_id, generation, turn_id, role)
);

revoke all on allit_private.consent_documents, allit_private.consent_decisions,
  allit_private.current_consents, allit_private.conversation_deletions, allit_private.conversation_receipts
  from public, anon, authenticated;
revoke insert, update, delete, truncate on public.conversations, public.messages from public, anon, authenticated;
drop policy allit_owner on public.conversations;
drop policy allit_owner on public.messages;

create function allit_private.conversation_lock_key(target uuid) returns bigint
language sql immutable strict set search_path = '' as $$
  select pg_catalog.hashtextextended(target::text, 47001);
$$;
revoke all on function allit_private.conversation_lock_key(uuid) from public, anon, authenticated;

-- Serialize account-deletion initiation with consent changes and writes.
create function allit_private.lock_account_deletion() returns trigger
language plpgsql set search_path = '' as $$
begin
  perform pg_catalog.pg_advisory_xact_lock(allit_private.conversation_lock_key(new.user_id));
  -- The marker is invisible to an older repeatable-read snapshot. Update the
  -- row locked by the save RPC so that snapshot cannot acquire its share lock.
  update allit_private.current_consents
    set revision = revision
    where user_id = new.user_id and item = 'conversation_memory' and decision = 'granted';
  return new;
end;
$$;
revoke all on function allit_private.lock_account_deletion() from public, anon, authenticated;
create trigger lock_account_deletion before insert on allit_private.account_deletions
for each row execute function allit_private.lock_account_deletion();

create function allit_private.can_read_conversation(owner_id uuid, generation_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select owner_id = auth.uid() and allit_private.active_account(owner_id) and exists (
    select 1 from allit_private.current_consents s
    join allit_private.consent_documents d using (item, version)
    where s.user_id = owner_id and s.item = 'conversation_memory'
      and s.generation = generation_id and s.decision = 'granted' and d.active
  );
$$;
revoke all on function allit_private.can_read_conversation(uuid, uuid) from public, anon, authenticated;
grant execute on function allit_private.can_read_conversation(uuid, uuid) to authenticated;
create policy conversation_current_consent on public.conversations for select to authenticated using (
  allit_private.can_read_conversation(user_id, consent_generation)
);
create policy message_current_consent on public.messages for select to authenticated using (
  expires_at > statement_timestamp() and allit_private.can_read_conversation(user_id, consent_generation)
);

create function public.allit_get_consent(target_item text)
returns table (version text, decision text, generation uuid, decided_at timestamptz, deletion_pending boolean, revision bigint)
language sql stable security definer set search_path = '' as $$
  select s.version, case when d.active or s.decision <> 'granted' then s.decision else 'undecided' end,
    case when d.active and s.decision = 'granted' then s.generation end,
    s.decided_at,
    exists (select 1 from allit_private.conversation_deletions j where j.user_id = s.user_id and j.status = 'pending'),
    s.revision
  from allit_private.current_consents s
  join allit_private.consent_documents d using (item, version)
  where s.user_id = auth.uid() and allit_private.active_account(s.user_id) and s.item = target_item;
$$;

create function public.allit_set_consent(target_item text, document_version text, choice text,
  request_key uuid, expected_revision bigint) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  owner_id uuid := auth.uid();
  previous allit_private.current_consents%rowtype;
  receipt allit_private.consent_decisions%rowtype;
  next_generation uuid;
  decision_time timestamptz;
  current_revision bigint;
begin
  perform pg_catalog.pg_advisory_xact_lock(allit_private.conversation_lock_key(owner_id));
  if not allit_private.active_account(owner_id) then
    raise exception using errcode = '42501', message = 'active account required';
  end if;
  if request_key is null or expected_revision is null or expected_revision < 0
      or choice is null or choice not in ('granted', 'denied', 'withdrawn') then
    raise exception using errcode = '22023', message = 'invalid consent request';
  end if;

  -- A receipt describes the original request, even when the current state has since changed.
  select * into receipt from allit_private.consent_decisions h
    where h.user_id = owner_id and h.request_id = request_key;
  if found then
    if (receipt.item, receipt.version, receipt.decision, receipt.expected_revision)
        is distinct from (target_item, document_version, choice, expected_revision) then
      raise exception using errcode = '22023', message = 'consent request identifier already used';
    end if;
    return receipt.generation;
  end if;

  select * into previous from allit_private.current_consents s
    where s.user_id = owner_id and s.item = target_item for update;
  current_revision := coalesce(previous.revision, 0);
  if expected_revision <> current_revision then
    raise exception using errcode = '22023', message = 'stale consent revision';
  end if;
  if choice = 'withdrawn' then
    if previous.version is null or previous.version is distinct from document_version then
      raise exception using errcode = '22023', message = 'no matching decision to withdraw';
    end if;
    -- A user may withdraw even when that version is no longer offered.
  else
    perform 1 from allit_private.consent_documents d
      where d.item = target_item and d.version = document_version and d.active for share;
    if not found then raise exception using errcode = '42501', message = 'consent document unavailable'; end if;
  end if;

  decision_time := clock_timestamp();
  if previous.decision = choice and previous.version = document_version then
    next_generation := previous.generation;
  else
    next_generation := gen_random_uuid();
    if target_item = 'conversation_memory' and previous.decision = 'granted' then
      insert into allit_private.conversation_deletions(user_id, generation)
        values (owner_id, previous.generation) on conflict do nothing;
    end if;
    insert into allit_private.current_consents(user_id, item, version, decision, generation, decided_at, revision)
      values (owner_id, target_item, document_version, choice, next_generation, decision_time, current_revision + 1)
      on conflict (user_id, item) do update set version = excluded.version, decision = excluded.decision,
        generation = excluded.generation, decided_at = excluded.decided_at, revision = excluded.revision
      where current_consents.revision = current_revision;
    if not found then
      raise exception using errcode = '40001', message = 'consent state changed; retry in a new transaction';
    end if;
  end if;
  begin
    insert into allit_private.consent_decisions(user_id, item, version, decision, generation, decided_at, request_id, expected_revision)
      values (owner_id, target_item, document_version, choice, next_generation, decision_time, request_key, expected_revision);
  exception when unique_violation then
    -- A repeatable snapshot may predate a concurrently committed receipt.
    raise exception using errcode = '40001', message = 'consent request changed; retry in a new transaction';
  end;
  return next_generation;
end;
$$;

create function public.allit_save_conversation(session_id uuid, character_key text, generation_id uuid, batch jsonb) returns integer
language plpgsql security definer set search_path = '' as $$
declare
  owner_id uuid := auth.uid();
  since timestamptz;
  checked_at timestamptz;
  inserted integer;
begin
  perform pg_catalog.pg_advisory_xact_lock(allit_private.conversation_lock_key(owner_id));
  if not allit_private.active_account(owner_id) then
    raise exception using errcode = '42501', message = 'active account required';
  end if;
  select s.decided_at into since from allit_private.current_consents s
    join allit_private.consent_documents d using (item, version)
    where s.user_id = owner_id and s.item = 'conversation_memory' and s.decision = 'granted'
      and s.generation = generation_id and d.active for share of s, d;
  -- A changed consent row cannot be locked through an older repeatable-read snapshot.
  if not found then raise exception using errcode = '42501', message = 'current memory consent required'; end if;

  if session_id is null or character_key is null or character_key not in ('char1','char2','char3','char4','char5')
      or jsonb_typeof(batch) is distinct from 'array' then
    raise exception using errcode = '22023', message = 'invalid conversation batch';
  end if;
  if jsonb_array_length(batch) not between 1 and 100 or pg_column_size(batch) > 2097152 then
    raise exception using errcode = '22023', message = 'invalid conversation batch size';
  end if;
  checked_at := clock_timestamp();
  -- Normalize malformed input errors so PostgreSQL cannot include a supplied payload in details.
  begin
    if exists (
      select 1 from jsonb_to_recordset(batch) m(turn_id uuid, role text, content text, created_at timestamptz)
      where m.turn_id is null or m.role is null or m.role not in ('user','assistant')
        or m.content is null or char_length(btrim(m.content)) not between 1 and 4096
        or m.created_at is null or m.created_at < since or m.created_at > checked_at
        or m.created_at <= checked_at - interval '720 hours'
    ) then raise exception using errcode = '22023', message = 'invalid message'; end if;
  exception when data_exception then
    raise exception using errcode = '22023', message = 'invalid or expired message';
  end;
  if exists (select 1 from public.conversations c where c.id = session_id and
    (c.user_id <> owner_id or c.consent_generation is distinct from generation_id or c.character_id <> character_key))
    or exists (select 1 from jsonb_to_recordset(batch) m(turn_id uuid, role text)
      join allit_private.conversation_receipts r
        on r.user_id = owner_id and r.generation = generation_id and r.turn_id = m.turn_id and r.role = m.role
      where r.conversation_id <> session_id) then
    raise exception using errcode = '42501', message = 'conversation scope mismatch';
  end if;

  insert into public.conversations(id, user_id, character_id, started_at, consent_generation)
    select session_id, owner_id, character_key, min(m.created_at), generation_id
    from jsonb_to_recordset(batch) m(turn_id uuid, role text, created_at timestamptz)
    where not exists (select 1 from allit_private.conversation_receipts r
      where r.user_id = owner_id and r.generation = generation_id and r.turn_id = m.turn_id and r.role = m.role)
    having count(*) > 0
    on conflict (id) do nothing;
  if exists (select 1 from public.conversations c where c.id = session_id and
    (c.user_id <> owner_id or c.consent_generation is distinct from generation_id or c.character_id <> character_key)) then
    raise exception using errcode = '42501', message = 'conversation scope mismatch';
  end if;

  with input as (
    select distinct on (m.value->>'turn_id', m.value->>'role')
      (m.value->>'turn_id')::uuid as turn_id, m.value->>'role' as role,
      m.value->>'content' as content, (m.value->>'created_at')::timestamptz as created_at
    from jsonb_array_elements(batch) with ordinality m(value, position)
    order by m.value->>'turn_id', m.value->>'role', m.position
  ), new_receipts as (
    insert into allit_private.conversation_receipts(user_id, generation, conversation_id, turn_id, role)
      select owner_id, generation_id, session_id, turn_id, role from input
      on conflict do nothing returning turn_id, role
  )
  insert into public.messages(user_id, conversation_id, turn_id, role, content, created_at, consent_generation, expires_at)
    select owner_id, session_id, i.turn_id, i.role, i.content, i.created_at, generation_id, i.created_at + interval '720 hours'
    from input i join new_receipts r using (turn_id, role);
  get diagnostics inserted = row_count;
  return inserted;
end;
$$;

create function public.allit_purge_conversations(batch_size integer default 500)
returns table (messages_deleted integer, sessions_deleted integer, withdrawals_completed integer)
language plpgsql security definer set search_path = '' as $$
declare
  target record;
  affected integer;
  remaining integer := batch_size;
  cutoff timestamptz := clock_timestamp();
begin
  if batch_size is null or batch_size not between 1 and 5000 then
    raise exception using errcode = '22023', message = 'invalid cleanup batch size';
  end if;
  messages_deleted := 0;
  sessions_deleted := 0;
  withdrawals_completed := 0;
  for target in
    select distinct candidate.user_id from (
      select j.user_id from allit_private.conversation_deletions j where status = 'pending'
      union all
      select m.user_id from public.messages m where m.consent_generation is not null and m.expires_at <= cutoff
    ) candidate order by candidate.user_id limit batch_size
  loop
    exit when remaining <= 0;
    if not pg_catalog.pg_try_advisory_xact_lock(allit_private.conversation_lock_key(target.user_id)) then continue; end if;
    delete from public.messages m where m.id in (
      select item.id from public.messages item
      where item.user_id = target.user_id and item.consent_generation is not null
        and (item.expires_at <= cutoff or exists (
          select 1 from allit_private.conversation_deletions j
          where j.user_id = item.user_id and j.generation = item.consent_generation and j.status = 'pending'
        ))
      order by item.expires_at, item.id limit remaining
    );
    get diagnostics affected = row_count;
    messages_deleted := messages_deleted + affected;
    remaining := remaining - affected;

    delete from public.conversations c where c.user_id = target.user_id and c.consent_generation is not null
      and not exists (select 1 from public.messages m where m.user_id = c.user_id and m.conversation_id = c.id);
    get diagnostics affected = row_count;
    sessions_deleted := sessions_deleted + affected;

    delete from allit_private.conversation_receipts r using allit_private.conversation_deletions j
      where j.user_id = target.user_id and j.status = 'pending'
        and r.user_id = j.user_id and r.generation = j.generation
        and not exists (select 1 from public.conversations c where c.user_id = j.user_id and c.consent_generation = j.generation);
    update allit_private.conversation_deletions j set status = 'completed', completed_at = clock_timestamp()
      where j.user_id = target.user_id and j.status = 'pending'
        and not exists (select 1 from public.conversations c where c.user_id = j.user_id and c.consent_generation = j.generation);
    get diagnostics affected = row_count;
    withdrawals_completed := withdrawals_completed + affected;
  end loop;
  return next;
end;
$$;

revoke all on function public.allit_get_consent(text), public.allit_set_consent(text,text,text,uuid,bigint),
  public.allit_save_conversation(uuid,text,uuid,jsonb), public.allit_purge_conversations(integer)
  from public, anon, authenticated, service_role;
grant execute on function public.allit_get_consent(text), public.allit_set_consent(text,text,text,uuid,bigint),
  public.allit_save_conversation(uuid,text,uuid,jsonb) to authenticated;
grant execute on function public.allit_purge_conversations(integer) to service_role;

-- No active documents, production data transitions, or scheduled jobs in this migration.
commit;

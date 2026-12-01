#!/bin/sh
set -eu

# The runner passes psql and connection args for a disposable local PostgreSQL server.
psql_cmd=$1
shift
sql() { "$psql_cmd" -X -qAt -v ON_ERROR_STOP=1 "$@"; }
owner=33333333-3333-4333-8333-333333333333
session=44444444-4444-4444-8444-444444444444
other_owner=33333333-3333-4333-8333-333333333334
turn=44444444-4444-4444-8444-444444444447
grant_request=44444444-4444-4444-8444-444444444445
withdraw_request=44444444-4444-4444-8444-444444444446
app=allit_conversation_race_waiter
holder=
waiter=
dir=$(mktemp -d /tmp/allit-conversation-race.XXXXXX)
cleanup() {
  if [ -n "$holder" ]; then kill "$holder" 2>/dev/null || true; fi
  if [ -n "$waiter" ]; then kill "$waiter" 2>/dev/null || true; fi
  rm -rf -- "$dir"
}
trap cleanup EXIT

sql "$@" <<SQL
insert into allit_private.consent_documents(item,version,active) values ('conversation_memory','synthetic-race',true);
insert into auth.users(id) values ('$other_owner');
SQL

other_generation=$(sql "$@" <<SQL
set role authenticated;
set request.jwt.claim.sub = '$other_owner';
select public.allit_set_consent('conversation_memory','synthetic-race','granted','$grant_request',0);
SQL
)

# First transaction holds the real RPC lock. The second connection must reach that lock before commit.
run_order() {
  isolation=$1 order=$2
  shift 2
  sql "$@" -c "insert into auth.users(id) values ('$owner')"
  generation=$(sql "$@" <<SQL
set role authenticated;
set request.jwt.claim.sub = '$owner';
select public.allit_set_consent('conversation_memory','synthetic-race','granted','$grant_request',0);
SQL
  )
  at_time=$(sql "$@" -c 'select clock_timestamp()')
  save="public.allit_save_conversation('$session','char1','$generation',
    jsonb_build_array(jsonb_build_object('turn_id','$turn','role','user','content','synthetic race','created_at','$at_time')))"
  delete_account="public.allit_begin_account_deletion('$owner')"
  held_role=authenticated
  withdraw="public.allit_set_consent('conversation_memory','synthetic-race','withdrawn','$withdraw_request',1)"
  replay="public.allit_set_consent('conversation_memory','synthetic-race','granted','$grant_request',0)"
  if [ "$order" = save-first ] || [ "$order" = save-before-delete ]; then
    held="$save"
    waiting_sql="select $withdraw;"
    written=1
    if [ "$order" = save-before-delete ]; then
      waiting_sql="set local role service_role; select $delete_account;"
    fi
  else
    held="$withdraw"
    written=0
    case $order in
      delete-first|save-replay-during-delete)
        held="$delete_account"
        held_role=service_role
        if [ "$order" = save-replay-during-delete ]; then
          sql "$@" <<SQL
set role authenticated;
set request.jwt.claim.sub = '$owner';
select $save;
SQL
          written=1
        fi
        ;;
    esac
    if [ "$order" = replay ]; then
      waiting_sql="do \$\$begin
        if $replay <> '$generation'::uuid then raise exception 'replay receipt changed'; end if;
      end\$\$;"
    else
      failure=insufficient_privilege
      if [ "$isolation" = 'repeatable read' ]; then failure=serialization_failure; fi
      waiting_sql="do \$\$begin
        perform $save;
        raise exception 'expected save rejection';
      exception when $failure then null;
      end\$\$;"
    fi
  fi

  rm -f -- "$dir/hold.sql" "$dir/locked"
  mkfifo "$dir/hold.sql"
  sql "$@" < "$dir/hold.sql" > "$dir/hold.out" 2> "$dir/hold.err" &
  holder=$!
  exec 3>"$dir/hold.sql"
  cat >&3 <<SQL
begin isolation level $isolation;
set local role $held_role;
set local request.jwt.claim.sub = '$owner';
select $held;
\! touch "$dir/locked"
SQL
  for i in $(seq 1 100); do
    [ ! -f "$dir/locked" ] || break
    sleep .05
  done
  test -f "$dir/locked"

  sql "$@" 3>&- > "$dir/wait.out" 2> "$dir/wait.err" <<SQL &
set application_name = '$app';
begin isolation level $isolation;
set local role authenticated;
set local request.jwt.claim.sub = '$owner';
-- Establish a snapshot while the first transaction is still uncommitted.
select revision from public.allit_get_consent('conversation_memory');
$waiting_sql
commit;
SQL
  waiter=$!
  found=f
  for i in $(seq 1 100); do
    found=$(sql "$@" -c "select exists(select 1 from pg_stat_activity where application_name='$app' and wait_event_type='Lock' and wait_event='advisory')")
    [ "$found" != t ] || break
    sleep .05
  done
  case $order in
    *delete*)
      # A third connection must be able to write for a different account before the holder commits.
      test "$(sql "$@" <<SQL
set statement_timeout = '2s';
set role authenticated;
set request.jwt.claim.sub = '$other_owner';
select public.allit_save_conversation(gen_random_uuid(),'char1','$other_generation',
  jsonb_build_array(jsonb_build_object('turn_id',gen_random_uuid(),'role','user','content','other synthetic','created_at',clock_timestamp())));
SQL
)" = 1
      ;;
  esac
  printf '%s\n' 'commit;' '\q' >&3
  exec 3>&-
  wait "$holder" || { cat "$dir/hold.err" >&2; exit 1; }
  holder=
  test "$found" = t
  wait "$waiter" || { cat "$dir/wait.err" >&2; exit 1; }
  waiter=

  test "$(sql "$@" -c "select count(*) from public.messages where conversation_id='$session'")" = "$written"
  case $order in
    *delete*)
      sql "$@" <<SQL
set role authenticated;
set request.jwt.claim.sub = '$owner';
do \$\$begin
  if exists(select 1 from public.messages) then raise exception 'pending account deletion left messages visible'; end if;
  begin
    perform $save;
    raise exception 'fresh retry admitted a deleting account';
  exception when insufficient_privilege then null; end;
end\$\$;
reset role;
delete from auth.users where id='$owner';
do \$\$begin
  if exists(select 1 from public.messages where conversation_id='$session')
    or exists(select 1 from public.conversations where id='$session')
    or not exists(select 1 from public.messages where user_id='$other_owner') then
    raise exception 'account deletion cascade affected the wrong rows';
  end if;
end\$\$;
SQL
      ;;
    *)
  sql "$@" <<SQL
set role authenticated;
set request.jwt.claim.sub = '$owner';
do \$\$begin
  if not exists(select 1 from public.allit_get_consent('conversation_memory') where revision=2 and decision='withdrawn')
      or exists(select 1 from public.messages) then raise exception 'withdrawal state or visibility incorrect'; end if;
  if $replay <> '$generation'::uuid then raise exception 'retry receipt changed'; end if;
  begin
    perform $save;
    raise exception 'retry admitted an old generation';
  exception when insufficient_privilege then null; end;
end\$\$;
reset role;
delete from auth.users where id='$owner';
SQL
      ;;
  esac
  printf 'PASS %s / %s / fresh retry\n' "$isolation" "$order"
}

for isolation in 'read committed' 'repeatable read'; do
  run_order "$isolation" withdraw-first "$@"
  run_order "$isolation" save-first "$@"
  run_order "$isolation" replay "$@"
  run_order "$isolation" delete-first "$@"
  run_order "$isolation" save-before-delete "$@"
  run_order "$isolation" save-replay-during-delete "$@"
done
sql "$@" -c "delete from auth.users where id='$other_owner'; delete from allit_private.consent_documents where item='conversation_memory' and version='synthetic-race'"

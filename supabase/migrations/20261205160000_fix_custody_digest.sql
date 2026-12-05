-- Fix: append_custody_entry / verify_custody_chain failed on Supabase with
--   function digest(bytea, unknown) does not exist
-- because pgcrypto lives in schema `extensions`, while the functions used
-- SET search_path = public only.
--
-- Re-run this in the Supabase SQL editor if you already applied
-- 20261205150000_evidence_vault.sql before this fix.

create extension if not exists "pgcrypto" with schema extensions;

create or replace function public.append_custody_entry(
  p_user_id uuid,
  p_evidence_id uuid,
  p_action text,
  p_evidence_sha256 text,
  p_actor text default 'user'
)
returns public.custody_log
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_prev text := '';
  v_ts timestamptz := clock_timestamp();
  v_ts_iso text;
  v_entry text;
  v_row public.custody_log;
begin
  if p_action not in ('added', 'viewed', 'exported', 'shared', 'scanned', 'deleted') then
    raise exception 'invalid custody action: %', p_action;
  end if;
  if p_evidence_sha256 !~ '^[a-f0-9]{64}$' then
    raise exception 'sha256 must be 64-char lowercase hex';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(p_user_id::text, 0));

  select cl.entry_hash into v_prev
  from public.custody_log cl
  where cl.user_id = p_user_id
  order by cl.id desc
  limit 1
  for update;

  if v_prev is null then
    v_prev := '';
  end if;

  v_ts_iso := to_char(v_ts at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"');
  v_entry := encode(
    extensions.digest(
      convert_to(v_prev || '|' || p_evidence_sha256 || '|' || p_action || '|' || v_ts_iso, 'UTF8'),
      'sha256'::text
    ),
    'hex'
  );

  insert into public.custody_log (user_id, evidence_id, action, actor, ts, prev_hash, entry_hash)
  values (p_user_id, p_evidence_id, p_action, coalesce(nullif(p_actor, ''), 'user'), v_ts, v_prev, v_entry)
  returning * into v_row;

  return v_row;
end;
$$;

revoke all on function public.append_custody_entry(uuid, uuid, text, text, text) from public;
grant execute on function public.append_custody_entry(uuid, uuid, text, text, text) to service_role;

create or replace function public.verify_custody_chain(p_user_id uuid)
returns table (
  id bigint,
  evidence_id uuid,
  action text,
  ts timestamptz,
  expected_hash text,
  actual_hash text,
  ok boolean
)
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  r record;
  v_prev text := '';
  v_ts_iso text;
  v_expected text;
begin
  for r in
    select * from public.custody_log cl
    where cl.user_id = p_user_id
    order by cl.id asc
  loop
    v_ts_iso := to_char(r.ts at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"');
    select ei.sha256 into v_expected
    from public.evidence_items ei
    where ei.id = r.evidence_id;

    if v_expected is null then
      id := r.id;
      evidence_id := r.evidence_id;
      action := r.action;
      ts := r.ts;
      expected_hash := null;
      actual_hash := r.entry_hash;
      ok := null;
      return next;
      v_prev := r.entry_hash;
      continue;
    end if;

    v_expected := encode(
      extensions.digest(
        convert_to(v_prev || '|' || v_expected || '|' || r.action || '|' || v_ts_iso, 'UTF8'),
        'sha256'::text
      ),
      'hex'
    );

    id := r.id;
    evidence_id := r.evidence_id;
    action := r.action;
    ts := r.ts;
    expected_hash := v_expected;
    actual_hash := r.entry_hash;
    ok := (v_expected = r.entry_hash);
    return next;

    if not (v_expected = r.entry_hash) then
      return;
    end if;
    v_prev := r.entry_hash;
  end loop;
end;
$$;

revoke all on function public.verify_custody_chain(uuid) from public;
grant execute on function public.verify_custody_chain(uuid) to service_role;
grant execute on function public.verify_custody_chain(uuid) to authenticated;

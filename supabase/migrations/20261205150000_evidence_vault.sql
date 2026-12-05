-- FE-11 / BE-V1 — Evidence vault: metadata in Postgres, ciphertext in private Storage.
-- Passphrase and plaintext never stored. See docs/DATABASE.md.

-- Supabase installs extensions in schema `extensions` (not public).
create extension if not exists "pgcrypto" with schema extensions;

-- ---------------------------------------------------------------------------
-- evidence_items (metadata + storage path only)
-- ---------------------------------------------------------------------------
create table if not exists public.evidence_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  storage_path text not null,
  file_name text not null,
  sha256 text not null,
  mime text not null,
  size_bytes bigint not null check (size_bytes >= 0),
  source text not null check (source in ('upload', 'screenshot', 'recording', 'export')),
  device_time timestamptz,
  received_at timestamptz not null default now(),
  salt text not null,
  iv text not null,
  constraint evidence_items_sha256_hex check (sha256 ~ '^[a-f0-9]{64}$')
);

create index if not exists evidence_items_user_received_idx
  on public.evidence_items (user_id, received_at desc);

alter table public.evidence_items enable row level security;

drop policy if exists "evidence_items_own" on public.evidence_items;
create policy "evidence_items_own"
  on public.evidence_items for all
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- ---------------------------------------------------------------------------
-- custody_log (append-only hash chain per user)
-- ---------------------------------------------------------------------------
create table if not exists public.custody_log (
  id bigint generated always as identity primary key,
  user_id uuid not null,
  evidence_id uuid not null,
  action text not null check (
    action in ('added', 'viewed', 'exported', 'shared', 'scanned', 'deleted')
  ),
  actor text not null default 'user',
  ts timestamptz not null default now(),
  prev_hash text not null default '',
  entry_hash text not null
);

create index if not exists custody_log_user_ts_idx
  on public.custody_log (user_id, ts desc);

create index if not exists custody_log_evidence_idx
  on public.custody_log (evidence_id);

alter table public.custody_log enable row level security;

drop policy if exists "custody_log_own_select" on public.custody_log;
create policy "custody_log_own_select"
  on public.custody_log for select
  using (user_id = auth.uid());

-- Inserts go through append_custody_entry (security definer) or service role.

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

  -- Serialize chain updates per user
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
  -- Qualify digest: on Supabase pgcrypto lives in `extensions`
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
    -- Recompute needs evidence sha256; look up current item or accept stored chain only for added
    -- Verification uses entry formula with evidence sha256 from evidence_items when present.
    select ei.sha256 into v_expected
    from public.evidence_items ei
    where ei.id = r.evidence_id;

    if v_expected is null then
      -- Deleted items: cannot re-derive from table; report as unchecked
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

-- ---------------------------------------------------------------------------
-- Private Storage bucket: vault/{user_id}/{evidence_id}.enc
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'vault',
  'vault',
  false,
  110 * 1024 * 1024,
  array['application/octet-stream']
)
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "vault_select_own" on storage.objects;
create policy "vault_select_own"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'vault'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "vault_insert_own" on storage.objects;
create policy "vault_insert_own"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'vault'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "vault_update_own" on storage.objects;
create policy "vault_update_own"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'vault'
    and (storage.foldername(name))[1] = auth.uid()::text
  )
  with check (
    bucket_id = 'vault'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "vault_delete_own" on storage.objects;
create policy "vault_delete_own"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'vault'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

comment on table public.evidence_items is
  'Client-encrypted evidence metadata only; ciphertext lives in storage bucket vault.';
comment on table public.custody_log is
  'Append-only custody hash chain per user (FE-11 / BE-V1).';

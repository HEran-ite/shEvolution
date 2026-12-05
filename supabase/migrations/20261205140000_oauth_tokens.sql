-- Gmail OAuth refresh tokens (ciphertext only — never plaintext)
create table if not exists public.oauth_tokens (
  user_id uuid not null references auth.users (id) on delete cascade,
  provider text not null default 'google',
  refresh_token_enc text not null,
  access_token_enc text,
  access_expires_at timestamptz,
  email text,
  scope text,
  mode text not null default 'oauth' check (mode in ('oauth', 'demo')),
  connected_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, provider)
);

alter table public.oauth_tokens enable row level security;

create policy "oauth_tokens_own"
  on public.oauth_tokens for all
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

comment on table public.oauth_tokens is
  'Encrypted OAuth refresh tokens for Gmail readonly; API may also use service role.';

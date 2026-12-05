-- Melekte: privacy preferences used by Settings + export consent gate
alter table public.profiles
  add column if not exists auto_delete_enabled boolean not null default true;

alter table public.profiles
  add column if not exists require_export_consent boolean not null default true;

comment on column public.profiles.auto_delete_enabled is
  'When true, auto-delete jobs honor auto_delete_hours retention.';

comment on column public.profiles.require_export_consent is
  'When true, POST /api/privacy/export requires confirmed=true.';

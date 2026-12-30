create table if not exists public.site_events (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  visit uuid not null,
  seq integer not null check (seq >= 0),
  name text not null check (char_length(name) <= 24),
  path text not null check (char_length(path) <= 160),
  props jsonb not null default '{}'::jsonb,
  env text not null default 'live' check (env in ('live', 'local')),
  unique (visit, seq)
);

create index if not exists site_events_env_at on public.site_events (env, at desc);

alter table public.site_events enable row level security;
revoke all on public.site_events from anon, authenticated;
grant select, insert on public.site_events to service_role;

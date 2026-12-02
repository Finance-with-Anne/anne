-- First-party traffic analytics for the public site.
-- Written only by the server (service role) via /api/analytics/*; read only by the admin dashboard.
create table if not exists public.page_views (
  id uuid primary key default gen_random_uuid(),
  visitor_id text not null,
  session_id text not null,
  path text not null,
  referrer_host text,
  source text not null default 'Direct',
  utm_source text,
  utm_medium text,
  utm_campaign text,
  country text,
  device text,
  duration_ms integer,
  created_at timestamptz not null default now()
);

create index if not exists page_views_created_at_idx on public.page_views (created_at desc);
create index if not exists page_views_path_idx on public.page_views (path);

alter table public.page_views enable row level security;
-- No policies: anon/authenticated clients cannot read or write; service role bypasses RLS.

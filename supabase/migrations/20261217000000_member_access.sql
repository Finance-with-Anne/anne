-- Part A (additive, safe to run before the new code is deployed):
-- staff role helpers, course levels, per-student access columns, member extras.

-- ─────────────────────────────────────────────────────────────────────────────
-- 1. Staff roles
--
-- Staff are identified by auth.users.raw_app_meta_data->>'role' in
-- ('admin','editor'). app_metadata can only be written with the service role;
-- user_metadata is editable by the user, so it must never grant access.
-- ─────────────────────────────────────────────────────────────────────────────

create or replace function public.is_admin()
returns boolean
language sql
stable
as $$
  select coalesce(auth.jwt() -> 'app_metadata' ->> 'role', '') = 'admin'
$$;

create or replace function public.is_staff()
returns boolean
language sql
stable
as $$
  select coalesce(auth.jwt() -> 'app_metadata' ->> 'role', '') in ('admin', 'editor')
$$;

-- Editors already carry role=editor in user_metadata (set by the server when
-- the admin invited them); copy it to app_metadata. Admins are set separately.
update auth.users
set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) || '{"role":"editor"}'::jsonb
where raw_user_meta_data ->> 'role' = 'editor'
  and coalesce(raw_app_meta_data ->> 'role', '') not in ('admin', 'editor');

-- ─────────────────────────────────────────────────────────────────────────────
-- 3. Course levels and per-student access
-- ─────────────────────────────────────────────────────────────────────────────

alter table public.courses
  add column if not exists levels jsonb not null default '[]'::jsonb;

alter table public.course_enrollments
  add column if not exists level integer not null default 1,
  add column if not exists unlocked_lessons text[] not null default '{}',
  add column if not exists locked_lessons text[] not null default '{}';

-- ─────────────────────────────────────────────────────────────────────────────
-- 5. Extras: files or links the admin drops in for one specific person.
-- ─────────────────────────────────────────────────────────────────────────────

create table if not exists public.member_extras (
  id          uuid        primary key default gen_random_uuid(),
  user_id     uuid        not null references auth.users(id) on delete cascade,
  title       text        not null,
  url         text        not null,
  kind        text        not null default 'link' check (kind in ('link', 'file', 'video')),
  note        text,
  course_id   uuid        references public.courses(id) on delete set null,
  created_by  uuid        references auth.users(id) on delete set null,
  created_at  timestamptz not null default now()
);

create index if not exists member_extras_user_idx on public.member_extras (user_id, created_at desc);

alter table public.member_extras enable row level security;

drop policy if exists "Members read own extras" on public.member_extras;
create policy "Members read own extras"
  on public.member_extras for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Staff manage member_extras" on public.member_extras;
create policy "Staff manage member_extras"
  on public.member_extras for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

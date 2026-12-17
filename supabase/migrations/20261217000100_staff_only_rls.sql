-- Part B (lock-down). Run only AFTER the code that reads curriculum on the
-- server and checks app_metadata roles is deployed, and after admin accounts
-- have app_metadata.role = 'admin'. Before that, it would break the live site.

-- ─────────────────────────────────────────────────────────────────────────────
-- 2. Replace "any signed-in account can do everything" policies.
--
-- These were written as admin policies but checked only that the caller was
-- signed in, and anyone can sign up on the site. Public read policies on these
-- tables are separate and unchanged.
-- ─────────────────────────────────────────────────────────────────────────────

do $$
declare
  t text;
  admin_tables text[] := array[
    'booking_questions', 'booking_sessions', 'booking_slots', 'bookings', 'clients',
    'courses', 'editors', 'email_campaigns', 'google_tokens', 'lessons', 'products',
    'resources', 'subscribers', 'testimonials', 'youtube_videos'
  ];
  editor_tables text[] := array['blog_categories', 'blog_post_categories', 'blog_posts'];
begin
  foreach t in array admin_tables loop
    if to_regclass('public.' || t) is null then continue; end if;
    execute format('drop policy if exists %I on public.%I', 'Admins can do everything on ' || t, t);
    execute format('drop policy if exists %I on public.%I', 'Admins only on ' || t, t);
    execute format('drop policy if exists %I on public.%I', 'Staff manage ' || t, t);
    execute format(
      'create policy %I on public.%I for all to authenticated using (public.is_admin()) with check (public.is_admin())',
      'Staff manage ' || t, t
    );
  end loop;

  foreach t in array editor_tables loop
    if to_regclass('public.' || t) is null then continue; end if;
    execute format('drop policy if exists %I on public.%I', 'Admins can do everything on ' || t, t);
    execute format('drop policy if exists %I on public.%I', 'Staff manage ' || t, t);
    execute format(
      'create policy %I on public.%I for all to authenticated using (public.is_staff()) with check (public.is_staff())',
      'Staff manage ' || t, t
    );
  end loop;
end $$;

drop policy if exists "Authenticated can manage products" on public.products;

-- Students must not create or edit their own enrolments: that is how paid
-- access (and now the access level) is granted. Payment routes and the admin
-- use the service role.
drop policy if exists "Users can insert own enrollments" on public.course_enrollments;
drop policy if exists "Users can update own enrollments" on public.course_enrollments;

-- ─────────────────────────────────────────────────────────────────────────────
-- 4. Keep lesson video links out of the public API.
--
-- The published-courses read policy lets anyone read a course row, and
-- curriculum holds every lesson's video link and content. Customer-facing
-- roles may read every column except curriculum; the site reads curriculum on
-- the server (service role) and strips locked lessons before sending it.
-- NOTE: a column added to courses later must be added to this grant to be
-- readable by anon/authenticated.
-- ─────────────────────────────────────────────────────────────────────────────

revoke select on public.courses from anon, authenticated;
grant select (
  id, title, description, price, thumbnail_url, published, created_at, updated_at,
  category_id, level, language, what_you_learn, requirements, certificate,
  price_ngn, price_usd, price_gbp, is_free,
  sale_price_ngn, sale_price_usd, sale_price_gbp, sale_starts_at, sale_ends_at,
  levels
) on public.courses to anon, authenticated;


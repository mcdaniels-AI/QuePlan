-- QuePlan — least-privilege separation between admins and editors.
-- `is_admin()` keeps its historical meaning (admin OR editor) for content work.
-- Full-admin-only operations get a dedicated helper.

create or replace function public.is_full_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.user_roles
    where user_id = auth.uid()
      and role = 'admin'
  );
$$;

revoke all on function public.is_full_admin() from public;
grant execute on function public.is_full_admin() to anon, authenticated, service_role;

-- Roles and feature flags are owner-level controls.
drop policy if exists user_roles_admin_write on public.user_roles;
create policy user_roles_admin_write on public.user_roles
  for all to authenticated
  using (public.is_full_admin())
  with check (public.is_full_admin());

drop policy if exists flags_admin_write on public.feature_flags;
create policy flags_admin_write on public.feature_flags
  for all to authenticated
  using (public.is_full_admin())
  with check (public.is_full_admin());

-- Ingestion runs are operational; only owners may trigger or clear them.
drop policy if exists ingestion_runs_admin_all on public.ingestion_runs;
create policy ingestion_runs_admin_all on public.ingestion_runs
  for all to authenticated
  using (public.is_full_admin())
  with check (public.is_full_admin());

-- Editors may inspect candidates and create them through Edge Functions, but
-- only an owner may approve/reject. Split the previous all-access policy.
drop policy if exists ingestion_candidates_admin_all on public.ingestion_candidates;
create policy ingestion_candidates_staff_read on public.ingestion_candidates
  for select to authenticated
  using (public.is_admin());

create policy ingestion_candidates_owner_write on public.ingestion_candidates
  for all to authenticated
  using (public.is_full_admin())
  with check (public.is_full_admin());

-- QuePlan — RLS hardening (user_id constraints)
-- Applied as a new migration because 20261113000200_rls.sql was already deployed.

drop policy if exists reports_public_insert on public.reports;
create policy reports_public_insert on public.reports
  for insert to anon, authenticated with check (
    user_id is null or user_id = auth.uid()
  );

drop policy if exists analytics_public_insert on public.analytics_events;
create policy analytics_public_insert on public.analytics_events
  for insert to anon, authenticated with check (
    user_id is null or user_id = auth.uid()
  );

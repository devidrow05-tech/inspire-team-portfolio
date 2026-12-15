
create or replace function public.is_admin()
returns boolean language sql stable security invoker set search_path=''
as $$ select coalesce((select auth.jwt()->'app_metadata'->>'role'),'')='admin' $$;
revoke all on function public.is_admin() from public,anon;
grant execute on function public.is_admin() to authenticated;

drop policy if exists "Read own assignments or admin" on public.assignments;
create policy "Read own assignments or admin" on public.assignments for select to authenticated
using((select public.is_admin()) or (deleted_at is null and exists(select 1 from public.assignment_members am join public.member_accounts ma on ma.member_id=am.member_id where am.assignment_id=assignments.id and ma.auth_user_id=(select auth.uid()))));
drop policy if exists "Admins insert assignments" on public.assignments;
create policy "Admins insert assignments" on public.assignments for insert to authenticated with check((select public.is_admin()));
drop policy if exists "Admins update assignments" on public.assignments;
create policy "Admins update assignments" on public.assignments for update to authenticated using((select public.is_admin())) with check((select public.is_admin()));
drop policy if exists "Admins delete assignments" on public.assignments;
create policy "Admins delete assignments" on public.assignments for delete to authenticated using((select public.is_admin()));

drop policy if exists "Read own assignment rows or admin" on public.assignment_members;
create policy "Read own assignment rows or admin" on public.assignment_members for select to authenticated
using((select public.is_admin()) or exists(select 1 from public.member_accounts ma where ma.member_id=assignment_members.member_id and ma.auth_user_id=(select auth.uid())));
drop policy if exists "Admins insert assignment rows" on public.assignment_members;
create policy "Admins insert assignment rows" on public.assignment_members for insert to authenticated with check((select public.is_admin()));
drop policy if exists "Update own assignment rows or admin" on public.assignment_members;
create policy "Update own assignment rows or admin" on public.assignment_members for update to authenticated
using((select public.is_admin()) or exists(select 1 from public.member_accounts ma where ma.member_id=assignment_members.member_id and ma.auth_user_id=(select auth.uid())))
with check((select public.is_admin()) or exists(select 1 from public.member_accounts ma where ma.member_id=assignment_members.member_id and ma.auth_user_id=(select auth.uid())));
drop policy if exists "Admins delete assignment rows" on public.assignment_members;
create policy "Admins delete assignment rows" on public.assignment_members for delete to authenticated using((select public.is_admin()));

drop policy if exists "Read member account link or admin" on public.member_accounts;
create policy "Read member account link or admin" on public.member_accounts for select to authenticated using((select public.is_admin()) or auth_user_id=(select auth.uid()));
drop policy if exists "Read own notifications or admin" on public.notifications;
create policy "Read own notifications or admin" on public.notifications for select to authenticated using((select public.is_admin()) or recipient_id=(select auth.uid()));
drop policy if exists "Admins read activity logs" on public.admin_activity_logs;
create policy "Admins read activity logs" on public.admin_activity_logs for select to authenticated using((select public.is_admin()));
drop policy if exists "Read public or own team profiles or admin" on public.team_members;
create policy "Read public or own team profiles or admin" on public.team_members for select to authenticated
using(is_published=true or (select public.is_admin()) or exists(select 1 from public.member_accounts ma where ma.member_id=team_members.id and ma.auth_user_id=(select auth.uid())));

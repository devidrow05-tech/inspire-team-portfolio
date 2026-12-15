
alter table public.assignments alter column created_by set default auth.uid();
drop policy if exists "Members read assigned assignments" on public.assignments;
drop policy if exists "Admins manage assignments" on public.assignments;
create policy "Read own assignments or admin" on public.assignments for select to authenticated
using(coalesce((select auth.jwt()->'app_metadata'->>'role'),'')='admin' or (deleted_at is null and exists(select 1 from public.assignment_members am join public.member_accounts ma on ma.member_id=am.member_id where am.assignment_id=assignments.id and ma.auth_user_id=(select auth.uid()))));
create policy "Admins insert assignments" on public.assignments for insert to authenticated with check(coalesce((select auth.jwt()->'app_metadata'->>'role'),'')='admin');
create policy "Admins update assignments" on public.assignments for update to authenticated using(coalesce((select auth.jwt()->'app_metadata'->>'role'),'')='admin') with check(coalesce((select auth.jwt()->'app_metadata'->>'role'),'')='admin');
create policy "Admins delete assignments" on public.assignments for delete to authenticated using(coalesce((select auth.jwt()->'app_metadata'->>'role'),'')='admin');

drop policy if exists "Admins manage assignment members" on public.assignment_members;
drop policy if exists "Members read own assignment rows" on public.assignment_members;
drop policy if exists "Members update own assignment progress" on public.assignment_members;
create policy "Read own assignment rows or admin" on public.assignment_members for select to authenticated
using(coalesce((select auth.jwt()->'app_metadata'->>'role'),'')='admin' or exists(select 1 from public.member_accounts ma where ma.member_id=assignment_members.member_id and ma.auth_user_id=(select auth.uid())));
create policy "Admins insert assignment rows" on public.assignment_members for insert to authenticated with check(coalesce((select auth.jwt()->'app_metadata'->>'role'),'')='admin');
create policy "Update own assignment rows or admin" on public.assignment_members for update to authenticated
using(coalesce((select auth.jwt()->'app_metadata'->>'role'),'')='admin' or exists(select 1 from public.member_accounts ma where ma.member_id=assignment_members.member_id and ma.auth_user_id=(select auth.uid())))
with check(coalesce((select auth.jwt()->'app_metadata'->>'role'),'')='admin' or exists(select 1 from public.member_accounts ma where ma.member_id=assignment_members.member_id and ma.auth_user_id=(select auth.uid())));
create policy "Admins delete assignment rows" on public.assignment_members for delete to authenticated using(coalesce((select auth.jwt()->'app_metadata'->>'role'),'')='admin');

drop policy if exists "Admins read member account links" on public.member_accounts;
drop policy if exists "Members read own account link" on public.member_accounts;
create policy "Read member account link or admin" on public.member_accounts for select to authenticated
using(coalesce((select auth.jwt()->'app_metadata'->>'role'),'')='admin' or auth_user_id=(select auth.uid()));
drop policy if exists "Admins read all notifications" on public.notifications;
drop policy if exists "Users read own notifications" on public.notifications;
create policy "Read own notifications or admin" on public.notifications for select to authenticated
using(coalesce((select auth.jwt()->'app_metadata'->>'role'),'')='admin' or recipient_id=(select auth.uid()));
drop policy if exists "Members read own team profile" on public.team_members;
drop policy if exists "Members visible to signed-in admin" on public.team_members;
create policy "Read public or own team profiles or admin" on public.team_members for select to authenticated
using(is_published=true or coalesce((select auth.jwt()->'app_metadata'->>'role'),'')='admin' or exists(select 1 from public.member_accounts ma where ma.member_id=team_members.id and ma.auth_user_id=(select auth.uid())));

create index if not exists admin_activity_actor_idx on public.admin_activity_logs(actor_id);
create index if not exists assignments_created_by_idx on public.assignments(created_by);
create index if not exists member_accounts_linked_by_idx on public.member_accounts(linked_by);
revoke all on function public.audit_workspace_change() from public,anon,authenticated;
revoke all on function public.guard_member_assignment_update() from public,anon,authenticated;
revoke all on function public.notify_assignment_member() from public,anon,authenticated;
revoke all on function public.admin_link_member_account(uuid,text) from public,anon;
grant execute on function public.admin_link_member_account(uuid,text) to authenticated;


create table if not exists public.member_accounts (
  member_id uuid primary key references public.team_members(id) on delete cascade,
  auth_user_id uuid not null unique references auth.users(id) on delete cascade,
  linked_at timestamptz not null default now(),
  linked_by uuid references auth.users(id) on delete set null
);
create table if not exists public.assignments (
  id uuid primary key default gen_random_uuid(),
  title text not null check(length(trim(title)) between 1 and 180),
  description text not null default '',
  instructions text not null default '',
  priority text not null default 'medium' check(priority in ('low','medium','high','urgent')),
  start_date date,
  due_date date,
  estimated_hours numeric(7,2) check(estimated_hours is null or estimated_hours>=0),
  reference_links jsonb not null default '[]'::jsonb,
  created_by uuid not null default auth.uid() references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create table if not exists public.assignment_members (
  id uuid primary key default gen_random_uuid(),
  assignment_id uuid not null references public.assignments(id) on delete cascade,
  member_id uuid not null references public.team_members(id) on delete cascade,
  status text not null default 'assigned' check(status in ('assigned','accepted','in_progress','blocked','submitted_for_review','revision_requested','completed','cancelled')),
  progress integer not null default 0 check(progress between 0 and 100),
  blocked_reason text, submission_note text, admin_feedback text,
  accepted_at timestamptz, started_at timestamptz, submitted_at timestamptz, completed_at timestamptz,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique(assignment_id,member_id)
);
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  recipient_id uuid not null references auth.users(id) on delete cascade,
  type text not null, title text not null, body text, link_path text, entity_type text, entity_id uuid,
  is_read boolean not null default false, read_at timestamptz, created_at timestamptz not null default now()
);
create table if not exists public.admin_activity_logs (
  id bigint generated always as identity primary key,
  actor_id uuid references auth.users(id) on delete set null,
  actor_role text, action text not null, entity_type text not null, entity_id uuid,
  outcome text not null default 'success' check(outcome in ('success','failure','denied')),
  metadata jsonb not null default '{}'::jsonb, created_at timestamptz not null default now()
);
create index if not exists assignment_members_member_idx on public.assignment_members(member_id,updated_at desc);
create index if not exists assignment_members_assignment_idx on public.assignment_members(assignment_id);
create index if not exists assignments_due_idx on public.assignments(due_date) where deleted_at is null;
create index if not exists notifications_recipient_created_idx on public.notifications(recipient_id,created_at desc);
create index if not exists notifications_unread_idx on public.notifications(recipient_id,created_at desc) where is_read=false;
create index if not exists admin_activity_created_idx on public.admin_activity_logs(created_at desc);

alter table public.member_accounts enable row level security;
alter table public.assignments enable row level security;
alter table public.assignment_members enable row level security;
alter table public.notifications enable row level security;
alter table public.admin_activity_logs enable row level security;

create policy "Admins read member account links" on public.member_accounts for select to authenticated
using((select auth.jwt()->'app_metadata'->>'role')='admin');
create policy "Members read own account link" on public.member_accounts for select to authenticated
using(auth_user_id=(select auth.uid()));
create policy "Members read own team profile" on public.team_members for select to authenticated
using(exists(select 1 from public.member_accounts ma where ma.member_id=team_members.id and ma.auth_user_id=(select auth.uid())));

create policy "Admins manage assignments" on public.assignments for all to authenticated
using((select auth.jwt()->'app_metadata'->>'role')='admin')
with check((select auth.jwt()->'app_metadata'->>'role')='admin');
create policy "Members read assigned assignments" on public.assignments for select to authenticated
using(deleted_at is null and exists(select 1 from public.assignment_members am join public.member_accounts ma on ma.member_id=am.member_id where am.assignment_id=assignments.id and ma.auth_user_id=(select auth.uid())));

create policy "Admins manage assignment members" on public.assignment_members for all to authenticated
using((select auth.jwt()->'app_metadata'->>'role')='admin')
with check((select auth.jwt()->'app_metadata'->>'role')='admin');
create policy "Members read own assignment rows" on public.assignment_members for select to authenticated
using(exists(select 1 from public.member_accounts ma where ma.member_id=assignment_members.member_id and ma.auth_user_id=(select auth.uid())));
create policy "Members update own assignment progress" on public.assignment_members for update to authenticated
using(exists(select 1 from public.member_accounts ma where ma.member_id=assignment_members.member_id and ma.auth_user_id=(select auth.uid())))
with check(exists(select 1 from public.member_accounts ma where ma.member_id=assignment_members.member_id and ma.auth_user_id=(select auth.uid())));

create policy "Users read own notifications" on public.notifications for select to authenticated using(recipient_id=(select auth.uid()));
create policy "Admins read all notifications" on public.notifications for select to authenticated using((select auth.jwt()->'app_metadata'->>'role')='admin');
create policy "Users update own notifications" on public.notifications for update to authenticated
using(recipient_id=(select auth.uid())) with check(recipient_id=(select auth.uid()));
create policy "Admins read activity logs" on public.admin_activity_logs for select to authenticated
using((select auth.jwt()->'app_metadata'->>'role')='admin');

revoke all on public.member_accounts,public.assignments,public.assignment_members,public.notifications,public.admin_activity_logs from anon,public;
grant select on public.member_accounts to authenticated;
grant select,insert,update,delete on public.assignments,public.assignment_members to authenticated;
grant select,update on public.notifications to authenticated;
grant select on public.admin_activity_logs to authenticated;

create or replace function public.admin_link_member_account(p_member_id uuid,p_email text)
returns uuid language plpgsql security definer set search_path='' as $$
declare target_user_id uuid; target_role text; existing_member_id uuid;
begin
  if auth.uid() is null or coalesce((select auth.jwt()->'app_metadata'->>'role'),'')<>'admin' then
    raise exception 'Only an authenticated admin can link member accounts' using errcode='42501';
  end if;
  select id,raw_app_meta_data->>'role' into target_user_id,target_role from auth.users where lower(email)=lower(trim(p_email)) for update;
  if target_user_id is null then raise exception 'No Supabase Auth account exists for this email. Create/invite the account first.'; end if;
  if target_role='admin' then raise exception 'An admin account cannot be linked as a team member.'; end if;
  if not exists(select 1 from public.team_members where id=p_member_id) then raise exception 'Team member profile was not found.'; end if;
  select member_id into existing_member_id from public.member_accounts where auth_user_id=target_user_id;
  if existing_member_id is not null and existing_member_id<>p_member_id then raise exception 'This login is already linked to another team profile.'; end if;
  if exists(select 1 from public.member_accounts where member_id=p_member_id and auth_user_id<>target_user_id) then raise exception 'This team profile is already linked to another login.'; end if;
  update auth.users set raw_app_meta_data=coalesce(raw_app_meta_data,'{}'::jsonb)||jsonb_build_object('role','member') where id=target_user_id;
  insert into public.member_accounts(member_id,auth_user_id,linked_by) values(p_member_id,target_user_id,auth.uid())
  on conflict(member_id) do update set auth_user_id=excluded.auth_user_id,linked_by=excluded.linked_by,linked_at=now();
  insert into public.notifications(recipient_id,type,title,body,link_path,entity_type,entity_id)
  values(target_user_id,'account_linked','Your INSPIRE member account is ready','Your login is now linked to your team profile. Sign in to view assignments and updates.','/member','team_member',p_member_id);
  insert into public.notifications(recipient_id,type,title,body,link_path,entity_type,entity_id)
  select target_user_id,'assignment_assigned','New assignment: '||a.title,'An assignment already exists for your team profile.','/member/assignments','assignment',a.id
  from public.assignment_members am join public.assignments a on a.id=am.assignment_id
  where am.member_id=p_member_id and am.status not in ('completed','cancelled') and a.deleted_at is null;
  insert into public.admin_activity_logs(actor_id,actor_role,action,entity_type,entity_id,metadata)
  values(auth.uid(),'admin','linked_member_account','team_member',p_member_id,jsonb_build_object('member_account_email',lower(trim(p_email))));
  return target_user_id;
end; $$;
revoke all on function public.admin_link_member_account(uuid,text) from public,anon;
grant execute on function public.admin_link_member_account(uuid,text) to authenticated;

create or replace function public.guard_member_assignment_update()
returns trigger language plpgsql security definer set search_path='' as $$
begin
 if coalesce((select auth.jwt()->'app_metadata'->>'role'),'')<>'admin' then
  if new.assignment_id<>old.assignment_id or new.member_id<>old.member_id or new.admin_feedback is distinct from old.admin_feedback
    or new.created_at<>old.created_at or new.accepted_at is distinct from old.accepted_at
    or new.started_at is distinct from old.started_at or new.submitted_at is distinct from old.submitted_at
    or new.completed_at is distinct from old.completed_at then
    raise exception 'Members may only update their own progress and submission fields' using errcode='42501';
  end if;
  if new.status not in ('assigned','accepted','in_progress','blocked','submitted_for_review') then
    raise exception 'Members cannot set this assignment status' using errcode='42501';
  end if;
 end if;
 new.updated_at=now(); return new;
end; $$;
create trigger guard_member_assignment_update before update on public.assignment_members for each row execute function public.guard_member_assignment_update();

create or replace function public.notify_assignment_member()
returns trigger language plpgsql security definer set search_path='' as $$
declare recipient uuid; assignment_title text;
begin
 select ma.auth_user_id,a.title into recipient,assignment_title from public.member_accounts ma join public.assignments a on a.id=new.assignment_id where ma.member_id=new.member_id;
 if recipient is null then return new; end if;
 if tg_op='INSERT' then
  insert into public.notifications(recipient_id,type,title,body,link_path,entity_type,entity_id)
  values(recipient,'assignment_assigned','New assignment: '||assignment_title,'A new assignment has been assigned to you.','/member/assignments','assignment',new.assignment_id);
 elsif new.status is distinct from old.status or new.progress is distinct from old.progress or new.admin_feedback is distinct from old.admin_feedback then
  insert into public.notifications(recipient_id,type,title,body,link_path,entity_type,entity_id)
  values(recipient,'assignment_updated','Assignment updated: '||assignment_title,'Your assignment status or progress has been updated.','/member/assignments','assignment',new.assignment_id);
 end if;
 return new;
end; $$;
create trigger notify_assignment_member after insert or update on public.assignment_members for each row execute function public.notify_assignment_member();

create or replace function public.audit_workspace_change()
returns trigger language plpgsql security definer set search_path='' as $$
declare record_id uuid; action_name text; details jsonb;
begin
 if tg_op='DELETE' then record_id:=old.id; details:=jsonb_build_object('previous_status',to_jsonb(old)->>'status');
 else record_id:=new.id; details:=jsonb_build_object('status',to_jsonb(new)->>'status'); end if;
 action_name:=lower(tg_op)||'_'||tg_table_name;
 insert into public.admin_activity_logs(actor_id,actor_role,action,entity_type,entity_id,metadata)
 values(auth.uid(),coalesce((select auth.jwt()->'app_metadata'->>'role'),'system'),action_name,tg_table_name,record_id,details);
 if tg_op='DELETE' then return old; else return new; end if;
end; $$;
create trigger audit_assignments after insert or update or delete on public.assignments for each row execute function public.audit_workspace_change();
create trigger audit_assignment_members after insert or update or delete on public.assignment_members for each row execute function public.audit_workspace_change();

do $$ begin
 if exists(select 1 from pg_publication where pubname='supabase_realtime') then
  if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='notifications') then alter publication supabase_realtime add table public.notifications; end if;
  if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='assignment_members') then alter publication supabase_realtime add table public.assignment_members; end if;
 end if;
end $$;

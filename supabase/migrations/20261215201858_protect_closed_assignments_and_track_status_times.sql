create or replace function public.guard_member_assignment_update()
returns trigger language plpgsql security definer set search_path='' as $$
begin
  if coalesce((select auth.jwt()->'app_metadata'->>'role'),'')<>'admin' then
    if old.status in ('completed','cancelled') then
      raise exception 'Closed assignments cannot be changed by members' using errcode='42501';
    end if;
    if new.assignment_id<>old.assignment_id or new.member_id<>old.member_id
      or new.admin_feedback is distinct from old.admin_feedback
      or new.created_at<>old.created_at
      or new.accepted_at is distinct from old.accepted_at
      or new.started_at is distinct from old.started_at
      or new.submitted_at is distinct from old.submitted_at
      or new.completed_at is distinct from old.completed_at then
      raise exception 'Members may only update their own progress and submission fields' using errcode='42501';
    end if;
    if new.status not in ('assigned','accepted','in_progress','blocked','submitted_for_review') then
      raise exception 'Members cannot set this assignment status' using errcode='42501';
    end if;
  end if;
  if new.status='accepted' and old.status is distinct from new.status then new.accepted_at:=coalesce(old.accepted_at,now()); end if;
  if new.status='in_progress' and old.status is distinct from new.status then new.started_at:=coalesce(old.started_at,now()); end if;
  if new.status='submitted_for_review' and old.status is distinct from new.status then new.submitted_at:=now(); end if;
  if new.status='completed' and old.status is distinct from new.status then new.completed_at:=coalesce(old.completed_at,now()); end if;
  new.updated_at:=now();
  return new;
end; $$;

drop trigger if exists audit_team_members on public.team_members;
create trigger audit_team_members after insert or update or delete on public.team_members
for each row execute function public.audit_workspace_change();

drop trigger if exists audit_portfolio_projects on public.portfolio_projects;
create trigger audit_portfolio_projects after insert or update or delete on public.portfolio_projects
for each row execute function public.audit_workspace_change();

drop trigger if exists audit_contact_messages on public.contact_messages;
create trigger audit_contact_messages after insert or update or delete on public.contact_messages
for each row execute function public.audit_workspace_change();

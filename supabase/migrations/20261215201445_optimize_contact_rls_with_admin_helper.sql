
drop policy if exists "Admins can delete contact messages" on public.contact_messages;
create policy "Admins can delete contact messages" on public.contact_messages for delete to authenticated using((select public.is_admin()));
drop policy if exists "Admins can read contact messages" on public.contact_messages;
create policy "Admins can read contact messages" on public.contact_messages for select to authenticated using((select public.is_admin()));
drop policy if exists "Admins can update contact message status" on public.contact_messages;
create policy "Admins can update contact message status" on public.contact_messages for update to authenticated using((select public.is_admin())) with check((select public.is_admin()));

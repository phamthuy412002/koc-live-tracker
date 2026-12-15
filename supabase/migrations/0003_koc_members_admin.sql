-- Members: profile shown in the app, and only admins may add, change or remove members.
alter table koc_members
  add column if not exists name text,
  add column if not exists avatar_url text,
  add column if not exists invited_by text,
  add column if not exists last_sign_in_at timestamptz;

create or replace function koc_is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from koc_members where email = lower(auth.jwt() ->> 'email') and role = 'admin');
$$;

drop policy if exists koc_members_members on koc_members;
drop policy if exists koc_members_read on koc_members;
drop policy if exists koc_members_admin_write on koc_members;
create policy koc_members_read on koc_members for select to authenticated using (koc_is_member());
create policy koc_members_admin_write on koc_members for all to authenticated using (koc_is_admin()) with check (koc_is_admin());

-- Run ONCE in the Supabase SQL editor, after that account exists (Authentication > Users).
-- Replace the address, then run.
insert into public.user_roles (user_id, role)
select id, 'super_admin' from auth.users where email = 'YOUR-EMAIL@example.com'
on conflict (user_id, role) do nothing;

select u.email, r.role from public.user_roles r join auth.users u on u.id = r.user_id
where r.role = 'super_admin';   -- expect exactly your address

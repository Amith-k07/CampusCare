-- Demo setup: have each committee member sign up once, then authorize their profile.
-- Replace the email address with the member's login email. All officials have equal,
-- assignment-only access; there is no chairperson or unrestricted role.
update public.profiles p
set role = 'official', is_authorized_official = true
from auth.users u
where p.id = u.id and u.email = 'official.test01@edu.in';

-- CampusCare: apply through Supabase CLI or SQL editor before using API routes.
create extension if not exists pgcrypto;

create type public.app_role as enum ('student', 'official');
create type public.report_mode as enum ('anonymous', 'confidential');
create type public.complaint_status as enum ('submitted', 'under_review', 'in_progress', 'resolved', 'closed');
create type public.severity as enum ('low', 'medium', 'high', 'critical');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role public.app_role not null default 'student',
  full_name text not null check (char_length(full_name) between 2 and 120),
  register_number text unique,
  department text,
  year_of_study smallint check (year_of_study between 1 and 6),
  is_authorized_official boolean not null default false,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);

create table public.complaints (
  id uuid primary key default gen_random_uuid(),
  tracking_id text not null unique default ('CC-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 12))),
  tracking_secret uuid not null unique default gen_random_uuid(),
  reporter_id uuid references public.profiles(id) on delete set null,
  mode public.report_mode not null,
  category text not null check (category in ('ragging','harassment','bullying','teasing','threats','other_misconduct')),
  incident_date date not null,
  incident_location text not null check (char_length(incident_location) <= 300),
  description text not null check (char_length(description) between 20 and 12000),
  status public.complaint_status not null default 'submitted',
  suggested_category text, ai_severity public.severity, ai_summary text,
  ai_consent_at timestamptz,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  check ((mode = 'anonymous' and reporter_id is null) or (mode = 'confidential' and reporter_id is not null))
);

create table public.complaint_assignments (
  complaint_id uuid primary key references public.complaints(id) on delete cascade,
  official_id uuid not null references public.profiles(id),
  assigned_by uuid references public.profiles(id),
  assigned_at timestamptz not null default now()
);
create table public.complaint_evidence (
  id uuid primary key default gen_random_uuid(), complaint_id uuid not null references public.complaints(id) on delete cascade,
  storage_path text not null unique, original_name text not null, content_type text, bytes bigint not null check (bytes > 0 and bytes <= 314572800),
  uploaded_at timestamptz not null default now()
);
create table public.messages (
  id uuid primary key default gen_random_uuid(), complaint_id uuid not null references public.complaints(id) on delete cascade,
  sender_id uuid references public.profiles(id) on delete set null, sender_kind text not null check (sender_kind in ('student','official','anonymous')),
  body text not null check (char_length(body) between 1 and 5000), created_at timestamptz not null default now()
);
create table public.committee_discussions (
  id uuid primary key default gen_random_uuid(), complaint_id uuid not null references public.complaints(id) on delete cascade,
  author_id uuid not null references public.profiles(id), body text not null check (char_length(body) between 1 and 5000), created_at timestamptz not null default now()
);
create table public.notifications (id uuid primary key default gen_random_uuid(), recipient_id uuid not null references public.profiles(id) on delete cascade, title text not null, body text not null, read_at timestamptz, created_at timestamptz not null default now());
create table public.sos_alerts (id uuid primary key default gen_random_uuid(), reporter_id uuid references public.profiles(id) on delete set null, latitude numeric, longitude numeric, location_shared_at timestamptz, delivery_status text not null default 'created' check (delivery_status in ('created','delivery_attempted','acknowledged')), acknowledged_at timestamptz, created_at timestamptz not null default now());
create table public.complaint_activity_logs (id bigint generated always as identity primary key, complaint_id uuid not null references public.complaints(id) on delete cascade, actor_id uuid references public.profiles(id) on delete set null, event_type text not null, metadata jsonb not null default '{}'::jsonb, created_at timestamptz not null default now());

create index complaints_reporter_idx on public.complaints(reporter_id); create index assignments_official_idx on public.complaint_assignments(official_id); create index evidence_complaint_idx on public.complaint_evidence(complaint_id);
create or replace function public.is_assigned_official(target_complaint uuid) returns boolean language sql stable security definer set search_path = public as $$ select exists(select 1 from complaint_assignments a join profiles p on p.id=a.official_id where a.complaint_id=target_complaint and a.official_id=auth.uid() and p.role='official' and p.is_authorized_official) $$;
create or replace function public.handle_new_user() returns trigger language plpgsql security definer set search_path = public as $$ begin insert into public.profiles(id, full_name, register_number, department, year_of_study) values (new.id, coalesce(new.raw_user_meta_data->>'full_name','Student'), new.raw_user_meta_data->>'register_number', new.raw_user_meta_data->>'department', nullif(new.raw_user_meta_data->>'year_of_study','')::smallint); return new; end; $$;
create trigger on_auth_user_created after insert on auth.users for each row execute procedure public.handle_new_user();

alter table public.profiles enable row level security; alter table public.complaints enable row level security; alter table public.complaint_assignments enable row level security; alter table public.complaint_evidence enable row level security; alter table public.messages enable row level security; alter table public.committee_discussions enable row level security; alter table public.notifications enable row level security; alter table public.sos_alerts enable row level security; alter table public.complaint_activity_logs enable row level security;
create policy "own profile" on public.profiles for select using (id=auth.uid()); create policy "update own profile" on public.profiles for update using (id=auth.uid()) with check (id=auth.uid() and role='student' and is_authorized_official=false);
create policy "student sees confidential reports" on public.complaints for select using (reporter_id=auth.uid() or public.is_assigned_official(id));
create policy "student creates confidential report" on public.complaints for insert with check (mode='confidential' and reporter_id=auth.uid());
create policy "student creates anonymous report" on public.complaints for insert with check (mode='anonymous' and reporter_id is null);
create policy "assigned official updates report" on public.complaints for update using (public.is_assigned_official(id));
create policy "assigned access assignment" on public.complaint_assignments for select using (official_id=auth.uid());
create policy "evidence access" on public.complaint_evidence for select using (exists(select 1 from complaints c where c.id=complaint_id and (c.reporter_id=auth.uid() or public.is_assigned_official(c.id))));
create policy "message access" on public.messages for select using (exists(select 1 from complaints c where c.id=complaint_id and (c.reporter_id=auth.uid() or public.is_assigned_official(c.id))));
create policy "message send" on public.messages for insert with check (sender_id=auth.uid() and exists(select 1 from complaints c where c.id=complaint_id and (c.reporter_id=auth.uid() or public.is_assigned_official(c.id))));
create policy "official discussion access" on public.committee_discussions for select using (public.is_assigned_official(complaint_id)); create policy "official discussion post" on public.committee_discussions for insert with check (author_id=auth.uid() and public.is_assigned_official(complaint_id));
create policy "own notifications" on public.notifications for select using (recipient_id=auth.uid()); create policy "own sos" on public.sos_alerts for select using (reporter_id=auth.uid()); create policy "student creates sos" on public.sos_alerts for insert with check (reporter_id=auth.uid());
create policy "activity access" on public.complaint_activity_logs for select using (exists(select 1 from complaints c where c.id=complaint_id and (c.reporter_id=auth.uid() or public.is_assigned_official(c.id))));

insert into storage.buckets (id, name, public, file_size_limit) values ('complaint-evidence','complaint-evidence',false,314572800) on conflict (id) do update set public=false, file_size_limit=314572800;
create policy "private evidence read" on storage.objects for select using (bucket_id='complaint-evidence' and (storage.foldername(name))[1] in (select id::text from public.complaints where reporter_id=auth.uid() or public.is_assigned_official(id)));

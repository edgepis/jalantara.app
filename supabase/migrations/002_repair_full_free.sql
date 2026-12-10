do $$ begin
  create type public.user_role as enum ('REPORTER','ADMIN');
exception
  when duplicate_object then null;
end $$;

do $$ begin
  create type public.report_status as enum ('SUBMITTED','ACCEPTED','REJECTED','SCHEDULED','IN_PROGRESS','COMPLETED');
exception
  when duplicate_object then null;
end $$;

do $$ begin
  create type public.report_severity as enum ('LIGHT','MEDIUM','HEAVY');
exception
  when duplicate_object then null;
end $$;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null,
  role public.user_role not null default 'REPORTER',
  created_at timestamptz not null default now()
);

create table if not exists public.regions (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  is_active boolean not null default true
);

create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles(id),
  region_id uuid references public.regions(id),
  latitude double precision not null,
  longitude double precision not null,
  street_reference text not null,
  description text not null,
  severity public.report_severity not null,
  status public.report_status not null default 'SUBMITTED',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.report_status_history (
  id uuid primary key default gen_random_uuid(),
  report_id uuid not null references public.reports(id) on delete cascade,
  actor_user_id uuid not null references public.profiles(id),
  from_status public.report_status,
  to_status public.report_status not null,
  reason text,
  created_at timestamptz not null default now()
);

create table if not exists public.progress_updates (
  id uuid primary key default gen_random_uuid(),
  report_id uuid not null references public.reports(id) on delete cascade,
  actor_admin_id uuid not null references public.profiles(id),
  status public.report_status,
  schedule_at timestamptz,
  note text,
  created_at timestamptz not null default now()
);

create table if not exists public.report_media (
  id uuid primary key default gen_random_uuid(),
  report_id uuid not null references public.reports(id) on delete cascade,
  progress_update_id uuid references public.progress_updates(id) on delete cascade,
  category text not null check (category in ('REPORT','BEFORE_REPAIR','AFTER_REPAIR')),
  object_key text not null,
  mime_type text not null,
  size_bytes bigint not null,
  created_at timestamptz not null default now()
);

create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, name, role)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'name', split_part(new.email, '@', 1)),
    'REPORTER'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_auth_user();

alter table public.profiles enable row level security;
alter table public.regions enable row level security;
alter table public.reports enable row level security;
alter table public.report_status_history enable row level security;
alter table public.progress_updates enable row level security;
alter table public.report_media enable row level security;

drop policy if exists "profiles own read" on public.profiles;
create policy "profiles own read"
  on public.profiles for select
  using (auth.uid() = id);

drop policy if exists "public region read" on public.regions;
create policy "public region read"
  on public.regions for select
  using (is_active = true);

drop policy if exists "public verified report read" on public.reports;
create policy "public verified report read"
  on public.reports for select
  using (
    status in ('ACCEPTED','SCHEDULED','IN_PROGRESS','COMPLETED')
    or auth.uid() = reporter_id
  );

drop policy if exists "reporter insert own report" on public.reports;
create policy "reporter insert own report"
  on public.reports for insert
  with check (auth.uid() = reporter_id);

drop policy if exists "reporter update own submitted report" on public.reports;
create policy "reporter update own submitted report"
  on public.reports for update
  using (auth.uid() = reporter_id and status = 'SUBMITTED')
  with check (auth.uid() = reporter_id);

drop policy if exists "admin update reports" on public.reports;
create policy "admin update reports"
  on public.reports for update
  using (
    exists (
      select 1
      from public.profiles p
      where p.id = auth.uid() and p.role = 'ADMIN'
    )
  );

drop policy if exists "own or verified history read" on public.report_status_history;
create policy "own or verified history read"
  on public.report_status_history for select
  using (
    exists (
      select 1
      from public.reports r
      where r.id = report_id
        and (r.reporter_id = auth.uid() or r.status in ('ACCEPTED','SCHEDULED','IN_PROGRESS','COMPLETED'))
    )
  );

drop policy if exists "admin manage progress" on public.progress_updates;
create policy "admin manage progress"
  on public.progress_updates for all
  using (
    exists (
      select 1
      from public.profiles p
      where p.id = auth.uid() and p.role = 'ADMIN'
    )
  );

drop policy if exists "read permitted media" on public.report_media;
create policy "read permitted media"
  on public.report_media for select
  using (
    exists (
      select 1
      from public.reports r
      where r.id = report_id
        and (
          r.reporter_id = auth.uid()
          or r.status in ('ACCEPTED','SCHEDULED','IN_PROGRESS','COMPLETED')
        )
    )
  );

grant usage on schema public to anon, authenticated;
grant select on public.profiles, public.regions, public.reports,
  public.report_status_history, public.progress_updates, public.report_media
  to anon, authenticated;
grant insert, update on public.reports to authenticated;
grant insert, update on public.report_status_history, public.progress_updates,
  public.report_media to authenticated;

insert into storage.buckets (id, name, public)
values ('jalantara-media', 'jalantara-media', false)
on conflict (id) do update set public = false;

insert into public.regions (name)
values ('Banjarbaru'), ('Kalimantan Selatan')
on conflict (name) do nothing;

notify pgrst, 'reload schema';

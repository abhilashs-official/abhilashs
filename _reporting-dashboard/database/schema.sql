create extension if not exists pgcrypto;

create table if not exists public.team_members (
  id uuid primary key default gen_random_uuid(),
  auth_user_id uuid unique references auth.users(id) on delete set null,
  member_code text not null unique,
  display_name text not null,
  role text not null default 'Business Development Officer',
  is_active boolean not null default true,
  can_import boolean not null default false,
  created_at timestamptz not null default now(),
  constraint team_members_code_format check (member_code ~ '^[A-Za-z0-9_-]{2,40}$')
);

create table if not exists public.performance_reports (
  id bigint generated always as identity primary key,
  member_id uuid not null references public.team_members(id) on delete restrict,
  report_month date not null,
  live_customers integer not null check (live_customers >= 0),
  monthly_collection numeric(14,2) not null check (monthly_collection >= 0),
  all_time_collection numeric(14,2) not null check (all_time_collection >= monthly_collection),
  updated_at timestamptz not null default now(),
  constraint performance_reports_month_start check (extract(day from report_month) = 1),
  constraint performance_reports_member_month unique (member_id, report_month)
);

create or replace function public.is_active_team_member()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
    from public.team_members
    where auth_user_id = auth.uid()
      and is_active = true
  );
$$;

revoke all on function public.is_active_team_member() from public;
grant execute on function public.is_active_team_member() to authenticated;
grant usage on schema public to authenticated, service_role;

alter table public.team_members enable row level security;
alter table public.performance_reports enable row level security;

revoke all on public.team_members from anon, authenticated;
revoke all on public.performance_reports from anon, authenticated;
grant select (id, display_name, role, is_active) on public.team_members to authenticated;
grant select (member_id, report_month, live_customers, monthly_collection, all_time_collection)
  on public.performance_reports to authenticated;
grant all on public.team_members, public.performance_reports to service_role;
grant usage, select on all sequences in schema public to service_role;

drop policy if exists "Active team members can view active teammates" on public.team_members;
create policy "Active team members can view active teammates"
  on public.team_members
  for select
  to authenticated
  using (public.is_active_team_member() and is_active);

drop policy if exists "Active team members can view reports" on public.performance_reports;
create policy "Active team members can view reports"
  on public.performance_reports
  for select
  to authenticated
  using (
    public.is_active_team_member()
    and exists (
      select 1
      from public.team_members as member
      where member.id = performance_reports.member_id
        and member.is_active = true
    )
  );

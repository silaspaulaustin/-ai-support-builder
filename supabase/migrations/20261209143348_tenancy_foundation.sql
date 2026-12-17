-- =============================================================================
-- Migration: tenancy foundation (M2.2)
--
-- Creates: profiles, organizations, memberships, platform_admins
-- Functions: set_updated_at(), org_role(), handle_new_user(), create_organization()
-- Destructive: NO (creates new objects only)
--
-- Security model (see DATABASE-SCHEMA.md → "RLS policy model"):
--   * Row Level Security (RLS) is enabled on every table. With RLS on, a
--     table returns NOTHING unless a policy explicitly allows it.
--   * Browser/user requests run as the `authenticated` (signed in) or `anon`
--     (signed out) Postgres role. They get only the minimum grants below.
--   * Trusted server code uses the secret key (`service_role`), which
--     bypasses RLS. It must check permissions itself.
-- =============================================================================


-- -----------------------------------------------------------------------------
-- Helper: keep updated_at current on every UPDATE.
-- `set search_path = ''` forces fully-qualified names (public.x), which
-- prevents a class of attacks where a malicious object shadows a real one.
-- -----------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;


-- -----------------------------------------------------------------------------
-- profiles: one row per user (1:1 with auth.users, which Supabase Auth owns).
-- -----------------------------------------------------------------------------
create table public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  full_name   text check (char_length(full_name) <= 200),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();


-- -----------------------------------------------------------------------------
-- organizations: a business using the product (the "tenant").
-- -----------------------------------------------------------------------------
create table public.organizations (
  id                       uuid primary key default gen_random_uuid(),
  name                     text not null
                             check (char_length(btrim(name)) between 1 and 120),
  industry                 text check (industry in (
                             'ecommerce', 'restaurant', 'salon_spa', 'hotel',
                             'home_services', 'other')),
  website_url              text check (char_length(website_url) <= 2048),
  timezone                 text not null default 'UTC'
                             check (char_length(timezone) <= 64),
  -- Set only by trusted server code (billing arrives in Phase 5).
  plan                     text not null default 'trial',
  onboarding_completed_at  timestamptz,
  -- Soft delete: hidden immediately, purged later by a scheduled job.
  deleted_at               timestamptz,
  created_at               timestamptz not null default now(),
  updated_at               timestamptz not null default now()
);

create trigger organizations_set_updated_at
  before update on public.organizations
  for each row execute function public.set_updated_at();


-- -----------------------------------------------------------------------------
-- memberships: which users belong to which organization, and their role.
-- -----------------------------------------------------------------------------
create table public.memberships (
  org_id      uuid not null references public.organizations (id) on delete cascade,
  user_id     uuid not null references public.profiles (id) on delete cascade,
  role        text not null check (role in ('owner', 'admin', 'agent', 'viewer')),
  created_at  timestamptz not null default now(),
  primary key (org_id, user_id)
);

-- The primary key already indexes (org_id, user_id); this one serves
-- "which orgs is this user in?", which every RLS check asks.
create index memberships_user_id_idx on public.memberships (user_id);


-- -----------------------------------------------------------------------------
-- platform_admins: OUR staff (not business owners). Deliberately separate
-- from memberships so a business role can never grant platform powers.
-- -----------------------------------------------------------------------------
create table public.platform_admins (
  user_id     uuid primary key references auth.users (id) on delete cascade,
  created_at  timestamptz not null default now()
);


-- -----------------------------------------------------------------------------
-- org_role(org): the caller's role in `org`, or NULL if they are not a member
-- (or the org is soft-deleted). Every tenant policy is built on this.
--
-- SECURITY DEFINER means it runs with the function owner's rights, so it can
-- read memberships without itself being filtered by RLS (which would
-- otherwise recurse). It only ever looks up the CALLER (auth.uid()), so it
-- cannot be used to learn about other users.
-- -----------------------------------------------------------------------------
create or replace function public.org_role(org uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select m.role
  from public.memberships m
  join public.organizations o on o.id = m.org_id
  where m.org_id = org
    and m.user_id = (select auth.uid())
    and o.deleted_at is null;
$$;


-- -----------------------------------------------------------------------------
-- handle_new_user(): create a profile automatically when someone signs up.
-- -----------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name)
  values (
    new.id,
    nullif(left(btrim(new.raw_user_meta_data ->> 'full_name'), 200), '')
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();


-- -----------------------------------------------------------------------------
-- create_organization(): the ONLY way a signed-in user can create a business.
-- Creates the org and the caller's owner membership in one transaction, so an
-- org can never exist without an owner.
-- -----------------------------------------------------------------------------
create or replace function public.create_organization(
  org_name text,
  org_industry text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller uuid := (select auth.uid());
  owned_count int;
  new_org_id uuid;
begin
  if caller is null then
    raise exception 'Not authenticated' using errcode = '28000';
  end if;

  -- Abuse guard: cap how many businesses one account can own.
  select count(*) into owned_count
  from public.memberships m
  join public.organizations o on o.id = m.org_id
  where m.user_id = caller and m.role = 'owner' and o.deleted_at is null;

  if owned_count >= 10 then
    raise exception 'Organization limit reached' using errcode = 'P0001';
  end if;

  insert into public.organizations (name, industry)
  values (btrim(org_name), org_industry)
  returning id into new_org_id;

  insert into public.memberships (org_id, user_id, role)
  values (new_org_id, caller, 'owner');

  return new_org_id;
end;
$$;


-- -----------------------------------------------------------------------------
-- Function permissions. Postgres lets everyone (PUBLIC) execute new functions
-- by default; tighten that.
-- -----------------------------------------------------------------------------
revoke execute on function public.org_role(uuid) from public, anon;
grant  execute on function public.org_role(uuid) to authenticated;

revoke execute on function public.create_organization(text, text) from public, anon;
grant  execute on function public.create_organization(text, text) to authenticated;

-- Trigger-only functions: nobody calls these directly.
revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.set_updated_at() from public, anon, authenticated;


-- -----------------------------------------------------------------------------
-- Table permissions (GRANTs) — what each role may attempt at all.
-- RLS policies (below) then decide WHICH ROWS.
-- Supabase grants broad defaults on new tables; replace them with minimums.
-- -----------------------------------------------------------------------------
revoke all on public.profiles, public.organizations, public.memberships,
              public.platform_admins
  from anon, authenticated;

grant select on public.profiles to authenticated;
grant update (full_name) on public.profiles to authenticated;

grant select on public.organizations to authenticated;
-- Only these columns are editable by users. `plan` and `deleted_at` are
-- changed only by trusted server code.
grant update (name, industry, website_url, timezone, onboarding_completed_at)
  on public.organizations to authenticated;

-- Memberships are read-only to users for now. Invitations and role changes
-- arrive in Phase 4 via server code that enforces rules such as "an org
-- must always keep at least one owner".
grant select on public.memberships to authenticated;

-- platform_admins: no grants for anon/authenticated at all.

grant all on public.profiles, public.organizations, public.memberships,
             public.platform_admins
  to service_role;


-- -----------------------------------------------------------------------------
-- Row Level Security policies.
-- `(select auth.uid())` (wrapped in select) lets Postgres evaluate it once
-- per query instead of once per row.
-- -----------------------------------------------------------------------------
alter table public.profiles        enable row level security;
alter table public.organizations   enable row level security;
alter table public.memberships     enable row level security;
alter table public.platform_admins enable row level security;

-- profiles: you can see yourself and people who share an org with you.
create policy profiles_select_self_or_comember
  on public.profiles for select to authenticated
  using (
    id = (select auth.uid())
    or exists (
      select 1 from public.memberships m
      where m.user_id = profiles.id
        and public.org_role(m.org_id) is not null
    )
  );

create policy profiles_update_self
  on public.profiles for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- organizations: members can read; owners/admins can edit (allowed columns).
create policy organizations_select_member
  on public.organizations for select to authenticated
  using (public.org_role(id) is not null);

create policy organizations_update_admin
  on public.organizations for update to authenticated
  using (public.org_role(id) in ('owner', 'admin'))
  with check (public.org_role(id) in ('owner', 'admin'));

-- memberships: members can see who else is in their org.
create policy memberships_select_member
  on public.memberships for select to authenticated
  using (public.org_role(org_id) is not null);

-- platform_admins: intentionally NO policies (RLS on + no policy = no access).

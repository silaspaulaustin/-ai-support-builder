-- =============================================================================
-- Migration: AI agents (M3.3)
--
-- Creates: agents, agent_versions
-- Functions: create_agent(), publish_agent(), set_agent_active(),
--            set_agent_archived()
-- Destructive: NO (creates new objects only)
--
-- Model:
--   * agents.name + agents.config are the editable DRAFT.
--   * Publishing copies them into agent_versions, which users can never
--     change or delete. agents.published_version_id points at the live one.
--   * "Deleting" an agent archives it (archived_at). Nothing is erased.
--   * Users may only edit draft columns directly. Status, versions, archive
--     state and the public key change only through the functions below.
-- =============================================================================

create table public.agents (
  id                    uuid primary key default gen_random_uuid(),
  org_id                uuid not null references public.organizations (id) on delete cascade,
  name                  text not null
                          check (char_length(btrim(name)) between 1 and 80),
  description           text not null default ''
                          check (char_length(description) <= 300),
  -- Which starter template it came from.
  use_case              text not null
                          check (use_case in ('home_services', 'ecommerce', 'blank')),
  status                text not null default 'draft'
                          check (status in ('draft', 'published', 'inactive')),
  -- Identifies the agent to the website widget (M3.8). Visible to visitors,
  -- so not a secret, but random so it can't be guessed.
  public_key            text not null unique
                          default 'agt_' || replace(gen_random_uuid()::text, '-', ''),
  -- Draft settings. The app validates the fields (src/lib/agents/config.ts);
  -- the database limits type and size.
  config                jsonb not null
                          check (jsonb_typeof(config) = 'object'
                                 and octet_length(config::text) <= 32768),
  published_version_id  uuid,
  archived_at           timestamptz,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now(),

  -- Target for agent_versions' composite foreign key.
  unique (id, org_id),
  -- Only a never-published draft may lack a published version.
  check (status = 'draft' or published_version_id is not null),
  -- An archived agent is never live.
  check (archived_at is null or status <> 'published')
);

create index agents_org_id_idx on public.agents (org_id);

create trigger agents_set_updated_at
  before update on public.agents
  for each row execute function public.set_updated_at();


create table public.agent_versions (
  id            uuid primary key default gen_random_uuid(),
  agent_id      uuid not null,
  org_id        uuid not null,
  version       int not null check (version > 0),
  name          text not null,
  config        jsonb not null,
  published_by  uuid references public.profiles (id) on delete set null,
  created_at    timestamptz not null default now(),

  unique (agent_id, version),
  -- Target for agents' composite foreign key.
  unique (id, agent_id),
  -- Composite: a version's org always matches its agent's org.
  foreign key (agent_id, org_id)
    references public.agents (id, org_id) on delete cascade
);

-- An agent can only point at one of its OWN versions.
alter table public.agents
  add constraint agents_published_version_fkey
  foreign key (published_version_id, id)
  references public.agent_versions (id, agent_id);


-- -----------------------------------------------------------------------------
-- Functions. All are SECURITY DEFINER (they bypass RLS), so each one checks
-- the caller's role itself. A missing agent and someone else's agent give
-- the same error, so ids can't be probed.
-- -----------------------------------------------------------------------------

-- Creates a draft agent. Max 10 non-archived agents per business.
create or replace function public.create_agent(
  org uuid,
  agent_name text,
  agent_use_case text,
  agent_config jsonb
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  new_agent_id uuid;
begin
  if coalesce(public.org_role(org), '') not in ('owner', 'admin') then
    raise exception 'Not allowed' using errcode = '42501';
  end if;

  -- Lock the business row so two simultaneous requests can't both pass the cap.
  perform 1 from public.organizations o where o.id = org for update;

  if (select count(*) from public.agents a
      where a.org_id = org and a.archived_at is null) >= 10 then
    raise exception 'Agent limit reached' using errcode = 'P0001';
  end if;

  insert into public.agents (org_id, name, use_case, config)
  values (org, btrim(agent_name), agent_use_case, agent_config)
  returning id into new_agent_id;

  return new_agent_id;
end;
$$;


-- Snapshots the draft as a new version and makes it live. Returns the version
-- number. If nothing changed since the live version, no new one is created.
create or replace function public.publish_agent(agent uuid)
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  a public.agents;
  v public.agent_versions;
begin
  select * into a from public.agents where id = agent for update;

  if a.id is null or a.archived_at is not null
     or coalesce(public.org_role(a.org_id), '') not in ('owner', 'admin') then
    raise exception 'Agent not found' using errcode = 'P0002';
  end if;

  select * into v from public.agent_versions where id = a.published_version_id;

  if v.id is null or v.name <> a.name or v.config <> a.config then
    insert into public.agent_versions
      (agent_id, org_id, version, name, config, published_by)
    values (
      a.id, a.org_id,
      (select coalesce(max(version), 0) + 1
         from public.agent_versions where agent_id = a.id),
      a.name, a.config, (select auth.uid())
    )
    returning * into v;
  end if;

  update public.agents
  set status = 'published', published_version_id = v.id
  where id = a.id;

  return v.version;
end;
$$;


-- Turns a published agent off, or back on (same version as before).
create or replace function public.set_agent_active(agent uuid, active boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  a public.agents;
begin
  select * into a from public.agents where id = agent for update;

  if a.id is null or a.archived_at is not null
     or coalesce(public.org_role(a.org_id), '') not in ('owner', 'admin') then
    raise exception 'Agent not found' using errcode = 'P0002';
  end if;

  if a.published_version_id is null then
    raise exception 'Agent was never published' using errcode = 'P0001';
  end if;

  update public.agents
  set status = case when active then 'published' else 'inactive' end
  where id = a.id;
end;
$$;


-- Archives an agent (also turning it off), or brings it back. A restored
-- agent stays off until the owner turns it on, and counts toward the cap.
create or replace function public.set_agent_archived(agent uuid, archived boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  a public.agents;
begin
  select * into a from public.agents where id = agent;

  if a.id is null
     or coalesce(public.org_role(a.org_id), '') not in ('owner', 'admin') then
    raise exception 'Agent not found' using errcode = 'P0002';
  end if;

  -- Same lock order as create_agent: business first, then agent.
  perform 1 from public.organizations o where o.id = a.org_id for update;
  select * into a from public.agents where id = agent for update;

  if archived then
    update public.agents
    set archived_at = coalesce(a.archived_at, now()),
        status = case when a.status = 'published' then 'inactive' else a.status end
    where id = a.id;
  elsif a.archived_at is not null then
    if (select count(*) from public.agents x
        where x.org_id = a.org_id and x.archived_at is null) >= 10 then
      raise exception 'Agent limit reached' using errcode = 'P0001';
    end if;
    update public.agents set archived_at = null where id = a.id;
  end if;
end;
$$;


revoke execute on function public.create_agent(uuid, text, text, jsonb) from public, anon;
revoke execute on function public.publish_agent(uuid) from public, anon;
revoke execute on function public.set_agent_active(uuid, boolean) from public, anon;
revoke execute on function public.set_agent_archived(uuid, boolean) from public, anon;
grant execute on function public.create_agent(uuid, text, text, jsonb) to authenticated;
grant execute on function public.publish_agent(uuid) to authenticated;
grant execute on function public.set_agent_active(uuid, boolean) to authenticated;
grant execute on function public.set_agent_archived(uuid, boolean) to authenticated;


-- -----------------------------------------------------------------------------
-- Grants and Row Level Security
-- -----------------------------------------------------------------------------
revoke all on public.agents, public.agent_versions from anon, authenticated;

grant select on public.agents, public.agent_versions to authenticated;
grant update (name, description, config) on public.agents to authenticated;
grant all on public.agents, public.agent_versions to service_role;

alter table public.agents enable row level security;
alter table public.agent_versions enable row level security;

create policy agents_select_member
  on public.agents for select to authenticated
  using (public.org_role(org_id) is not null);

-- Archived agents are read-only until restored.
create policy agents_update_admin
  on public.agents for update to authenticated
  using (public.org_role(org_id) in ('owner', 'admin') and archived_at is null)
  with check (public.org_role(org_id) in ('owner', 'admin'));

create policy agent_versions_select_member
  on public.agent_versions for select to authenticated
  using (public.org_role(org_id) is not null);

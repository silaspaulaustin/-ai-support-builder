-- =============================================================================
-- Migration: knowledge base sources (M3.4)
--
-- Creates: knowledge_sources; private storage bucket "knowledge"
-- Functions: create_knowledge_source(), update_knowledge_text(),
--            queue_knowledge_source(), delete_knowledge_source(),
--            claim_knowledge_source() (server only)
-- Destructive: NO (creates new objects only)
--
-- Model:
--   * One row per thing the owner adds: a file, a web page, a question and
--     answer, or a text. `content` holds the plain text read from it.
--   * Files and web pages are read in the background. The row is also the
--     job: queued → processing → ready | failed.
--   * Users can only READ this table directly. Every change goes through a
--     function that checks the caller's role.
--   * Files live in a private bucket with no user policies at all: only
--     trusted server code can reach them.
-- =============================================================================

create table public.knowledge_sources (
  id                 uuid primary key default gen_random_uuid(),
  org_id             uuid not null references public.organizations (id) on delete cascade,
  type               text not null check (type in ('file', 'url', 'faq', 'text')),
  -- File name, page title, or the question of a 'faq'.
  title              text not null check (char_length(btrim(title)) between 1 and 300),
  status             text not null
                       check (status in ('uploading', 'queued', 'processing', 'ready', 'failed')),
  -- Plain text the agent will learn from. Null until it has been read.
  content            text check (char_length(content) between 1 and 500000),
  -- Shown to the owner when status = 'failed'.
  error_message      text check (char_length(error_message) <= 500),

  url                text check (char_length(url) <= 2048 and url ~ '^https?://'),
  storage_path       text unique,
  mime_type          text check (mime_type in (
                       'application/pdf',
                       'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
                       'text/plain')),
  size_bytes         bigint check (size_bytes between 1 and 10485760),

  -- Background processing. `claim_id` identifies the current worker, so a
  -- slow one that lost its claim can't overwrite a newer result.
  attempts           int not null default 0,
  claim_id           uuid,
  claimed_at         timestamptz,
  last_processed_at  timestamptz,

  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),

  check (type <> 'file' or (storage_path is not null and mime_type is not null
                            and size_bytes is not null)),
  check (type <> 'url' or url is not null),
  check (type not in ('faq', 'text') or (content is not null and status = 'ready')),
  check (status <> 'ready' or content is not null)
);

create index knowledge_sources_org_id_idx on public.knowledge_sources (org_id);
-- Finds unfinished work without scanning everything.
create index knowledge_sources_pending_idx on public.knowledge_sources (updated_at)
  where status in ('queued', 'processing');

create trigger knowledge_sources_set_updated_at
  before update on public.knowledge_sources
  for each row execute function public.set_updated_at();


-- -----------------------------------------------------------------------------
-- Functions for signed-in owners and admins. SECURITY DEFINER bypasses RLS,
-- so each checks the role itself. A missing source and someone else's give
-- the same error.
-- -----------------------------------------------------------------------------

-- Adds a source. Limits per business: 200 sources, of which 25 files.
create or replace function public.create_knowledge_source(
  org uuid,
  source_type text,
  source_title text,
  source_content text default null,
  source_url text default null,
  file_mime_type text default null,
  file_size_bytes bigint default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  new_id uuid := gen_random_uuid();
  typed boolean := source_type in ('faq', 'text');
begin
  if coalesce(public.org_role(org), '') not in ('owner', 'admin') then
    raise exception 'Not allowed' using errcode = '42501';
  end if;

  -- Lock the business row so simultaneous requests can't pass the limits.
  perform 1 from public.organizations o where o.id = org for update;

  if (select count(*) from public.knowledge_sources k
      where k.org_id = org) >= 200 then
    raise exception 'Knowledge limit reached' using errcode = 'P0001';
  end if;
  if source_type = 'file' and
     (select count(*) from public.knowledge_sources k
      where k.org_id = org and k.type = 'file') >= 25 then
    raise exception 'File limit reached' using errcode = 'P0001';
  end if;

  insert into public.knowledge_sources (
    id, org_id, type, title, status, content, url,
    storage_path, mime_type, size_bytes, last_processed_at
  )
  values (
    new_id, org, source_type, btrim(source_title),
    case source_type when 'file' then 'uploading'
                     when 'url' then 'queued'
                     else 'ready' end,
    case when typed then source_content end,
    case when source_type = 'url' then source_url end,
    case when source_type = 'file' then org::text || '/' || new_id::text end,
    case when source_type = 'file' then file_mime_type end,
    case when source_type = 'file' then file_size_bytes end,
    case when typed then now() end
  );
  return new_id;
end;
$$;


-- Edits a question and answer or a text.
create or replace function public.update_knowledge_text(
  source uuid,
  source_title text,
  source_content text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.knowledge_sources k
  set title = btrim(source_title), content = source_content,
      last_processed_at = now()
  where k.id = source and k.type in ('faq', 'text')
    and public.org_role(k.org_id) in ('owner', 'admin');
  if not found then
    raise exception 'Source not found' using errcode = 'P0002';
  end if;
end;
$$;


-- Queues a file or web page to be read: after an upload, to try again, or to
-- refresh a web page. Work in progress is left alone unless it looks stuck.
create or replace function public.queue_knowledge_source(source uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform 1 from public.knowledge_sources k
  where k.id = source and k.type in ('file', 'url')
    and public.org_role(k.org_id) in ('owner', 'admin');
  if not found then
    raise exception 'Source not found' using errcode = 'P0002';
  end if;

  update public.knowledge_sources k
  set status = 'queued', attempts = 0, claim_id = null, claimed_at = null,
      error_message = null
  where k.id = source
    and (k.status <> 'processing' or k.claimed_at < now() - interval '5 minutes');
end;
$$;


-- Permanently deletes a source. The app deletes the stored file first.
create or replace function public.delete_knowledge_source(source uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.knowledge_sources k
  where k.id = source and public.org_role(k.org_id) in ('owner', 'admin');
  if not found then
    raise exception 'Source not found' using errcode = 'P0002';
  end if;
end;
$$;


-- -----------------------------------------------------------------------------
-- Server only: hands a queued (or stuck) source to exactly one worker.
-- Returns no row if there is nothing to do or it failed to finish 3 times.
-- -----------------------------------------------------------------------------
create or replace function public.claim_knowledge_source(source uuid)
returns setof public.knowledge_sources
language sql
set search_path = ''
as $$
  update public.knowledge_sources k
  set status = 'processing', attempts = k.attempts + 1,
      claim_id = gen_random_uuid(), claimed_at = now()
  where k.id = source and k.attempts < 3
    and (k.status = 'queued'
         or (k.status = 'processing'
             and k.claimed_at < now() - interval '5 minutes'))
  returning k.*;
$$;


revoke execute on function public.create_knowledge_source(uuid, text, text, text, text, text, bigint) from public, anon;
revoke execute on function public.update_knowledge_text(uuid, text, text) from public, anon;
revoke execute on function public.queue_knowledge_source(uuid) from public, anon;
revoke execute on function public.delete_knowledge_source(uuid) from public, anon;
revoke execute on function public.claim_knowledge_source(uuid) from public, anon, authenticated;
grant execute on function public.create_knowledge_source(uuid, text, text, text, text, text, bigint) to authenticated;
grant execute on function public.update_knowledge_text(uuid, text, text) to authenticated;
grant execute on function public.queue_knowledge_source(uuid) to authenticated;
grant execute on function public.delete_knowledge_source(uuid) to authenticated;
grant execute on function public.claim_knowledge_source(uuid) to service_role;


-- -----------------------------------------------------------------------------
-- Grants and Row Level Security: members can read, nobody writes directly.
-- -----------------------------------------------------------------------------
revoke all on public.knowledge_sources from anon, authenticated;
grant select on public.knowledge_sources to authenticated;
grant all on public.knowledge_sources to service_role;

alter table public.knowledge_sources enable row level security;

create policy knowledge_sources_select_member
  on public.knowledge_sources for select to authenticated
  using (public.org_role(org_id) is not null);


-- -----------------------------------------------------------------------------
-- Private bucket. No storage policies are created on purpose: RLS is on for
-- storage.objects, so users have no direct access. Size and type are also
-- enforced by the storage service during upload.
-- -----------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'knowledge', 'knowledge', false, 10485760,
  array[
    'application/pdf',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'text/plain'
  ]
);

-- Disposable first screens. A new master automatically invalidates the old
-- screen and its random cache key. No update to a document or its plates.
create table public.ppk_evo_fronts (
  document_id uuid primary key references public.ppk_evo_documents(id) on delete cascade,
  source_sha256 text not null check (source_sha256 ~ '^[0-9a-f]{64}$'),
  front text not null check (length(front) between 4 and 1000000),
  front_sha256 text not null check (front_sha256 ~ '^[0-9a-f]{64}$'),
  cache_key text not null default encode(extensions.gen_random_bytes(32),'hex')
);
alter table public.ppk_evo_fronts enable row level security;
revoke all on table public.ppk_evo_fronts from public, anon, authenticated, service_role;
grant select on table public.ppk_evo_fronts to service_role;

-- Check the version and visibility in the same read as the key. A warmed
-- cover only needs a fresh grant and the editor's current copy on click.
create function public.ppk_evo_front(p_doc uuid, p_version integer, p_admin boolean, p_include boolean)
returns jsonb language sql stable security invoker set search_path='' as $$
  select jsonb_build_object(
    'pieces', d.binding->'pieces', 'bytes', d.binding->'bytes',
    'sha256', f.source_sha256, 'frontHash', f.front_sha256, 'cacheKey', f.cache_key,
    'front', case when p_include then f.front end,
    'copy', jsonb_build_object('title', d.title, 'season', d.season, 'story', d.body::jsonb)
  )
  from public.ppk_evo_documents d join public.ppk_evo_fronts f
    on f.document_id=d.id and f.source_sha256=d.binding->>'sha256'
  where d.id=p_doc and d.version=p_version and not d.removed and (not d.hidden or p_admin is true)
$$;
revoke all on function public.ppk_evo_front(uuid,integer,boolean,boolean) from public,anon,authenticated;
grant execute on function public.ppk_evo_front(uuid,integer,boolean,boolean) to service_role;

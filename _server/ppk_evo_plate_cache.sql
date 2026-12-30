-- Raw, immutable transport copy. Only the service can read through the
-- version/visibility check. No signed or public asset URLs are involved.
create domain public."application/vnd.ppk-plate" as bytea;
create table public.ppk_evo_plate_cache (
  document_id uuid not null references public.ppk_evo_documents(id) on delete cascade,
  source_sha256 text not null check (source_sha256 ~ '^[0-9a-f]{64}$'),
  part_no integer not null check (part_no between 0 and 127),
  payload bytea not null check (octet_length(payload) between 1 and 3000000),
  primary key (document_id, part_no)
);
-- The source is already compressed. Avoid a TOAST compression pass.
alter table public.ppk_evo_plate_cache alter column payload set storage external;
alter table public.ppk_evo_plate_cache enable row level security;
revoke all on table public.ppk_evo_plate_cache from public, anon, authenticated, service_role;
grant select on table public.ppk_evo_plate_cache to service_role;

create function public.ppk_evo_binary(p_doc uuid, p_version integer, p_part integer, p_admin boolean)
returns public."application/vnd.ppk-plate" language sql stable security invoker set search_path='' as $$
  select c.payload from public.ppk_evo_plate_cache c join public.ppk_evo_documents d
    on d.id=c.document_id and c.source_sha256=d.binding->>'sha256'
  where d.id=p_doc and d.version=p_version and not d.removed and (not d.hidden or p_admin is true)
    and c.part_no=p_part
$$;
revoke all on function public.ppk_evo_binary(uuid,integer,integer,boolean) from public,anon,authenticated;
grant execute on function public.ppk_evo_binary(uuid,integer,integer,boolean) to service_role;
notify pgrst, 'reload schema';

-- Populate separately for each imported master after checking its digest.
-- insert into public.ppk_evo_plate_cache(document_id,source_sha256,part_no,payload)
-- select id,binding->>'sha256',n,decode(public.ppk_evo_plate(id,version,n,true),'base64')
-- from public.ppk_evo_documents d cross join lateral
-- generate_series(0,((d.binding->>'pieces')::int-1)/4) n
-- where id=:doc and binding->>'sha256'=:digest and not removed;

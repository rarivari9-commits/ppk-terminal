-- A document's editable copy lives in body so journal, trash, undo and version
-- checks use the same path for a performance as for a plain text record.
-- Only the importer can attach the fixed edition. It contains NO user HTML.
alter table public.ppk_evo_documents
  add column binding jsonb check (binding is null or jsonb_typeof(binding)='object');

create table public.ppk_evo_plates (
  document_id uuid not null references public.ppk_evo_documents(id) on delete cascade,
  part_no integer not null check (part_no between 0 and 511),
  payload text not null check (length(payload) between 4 and 1000000),
  primary key (document_id, part_no)
);
alter table public.ppk_evo_plates enable row level security;
revoke all on table public.ppk_evo_plates from public, anon, authenticated, service_role;
grant select on table public.ppk_evo_plates to service_role;

-- Every transfer verifies visibility in the same statement that reads the data.
-- The service supplies admin mode only after checking its own administrator session.
create function public.ppk_evo_plate(p_doc uuid,p_version integer,p_part integer,p_admin boolean)
returns text language sql stable security invoker set search_path='' as $$
 select string_agg(p.payload,'' order by p.part_no)
 from public.ppk_evo_documents d join public.ppk_evo_plates p on p.document_id=d.id
 where d.id=p_doc and d.version=p_version and not d.removed and d.binding is not null
   and (not d.hidden or p_admin is true) and p_part between 0 and 127
   and p.part_no between p_part*4 and p_part*4+3
 having count(*)=least(4,(select (e.binding->>'pieces')::int from public.ppk_evo_documents e where e.id=p_doc)-p_part*4)
$$;
revoke all on function public.ppk_evo_plate(uuid,integer,integer,boolean) from public,anon,authenticated;
grant execute on function public.ppk_evo_plate(uuid,integer,integer,boolean) to service_role;

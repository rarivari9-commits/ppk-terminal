// Generate SQL for the four bundled records without replacing later edits from the archive editor.
import { readFileSync } from 'node:fs';
const raw = readFileSync(new URL('../room/archive.js',import.meta.url),'utf8');
const records = JSON.parse(raw.slice(raw.indexOf('window.PPK_ARCHIVE =')+'window.PPK_ARCHIVE ='.length).trim().replace(/;$/, ''));
const literal = value => "'" + value.replaceAll("'", "''") + "'";
const json = JSON.stringify(records.map(({id,command,title,description,blocks}) => ({id,command,body:{title,description,blocks}})));
process.stdout.write(`insert into public.ppk_archive (id, command, draft, published, version, published_version)
select r->>'id', r->>'command', r->'body', r->'body', 1, 1
from jsonb_array_elements(${literal(json)}::jsonb) with ordinality as bundle(r,position)
order by position
on conflict do nothing;
`);

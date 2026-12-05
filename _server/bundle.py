"""Build the single-file entry used by the Supabase dashboard and management API."""
from pathlib import Path
import sys

src = Path(__file__).resolve().parent / "functions" / "ppk"
repo = (src / "supabase.mjs").read_text().replace("export class Repository", "class Repository")
app = ((src / "app.mjs").read_text()
       .replace("import { Repository } from './supabase.mjs';", "")
       .replace("export async function verifier", "async function verifier")
       .replace("export function createHandler", "function createHandler"))
entry = (src / "index.ts").read_text().replace("import { createHandler } from './app.mjs';", "")
sys.stdout.write("\n".join((repo, app, entry)))

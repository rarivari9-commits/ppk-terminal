"""Build the single-file entry used by the Supabase dashboard and management API."""
from pathlib import Path
import sys

src = Path(__file__).resolve().parent / "functions" / "ppk"
inventory = (src.parents[2] / "room" / "evo" / "inventory-model.js").read_text()
repo = (src / "supabase.mjs").read_text().replace("export class Repository", "class Repository")
app = ((src / "app.mjs").read_text()
       .replace("import '../../../room/evo/inventory-model.js';", "")
       .replace("import { Repository } from './supabase.mjs';", "")
       .replace("export async function verifier", "async function verifier")
       .replace("export function createHandler", "function createHandler"))
entry = (src / "index.ts").read_text().replace("import { createHandler } from './app.mjs';", "")
sys.stdout.write("\n".join((inventory, repo, app, entry)))

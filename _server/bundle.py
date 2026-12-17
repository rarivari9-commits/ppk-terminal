"""Build the single-file entry used by the Supabase dashboard and management API."""
from pathlib import Path
import sys

src = Path(__file__).resolve().parent / "functions" / "ppk"
models = ("market-model.js", "inventory-model.js")
shared = [(src.parents[2] / "room" / "evo" / name).read_text() for name in models]
repo = (src / "supabase.mjs").read_text().replace("export class Repository", "class Repository")
app = ((src / "app.mjs").read_text()
       .replace("import { Repository } from './supabase.mjs';", "")
       .replace("export async function verifier", "async function verifier")
       .replace("export function createHandler", "function createHandler"))
for name in models:
    app = app.replace(f"import '../../../room/evo/{name}';", "")
entry = (src / "index.ts").read_text().replace("import { createHandler } from './app.mjs';", "")
sys.stdout.write("\n".join((*shared, repo, app, entry)))

"""Export the current Neo4j provenance graph to website/data/demo.js for the static site.

Usage:  uv run python scripts/export_site_data.py
"""

from __future__ import annotations

import json
from pathlib import Path

from agenttrace.config import Settings
from agenttrace.store import ProvStore

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "website" / "data" / "demo.js"  # a script, so the page also works from file://
WORKSPACE_FILES = sorted((ROOT / "examples" / "workspace").rglob("*.txt"))


def main() -> None:
    s = Settings.load()
    with ProvStore(s.neo4j_uri, s.neo4j_user, s.neo4j_password) as store:
        nodes, rels = store.dump()

    def clean(p: dict) -> dict:
        p = dict(p)
        if p.get("uri", "").startswith("file:"):
            # keep the path relative to the workspace; don't publish local disk paths
            p["uri"] = "workspace/" + p["uri"].split("/examples/workspace/", 1)[-1]
            p["label"] = p["uri"]
        return p

    data = {
        "nodes": [{**clean(n["props"]), "labels": n["labels"]} for n in nodes],
        "rels": rels,
        "files": [
            {"path": str(f.relative_to(ROOT / "examples" / "workspace")).replace("\\", "/"),
             "text": f.read_text(encoding="utf-8")}
            for f in WORKSPACE_FILES
        ],
    }
    OUT.parent.mkdir(parents=True, exist_ok=True)
    payload = json.dumps(data, indent=1, ensure_ascii=False)
    OUT.write_text(f"window.AGENTTRACE_DEMO = {payload};\n", encoding="utf-8")
    print(f"wrote {len(data['nodes'])} nodes, {len(rels)} relationships to {OUT}")


if __name__ == "__main__":
    main()

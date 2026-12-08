"""Turn an entity's lineage into a readable 'why' tree."""

from __future__ import annotations

from rich.text import Text
from rich.tree import Tree

from .store import ProvStore

STYLE = {
    "Answer": "bold green",
    "LLMResponse": "cyan",
    "ToolResult": "magenta",
    "Fact": "bold yellow",
    "Source": "bold blue",
    "Question": "white",
}

# Which parents to expand first: the evidence, then the reasoning steps.
ORDER = {"Source": 0, "Fact": 1, "ToolResult": 2, "LLMResponse": 3, "Question": 4, "Answer": 5}


def _node_text(row: dict, root_run: str | None = None) -> Text:
    e = row["entity"]
    kind = e.get("kind", "?")
    t = Text()
    t.append(f"{kind} ", style=STYLE.get(kind, ""))
    t.append(f"[{e['id']}] ", style="dim")
    body = e.get("uri") if kind == "Source" else (e.get("content") or e.get("label") or "")
    body = " ".join(str(body).split())
    t.append(body if len(body) <= 110 else body[:109] + "…")
    act = row.get("activity")
    if act and act.get("kind"):
        who = ", ".join(row.get("agents") or [])
        t.append(f"   ← {act['kind']}" + (f" by {who}" if who else ""), style="dim")
    if root_run and row.get("run_id") and row["run_id"] != root_run:
        t.append(f"   (from earlier run {row['run_id']})", style="italic yellow")
    if e.get("invalidated"):
        t.append(f"   ✗ INVALIDATED: {row.get('invalidated_reason') or ''}", style="bold red")
    elif e.get("tainted"):
        t.append("   ⚠ depends on invalidated data", style="bold red")
    return t


def build_tree(lineage: dict[str, dict], root_id: str, full: bool = False) -> Tree:
    """Depth-first over wasDerivedFrom. The graph is a DAG, so each node is drawn once;
    with full=True, later references to it are shown as '↺ ... (shown above)'."""
    root = lineage[root_id]
    root_run = root.get("run_id")
    tree = Tree(_node_text(root))
    seen = {root_id}

    def add(branch: Tree, eid: str) -> None:
        parents = [p for p in lineage[eid]["parents"] if p in lineage]
        parents.sort(key=lambda p: ORDER.get(lineage[p]["entity"].get("kind"), 9))
        for pid in parents:
            if pid in seen:
                kind = lineage[pid]["entity"].get("kind")
                if full or kind == "Source":  # always show where data came from
                    branch.add(Text(f"↺ {kind} [{pid}] (shown above)", style="dim"))
                continue
            seen.add(pid)
            add(branch.add(_node_text(lineage[pid], root_run)), pid)

    add(tree, root_id)
    return tree


def grounding(lineage: dict[str, dict]) -> dict[str, list[dict]]:
    """The evidence an answer ultimately rests on: external sources and remembered facts."""
    out: dict[str, list[dict]] = {"Source": [], "Fact": []}
    for row in lineage.values():
        kind = row["entity"].get("kind")
        if kind in out:
            out[kind].append(row)
    return out


def explain_text(store: ProvStore, entity_id: str,
                 full: bool = False) -> tuple[Tree, dict[str, list[dict]], dict]:
    lineage = store.lineage(entity_id)
    if entity_id not in lineage:
        raise KeyError(entity_id)
    return build_tree(lineage, entity_id, full), grounding(lineage), lineage


def plain_lineage(lineage: dict[str, dict], root_id: str) -> str:
    """A compact plain-text rendering, used as input when asking the model to narrate."""
    lines = []
    for row in lineage.values():
        e = row["entity"]
        body = e.get("uri") if e.get("kind") == "Source" else e.get("content") or e.get("label")
        status = " (INVALIDATED)" if e.get("invalidated") else " (TAINTED)" if e.get("tainted") else ""
        lines.append(f"{e['kind']} {e['id']}{status}: {' '.join(str(body).split())[:300]}")
        for p in row["parents"]:
            if p in lineage:
                lines.append(f"  {e['id']} was derived from {p}")
    return f"Root: {root_id}\n" + "\n".join(lines)

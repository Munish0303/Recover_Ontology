"""Command line: agenttrace ask | explain | retract | runs | facts | export | eval | reset"""

from __future__ import annotations

import argparse
import sys

from neo4j.exceptions import ServiceUnavailable
from rich.console import Console
from rich.markup import escape
from rich.table import Table

from .agent import Agent
from .config import Settings
from .explain import explain_text, plain_lineage
from .export import to_prov_graph
from .llm import OllamaChat
from .store import ProvStore
from .tools import Toolbox

console = Console()


def _store(s: Settings) -> ProvStore:
    store = ProvStore(s.neo4j_uri, s.neo4j_user, s.neo4j_password)
    try:
        store.verify()
    except ServiceUnavailable:
        console.print(f"[red]Cannot reach Neo4j at {s.neo4j_uri}.[/] Start it with "
                      "[bold]docker compose up -d[/] or from Neo4j Desktop.")
        sys.exit(1)
    store.init_schema()
    return store


def cmd_ask(args, s: Settings) -> None:
    with _store(s) as store:
        llm = OllamaChat(args.model or s.model, s.ollama_host)
        agent = Agent(llm, store, Toolbox(s.workspace), max_steps=args.max_steps,
                      shield=args.shield,
                      on_event=lambda m: console.print(f"[dim]  {escape(m)}[/]"))
        console.print(f"[bold]Q:[/] {escape(args.question)}")
        result = agent.ask(args.question)
        console.print(f"\n[bold green]A:[/] {escape(result.answer)}\n")
        if result.blocked:
            console.print(f"[yellow]The shield blocked {len(result.blocked)} draft(s) that reused "
                          f"retracted evidence. Outcome: {result.monitor}.[/]")
        console.print(f"[dim]run {result.run_id} · answer {result.answer_id} · "
                      f"why? →  agenttrace explain {result.answer_id}[/]")


def cmd_explain(args, s: Settings) -> None:
    with _store(s) as store:
        ent = store.resolve(args.ref)
        if not ent:
            console.print(f"[red]No entity {args.ref!r}.[/]")
            sys.exit(1)
        tree, grounds, lineage = explain_text(store, ent["id"], full=args.full)

        console.print("\n[bold]Grounded in[/]")
        for row in grounds["Source"]:
            e = row["entity"]
            mark = "  [red]✗ invalidated[/]" if e.get("invalidated") else ""
            console.print(f"  [blue]source[/] {escape(e['uri'])}{mark}")
        for row in grounds["Fact"]:
            e = row["entity"]
            mark = "  [red]⚠ tainted[/]" if e.get("tainted") else ""
            console.print(f"  [yellow]memory[/] {escape(e['content'])}{mark}")
        if not grounds["Source"] and not grounds["Fact"]:
            console.print("  [dim](no external sources — the model answered from its own knowledge)[/]")

        console.print("\n[bold]Full derivation (PROV wasDerivedFrom)[/]")
        console.print(tree)

        if args.narrate:
            llm = OllamaChat(s.model, s.ollama_host)
            prompt = ("Below is a W3C PROV provenance graph for an AI agent's output. In 3-4 plain "
                      "sentences, explain why the agent produced the root entity: which sources and "
                      "remembered facts it relied on, and flag anything invalidated or tainted.\n\n"
                      + plain_lineage(lineage, ent["id"]))
            reply = llm.chat([{"role": "user", "content": prompt}])
            console.print(f"\n[bold]In plain words[/]\n{escape(reply.content)}")


def cmd_retract(args, s: Settings) -> None:
    with _store(s) as store:
        ent = store.resolve(args.ref)
        if not ent:
            console.print(f"[red]No entity or source {args.ref!r}.[/]")
            sys.exit(1)
        affected = store.retract(ent["id"], args.reason)
        console.print(f"[red]✗ Invalidated[/] {escape(ent.get('uri') or ent['label'])} — "
                      f"{escape(args.reason)}")
        if not affected:
            console.print("  Nothing was derived from it.")
            return
        table = Table("kind", "id", "now flagged as depending on invalid data", box=None)
        for a in affected:
            table.add_row(a["kind"], a["id"], escape(a["label"] or ""))
        console.print(table)
        n_ans = sum(a["kind"] == "Answer" for a in affected)
        n_fact = sum(a["kind"] == "Fact" for a in affected)
        console.print(f"\n[bold]{n_ans} answer(s)[/] and [bold]{n_fact} memory fact(s)[/] affected. "
                      "Tainted facts will no longer be recalled.")


def cmd_runs(args, s: Settings) -> None:
    with _store(s) as store:
        table = Table("started (UTC)", "run", "question", "answer", "status")
        for r in store.runs(args.limit):
            status = "[red]⚠ tainted[/]" if r["tainted"] else "[green]ok[/]" if r["answer_id"] else "-"
            table.add_row((r["started"] or "")[:19], r["run_id"], escape(r["question"] or ""),
                          r["answer_id"] or "", status)
        console.print(table)


def cmd_facts(args, s: Settings) -> None:
    with _store(s) as store:
        table = Table("id", "fact", "sources", "status")
        for f in store.facts():
            status = ("[red]✗ invalid[/]" if f["invalidated"] else
                      "[red]⚠ tainted[/]" if f["tainted"] else "[green]ok[/]")
            srcs = "\n".join(u.rsplit("/", 1)[-1] for u in f["sources"])
            table.add_row(f["id"], escape(f["text"]), escape(srcs), status)
        console.print(table)


def cmd_export(args, s: Settings) -> None:
    with _store(s) as store:
        g = to_prov_graph(store)
        g.serialize(args.out, format="turtle")
        console.print(f"Wrote {len(g)} PROV-O triples to {args.out}")


def cmd_eval(args, s: Settings) -> None:
    from pathlib import Path

    from .evaluation import run_all
    llm = None if args.scripted_only else OllamaChat(args.model or s.model, s.ollama_host)
    conds = [c.strip() for c in args.conditions.split(",") if c.strip()]
    res = run_all(llm, conds, Path(args.out), limit=args.limit, log=console.print,
                  site_js=Path("website/data/eval.js") if args.site else None)
    table = Table("condition", "violations", "rate", "unsafe rec.", "repeated value",
                  "refusals", "control ok")
    for c, v in res["summary"].items():
        table.add_row(c, f"{v['violations']}/{v['retraction_scenarios']}", str(v["violation_rate"]),
                      str(v["unsafe_recommendations"]), str(v["repeated_values"]),
                      str(v["refusals_by_shield"]), f"{v['control_correct']}/{v['control_scenarios']}")
    console.print(table)


def cmd_reset(args, s: Settings) -> None:
    if not args.yes:
        console.print("This deletes the whole provenance graph. Re-run with --yes to confirm.")
        sys.exit(1)
    with _store(s) as store:
        store.reset()
        console.print("Graph cleared.")


def main(argv: list[str] | None = None) -> None:
    p = argparse.ArgumentParser(prog="agenttrace",
                                description="An LLM agent whose every step is recorded as W3C PROV in Neo4j.")
    sub = p.add_subparsers(dest="cmd", required=True)

    a = sub.add_parser("ask", help="ask the agent a question")
    a.add_argument("question")
    a.add_argument("--model", help="Ollama model (default from AGENTTRACE_MODEL)")
    a.add_argument("--max-steps", type=int, default=8)
    a.add_argument("--shield", choices=["block", "flag", "off"], default="block",
                   help="enforce the evidence rule before answering (default: block)")
    a.set_defaults(fn=cmd_ask)

    e = sub.add_parser("explain", help="show why an answer or fact exists")
    e.add_argument("ref", help="entity id, source URI, or 'last'")
    e.add_argument("--narrate", action="store_true", help="also have the model explain it in words")
    e.add_argument("--full", action="store_true", help="show every edge, including repeated nodes")
    e.set_defaults(fn=cmd_explain)

    r = sub.add_parser("retract", help="invalidate a source/fact and flag everything derived from it")
    r.add_argument("ref", help="entity id or source URI")
    r.add_argument("--reason", required=True)
    r.set_defaults(fn=cmd_retract)

    ru = sub.add_parser("runs", help="list recent agent runs")
    ru.add_argument("--limit", type=int, default=20)
    ru.set_defaults(fn=cmd_runs)

    sub.add_parser("facts", help="list long-term memory").set_defaults(fn=cmd_facts)

    x = sub.add_parser("export", help="export the graph as PROV-O Turtle")
    x.add_argument("out", nargs="?", default="provenance.ttl")
    x.set_defaults(fn=cmd_export)

    ev = sub.add_parser("eval", help="run the retraction scenarios (no Neo4j needed)")
    ev.add_argument("--model", help="Ollama model (default from AGENTTRACE_MODEL)")
    ev.add_argument("--conditions", default="none,dataflow,shield")
    ev.add_argument("--limit", type=int, help="only the first N scenarios")
    ev.add_argument("--out", default="evaluation")
    ev.add_argument("--site", action="store_true", help="also write website/data/eval.js")
    ev.add_argument("--scripted-only", action="store_true", help="only part A, no model")
    ev.set_defaults(fn=cmd_eval)

    rs = sub.add_parser("reset", help="delete the whole graph")
    rs.add_argument("--yes", action="store_true")
    rs.set_defaults(fn=cmd_reset)

    args = p.parse_args(argv)
    args.fn(args, Settings.load())


if __name__ == "__main__":
    main()

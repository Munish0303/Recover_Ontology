"""In-memory PROV store with the same interface as ProvStore.

Used by the evaluation harness and the unit tests, so neither needs a running Neo4j. It follows
the same graph model and the same taint rules as the Neo4j store; the end-to-end tests check the
Neo4j store against the same behaviour.
"""

from __future__ import annotations

import re
from collections import defaultdict
from typing import Any, Iterable

from .store import ACTIVITY_KINDS, ENTITY_KINDS, lucene_query, new_id, now


class MemoryProvStore:
    def __init__(self) -> None:
        self.reset()

    # -- plumbing (mirrors ProvStore) -----------------------------------------

    def close(self) -> None: ...
    def verify(self) -> None: ...
    def init_schema(self) -> None: ...

    def __enter__(self) -> "MemoryProvStore":
        return self

    def __exit__(self, *exc) -> None: ...

    def reset(self) -> None:
        self.nodes: dict[str, dict[str, Any]] = {}       # id or agent name -> props
        self.labels: dict[str, list[str]] = {}
        self.rels: list[tuple[str, str, str]] = []        # (src, REL, dst)
        self._relset: set[tuple[str, str, str]] = set()
        self._out: dict[tuple[str, str], list[str]] = defaultdict(list)
        self._in: dict[tuple[str, str], list[str]] = defaultdict(list)
        self._uri: dict[str, str] = {}

    def _rel(self, src: str, rel: str, dst: str) -> None:
        key = (src, rel, dst)
        if key in self._relset:
            return
        self._relset.add(key)
        self.rels.append(key)
        self._out[(src, rel)].append(dst)
        self._in[(dst, rel)].append(src)

    # -- writing ----------------------------------------------------------------

    def ensure_agent(self, name: str, kind: str = "SoftwareAgent") -> str:
        if name not in self.nodes:
            self.nodes[name] = {"name": name, "kind": kind, "created_at": now()}
            self.labels[name] = ["Agent"]
        return name

    def start_activity(self, kind: str, label: str, *, part_of: str | None = None,
                       agent: str | None = None, informed_by: str | None = None,
                       props: dict | None = None) -> str:
        if kind not in ACTIVITY_KINDS:
            raise ValueError(f"unknown activity kind {kind!r}")
        aid = new_id()
        self.nodes[aid] = {"id": aid, "kind": kind, "label": label, "startedAt": now(), **(props or {})}
        self.labels[aid] = ["Activity", kind]
        if part_of in self.nodes:
            self._rel(aid, "PART_OF", part_of)
        if agent in self.nodes:
            self._rel(aid, "WAS_ASSOCIATED_WITH", agent)
        if informed_by in self.nodes:
            self._rel(aid, "WAS_INFORMED_BY", informed_by)
        return aid

    def end_activity(self, activity_id: str, props: dict | None = None) -> None:
        self.nodes[activity_id].update({"endedAt": now(), **(props or {})})

    def add_entity(self, kind: str, label: str, *, content: str | None = None,
                   generated_by: str | None = None, derived_from: Iterable[str] = (),
                   attributed_to: str | None = None, props: dict | None = None) -> str:
        if kind not in ENTITY_KINDS or kind == "Source":
            raise ValueError(f"use merge_source for sources; unknown kind {kind!r}")
        eid = new_id()
        n = {"id": eid, "kind": kind, "label": label, "content": content, "created_at": now(),
             "invalidated": False, "tainted": False, **(props or {})}
        if kind == "Fact":
            n["text"] = content
        self.nodes[eid] = n
        self.labels[eid] = ["Entity", kind]
        if generated_by in self.nodes:
            self._rel(eid, "WAS_GENERATED_BY", generated_by)
        if attributed_to in self.nodes:
            self._rel(eid, "WAS_ATTRIBUTED_TO", attributed_to)
        self.add_derivations(eid, derived_from)
        return eid

    def merge_source(self, uri: str, source_type: str) -> str:
        if uri in self._uri:
            return self._uri[uri]
        sid = new_id()
        self.nodes[sid] = {"id": sid, "kind": "Source", "label": uri, "uri": uri,
                           "source_type": source_type, "created_at": now(),
                           "invalidated": False, "tainted": False}
        self.labels[sid] = ["Entity", "Source"]
        self._uri[uri] = sid
        return sid

    def used(self, activity_id: str, entity_ids: Iterable[str]) -> None:
        for eid in dict.fromkeys(entity_ids):
            if eid in self.nodes:
                self._rel(activity_id, "USED", eid)

    def add_derivations(self, entity_id: str, from_ids: Iterable[str]) -> None:
        e = self.nodes[entity_id]
        for sid in dict.fromkeys(from_ids):
            if sid == entity_id or sid not in self.nodes:
                continue
            self._rel(entity_id, "WAS_DERIVED_FROM", sid)
            s = self.nodes[sid]
            if s.get("invalidated") or s.get("tainted"):
                cause = [s["id"]] if s.get("invalidated") else list(s.get("tainted_by") or [])
                e["tainted"] = True
                tb = list(e.get("tainted_by") or [])
                e["tainted_by"] = tb + [c for c in cause if c not in tb]

    def invalidation_reason(self, entity_id: str) -> str | None:
        e = self.nodes.get(entity_id)
        if not e or not e.get("invalidated"):
            return None
        rs = [self.nodes[r] for r in self._out[(entity_id, "WAS_INVALIDATED_BY")]]
        rs.sort(key=lambda r: r["startedAt"], reverse=True)
        return rs[0]["label"] if rs else "no reason given"

    def existing_entities(self, ids: Iterable[str]) -> list[str]:
        return [i for i in ids if i in self.nodes and "Entity" in self.labels[i]]

    # -- memory -------------------------------------------------------------------

    def recall_facts(self, text: str, limit: int = 5, include_tainted: bool = False) -> list[dict]:
        q = lucene_query(text)
        if not q:
            return []
        terms = set(q.split(" OR "))
        hits = []
        for n in self.nodes.values():
            if n.get("kind") != "Fact":
                continue
            if not include_tainted and (n["invalidated"] or n["tainted"]):
                continue
            words = {w.lower() for w in re.findall(r"[A-Za-z0-9]+", n["text"] or "")}
            score = len(terms & words)
            if score:
                hits.append({"id": n["id"], "text": n["text"], "score": float(score)})
        hits.sort(key=lambda h: -h["score"])
        return hits[:limit]

    # -- reading -------------------------------------------------------------------

    def resolve(self, ref: str) -> dict | None:
        ents = [n for i, n in self.nodes.items() if "Entity" in self.labels[i]]
        if ref == "last":
            ans = sorted((n for n in ents if n["kind"] == "Answer"), key=lambda n: n["created_at"])
            return dict(ans[-1]) if ans else None
        for n in ents:
            if n["id"] == ref or n.get("uri") == ref:
                return dict(n)
        hits = [n for n in ents if n["kind"] == "Source" and n["uri"].endswith("/" + ref)]
        if len(hits) > 1:
            raise LookupError(f"{ref!r} matches more than one source; use the full URI")
        return dict(hits[0]) if hits else None

    def ancestors(self, ids: Iterable[str]) -> list[str]:
        seen: list[str] = []
        stack = [i for i in ids if i in self.nodes]
        visited = set()
        while stack:
            cur = stack.pop()
            if cur in visited:
                continue
            visited.add(cur)
            seen.append(cur)
            stack.extend(self._out[(cur, "WAS_DERIVED_FROM")])
        return seen

    def closure(self, ids: Iterable[str]) -> list[dict]:
        """Every entity reachable from ids over wasDerivedFrom, ids included."""
        return [dict(self.nodes[i]) for i in self.ancestors(ids)]

    def lineage(self, entity_id: str, max_depth: int = 25) -> dict[str, dict]:
        out = {}
        for eid in self.ancestors([entity_id]):
            e = self.nodes[eid]
            act = next(iter(self._out[(eid, "WAS_GENERATED_BY")]), None)
            run = next(iter(self._out[(act, "PART_OF")]), None) if act else None
            out[eid] = {
                "entity": dict(e),
                "parents": list(self._out[(eid, "WAS_DERIVED_FROM")]),
                "activity": ({k: self.nodes[act].get(k) for k in ("kind", "label", "id")}
                             if act else None),
                "agents": list(self._out[(act, "WAS_ASSOCIATED_WITH")]) if act else [],
                "invalidated_reason": self.invalidation_reason(eid),
                "run_id": run,
            }
        return out

    def retract(self, entity_id: str, reason: str) -> list[dict]:
        rid = new_id()
        ts = now()
        self.nodes[rid] = {"id": rid, "kind": "Retraction", "label": reason,
                           "startedAt": ts, "endedAt": ts}
        self.labels[rid] = ["Activity", "Retraction"]
        self._rel(entity_id, "WAS_INVALIDATED_BY", rid)
        self.nodes[entity_id]["invalidated"] = True
        # descendants over wasDerivedFrom
        seen, stack = set(), list(self._in[(entity_id, "WAS_DERIVED_FROM")])
        while stack:
            cur = stack.pop()
            if cur in seen:
                continue
            seen.add(cur)
            stack.extend(self._in[(cur, "WAS_DERIVED_FROM")])
        affected = []
        for d in seen:
            n = self.nodes[d]
            n["tainted"] = True
            tb = list(n.get("tainted_by") or [])
            if entity_id not in tb:
                n["tainted_by"] = tb + [entity_id]
            affected.append({"id": d, "kind": n["kind"], "label": n["label"]})
        affected.sort(key=lambda a: self.nodes[a["id"]]["created_at"])
        return affected

    def facts(self) -> list[dict]:
        out = []
        for n in self.nodes.values():
            if n.get("kind") != "Fact":
                continue
            srcs = [self.nodes[i]["uri"] for i in self.ancestors([n["id"]])
                    if self.nodes[i].get("kind") == "Source"]
            out.append({"id": n["id"], "text": n["text"], "tainted": n["tainted"],
                        "invalidated": n["invalidated"], "sources": srcs, "created": n["created_at"]})
        return sorted(out, key=lambda f: f["created"])

    def dump(self) -> tuple[list[dict], list[dict]]:
        nodes = [{"props": dict(p), "labels": list(self.labels[k])} for k, p in self.nodes.items()]
        rels = [{"src": s, "rel": r, "dst": d} for s, r, d in self.rels]
        return nodes, rels

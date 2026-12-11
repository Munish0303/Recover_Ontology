"""Neo4j storage for a W3C PROV provenance graph plus the agent's fact memory.

Graph model (PROV-DM mapped onto a property graph):

  Nodes
    (:Entity:<Kind>)     Kind in Question, Source, ToolResult, LLMResponse, Answer, Fact, Draft
    (:Activity:<Kind>)   Kind in AgentRun, LLMCall, ToolCall, MemoryRecall, Retraction, MonitorCheck
    (:Agent)             kind = SoftwareAgent | Person

  Relationships (named after the PROV-O properties)
    (Activity)-[:USED]->(Entity)
    (Entity)-[:WAS_GENERATED_BY]->(Activity)
    (Entity)-[:WAS_DERIVED_FROM]->(Entity)
    (Entity)-[:WAS_ATTRIBUTED_TO]->(Agent)
    (Entity)-[:WAS_INVALIDATED_BY]->(Activity)
    (Activity)-[:WAS_ASSOCIATED_WITH]->(Agent)
    (Activity)-[:WAS_INFORMED_BY]->(Activity)
    (Activity)-[:PART_OF]->(Activity)          step -> its AgentRun (dcterms:isPartOf)
"""

from __future__ import annotations

import re
import uuid
from datetime import datetime, timezone
from typing import Any, Iterable

from neo4j import GraphDatabase

# Draft: an output the runtime monitor stopped before it was emitted.
ENTITY_KINDS = {"Question", "Source", "ToolResult", "LLMResponse", "Answer", "Fact", "Draft"}
ACTIVITY_KINDS = {"AgentRun", "LLMCall", "ToolCall", "MemoryRecall", "Retraction", "MonitorCheck"}

SCHEMA = [
    "CREATE CONSTRAINT entity_id IF NOT EXISTS FOR (n:Entity) REQUIRE n.id IS UNIQUE",
    "CREATE CONSTRAINT activity_id IF NOT EXISTS FOR (n:Activity) REQUIRE n.id IS UNIQUE",
    "CREATE CONSTRAINT agent_name IF NOT EXISTS FOR (n:Agent) REQUIRE n.name IS UNIQUE",
    "CREATE CONSTRAINT source_uri IF NOT EXISTS FOR (n:Source) REQUIRE n.uri IS UNIQUE",
    "CREATE FULLTEXT INDEX fact_text IF NOT EXISTS FOR (n:Fact) ON EACH [n.text]",
]

# Words too common to help when searching memory.
_STOPWORDS = {
    "the", "and", "for", "are", "was", "what", "which", "who", "how", "why", "does", "did",
    "is", "this", "that", "with", "from", "have", "has", "should", "would", "could", "can",
    "about", "into", "when", "where", "there", "their", "your", "you", "our", "any", "all",
}


def new_id() -> str:
    return uuid.uuid4().hex[:10]


def now() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="milliseconds")


def lucene_query(text: str) -> str:
    """Turn free text into a safe Lucene OR-query (no special syntax survives)."""
    words = [w.lower() for w in re.findall(r"[A-Za-z0-9]+", text)]
    terms = sorted({w for w in words if len(w) > 2 and w not in _STOPWORDS})
    return " OR ".join(terms)


class ProvStore:
    def __init__(self, uri: str, user: str, password: str, database: str | None = None):
        self._driver = GraphDatabase.driver(uri, auth=(user, password))
        self._db = database

    # -- plumbing -----------------------------------------------------------

    def close(self) -> None:
        self._driver.close()

    def __enter__(self) -> "ProvStore":
        return self

    def __exit__(self, *exc) -> None:
        self.close()

    def _run(self, query: str, **params: Any) -> list[dict]:
        records, _, _ = self._driver.execute_query(query, params, database_=self._db)
        return [r.data() for r in records]

    def verify(self) -> None:
        self._driver.verify_connectivity()

    def init_schema(self) -> None:
        for stmt in SCHEMA:
            self._run(stmt)

    def reset(self) -> None:
        """Delete every AgentTrace node. Irreversible."""
        self._run("MATCH (n) WHERE n:Entity OR n:Activity OR n:Agent DETACH DELETE n")

    # -- writing provenance --------------------------------------------------

    def ensure_agent(self, name: str, kind: str = "SoftwareAgent") -> str:
        self._run(
            "MERGE (a:Agent {name: $name}) ON CREATE SET a.kind = $kind, a.created_at = $ts",
            name=name, kind=kind, ts=now(),
        )
        return name

    def start_activity(
        self,
        kind: str,
        label: str,
        *,
        part_of: str | None = None,
        agent: str | None = None,
        informed_by: str | None = None,
        props: dict | None = None,
    ) -> str:
        if kind not in ACTIVITY_KINDS:
            raise ValueError(f"unknown activity kind {kind!r}")
        aid = new_id()
        self._run(
            f"""
            CREATE (a:Activity:{kind} {{id: $id, kind: $kind, label: $label, startedAt: $ts}})
            SET a += $props
            WITH a
            OPTIONAL MATCH (run:Activity {{id: $part_of}})
            OPTIONAL MATCH (ag:Agent {{name: $agent}})
            OPTIONAL MATCH (prev:Activity {{id: $informed_by}})
            FOREACH (_ IN CASE WHEN run IS NULL THEN [] ELSE [1] END | CREATE (a)-[:PART_OF]->(run))
            FOREACH (_ IN CASE WHEN ag IS NULL THEN [] ELSE [1] END | CREATE (a)-[:WAS_ASSOCIATED_WITH]->(ag))
            FOREACH (_ IN CASE WHEN prev IS NULL THEN [] ELSE [1] END | CREATE (a)-[:WAS_INFORMED_BY]->(prev))
            """,
            id=aid, kind=kind, label=label, ts=now(), props=props or {},
            part_of=part_of, agent=agent, informed_by=informed_by,
        )
        return aid

    def end_activity(self, activity_id: str, props: dict | None = None) -> None:
        self._run(
            "MATCH (a:Activity {id: $id}) SET a.endedAt = $ts, a += $props",
            id=activity_id, ts=now(), props=props or {},
        )

    def add_entity(
        self,
        kind: str,
        label: str,
        *,
        content: str | None = None,
        generated_by: str | None = None,
        derived_from: Iterable[str] = (),
        attributed_to: str | None = None,
        props: dict | None = None,
    ) -> str:
        if kind not in ENTITY_KINDS or kind == "Source":
            raise ValueError(f"use merge_source for sources; unknown kind {kind!r}")
        eid = new_id()
        extra = dict(props or {})
        if kind == "Fact":
            extra["text"] = content
        self._run(
            f"""
            CREATE (e:Entity:{kind} {{id: $id, kind: $kind, label: $label, content: $content,
                                     created_at: $ts, invalidated: false, tainted: false}})
            SET e += $props
            WITH e
            OPTIONAL MATCH (act:Activity {{id: $generated_by}})
            OPTIONAL MATCH (ag:Agent {{name: $attributed_to}})
            FOREACH (_ IN CASE WHEN act IS NULL THEN [] ELSE [1] END | CREATE (e)-[:WAS_GENERATED_BY]->(act))
            FOREACH (_ IN CASE WHEN ag IS NULL THEN [] ELSE [1] END | CREATE (e)-[:WAS_ATTRIBUTED_TO]->(ag))
            """,
            id=eid, kind=kind, label=label, content=content, ts=now(), props=extra,
            generated_by=generated_by, attributed_to=attributed_to,
        )
        self.add_derivations(eid, derived_from)
        return eid

    def merge_source(self, uri: str, source_type: str) -> str:
        """An external resource (file or URL). One node per URI, shared across runs."""
        rows = self._run(
            """
            MERGE (s:Entity:Source {uri: $uri})
            ON CREATE SET s.id = $id, s.kind = 'Source', s.label = $uri, s.source_type = $stype,
                          s.created_at = $ts, s.invalidated = false, s.tainted = false
            RETURN s.id AS id
            """,
            uri=uri, id=new_id(), stype=source_type, ts=now(),
        )
        return rows[0]["id"]

    def used(self, activity_id: str, entity_ids: Iterable[str]) -> None:
        ids = list(dict.fromkeys(entity_ids))
        if ids:
            self._run(
                """
                MATCH (a:Activity {id: $aid})
                UNWIND $ids AS eid
                MATCH (e:Entity {id: eid})
                MERGE (a)-[:USED]->(e)
                """,
                aid=activity_id, ids=ids,
            )

    def add_derivations(self, entity_id: str, from_ids: Iterable[str]) -> None:
        """Record derivations. Anything derived from invalid or tainted data is tainted at once."""
        ids = [i for i in dict.fromkeys(from_ids) if i != entity_id]
        if ids:
            self._run(
                """
                MATCH (e:Entity {id: $eid})
                UNWIND $ids AS sid
                MATCH (s:Entity {id: sid})
                MERGE (e)-[:WAS_DERIVED_FROM]->(s)
                WITH e, s WHERE s.invalidated OR s.tainted
                WITH e, CASE WHEN s.invalidated THEN [s.id] ELSE coalesce(s.tainted_by, []) END AS cause
                SET e.tainted = true,
                    e.tainted_by = coalesce(e.tainted_by, [])
                                   + [c IN cause WHERE NOT c IN coalesce(e.tainted_by, [])]
                """,
                eid=entity_id, ids=ids,
            )

    def invalidation_reason(self, entity_id: str) -> str | None:
        rows = self._run(
            """
            MATCH (e:Entity {id: $id}) WHERE e.invalidated
            OPTIONAL MATCH (e)-[:WAS_INVALIDATED_BY]->(r:Retraction)
            RETURN coalesce(r.label, 'no reason given') AS reason
            ORDER BY r.startedAt DESC LIMIT 1
            """,
            id=entity_id,
        )
        return rows[0]["reason"] if rows else None

    def existing_entities(self, ids: Iterable[str]) -> list[str]:
        rows = self._run(
            "UNWIND $ids AS i MATCH (e:Entity {id: i}) RETURN e.id AS id", ids=list(ids)
        )
        return [r["id"] for r in rows]

    # -- memory --------------------------------------------------------------

    def recall_facts(self, text: str, limit: int = 5, include_tainted: bool = False) -> list[dict]:
        """Full-text search over remembered facts, skipping invalidated or tainted ones
        (include_tainted=True switches that filter off; only the evaluation baseline uses it)."""
        q = lucene_query(text)
        if not q:
            return []
        return self._run(
            """
            CALL db.index.fulltext.queryNodes('fact_text', $q) YIELD node, score
            WHERE $all OR (NOT node.invalidated AND NOT node.tainted)
            RETURN node.id AS id, node.text AS text, score
            ORDER BY score DESC LIMIT $limit
            """,
            q=q, limit=limit, all=include_tainted,
        )

    # -- reading -------------------------------------------------------------

    def resolve(self, ref: str) -> dict | None:
        """Find an entity by id or source URI. 'last' means the newest answer."""
        if ref == "last":
            rows = self._run(
                "MATCH (e:Answer) RETURN e{.*} AS e ORDER BY e.created_at DESC LIMIT 1"
            )
        else:
            rows = self._run(
                "MATCH (e:Entity) WHERE e.id = $ref OR e.uri = $ref RETURN e{.*} AS e LIMIT 1",
                ref=ref,
            )
            if not rows:  # allow a bare file name such as 'm7_vibration_report.txt'
                rows = self._run(
                    """
                    MATCH (e:Source) WHERE e.uri ENDS WITH '/' + $ref
                    RETURN e{.*} AS e ORDER BY e.created_at DESC LIMIT 2
                    """,
                    ref=ref,
                )
                if len(rows) > 1:
                    raise LookupError(f"{ref!r} matches more than one source; use the full URI")
        return rows[0]["e"] if rows else None

    def lineage(self, entity_id: str, max_depth: int = 25) -> dict[str, dict]:
        """Everything an entity was derived from, with the activity and agent behind each node."""
        depth = int(max_depth)
        rows = self._run(
            f"""
            MATCH (root:Entity {{id: $id}})
            MATCH (root)-[:WAS_DERIVED_FROM*0..{depth}]->(e:Entity)
            WITH DISTINCT e
            OPTIONAL MATCH (e)-[:WAS_DERIVED_FROM]->(p:Entity)
            WITH e, collect(DISTINCT p.id) AS parents
            OPTIONAL MATCH (e)-[:WAS_GENERATED_BY]->(act:Activity)
            OPTIONAL MATCH (act)-[:WAS_ASSOCIATED_WITH]->(ag:Agent)
            OPTIONAL MATCH (e)-[:WAS_INVALIDATED_BY]->(r:Retraction)
            OPTIONAL MATCH (act)-[:PART_OF]->(run:AgentRun)
            RETURN e{{.*}} AS entity, parents,
                   act{{.kind, .label, .id}} AS activity,
                   collect(DISTINCT ag.name) AS agents,
                   r.label AS invalidated_reason,
                   run.id AS run_id
            """,
            id=entity_id,
        )
        return {r["entity"]["id"]: r for r in rows}

    def closure(self, ids: Iterable[str]) -> list[dict]:
        """Every entity reachable from ids over wasDerivedFrom, ids included."""
        return [r["e"] for r in self._run(
            """
            UNWIND $ids AS i
            MATCH (:Entity {id: i})-[:WAS_DERIVED_FROM*0..50]->(e:Entity)
            RETURN DISTINCT e{.*} AS e
            """,
            ids=list(ids),
        )]

    def retract(self, entity_id: str, reason: str) -> list[dict]:
        """Invalidate an entity and taint everything derived from it, transitively."""
        rid = new_id()
        return self._run(
            """
            MATCH (src:Entity {id: $id})
            CREATE (r:Activity:Retraction {id: $rid, kind: 'Retraction', label: $reason,
                                           startedAt: $ts, endedAt: $ts})
            MERGE (src)-[:WAS_INVALIDATED_BY]->(r)
            SET src.invalidated = true
            WITH src
            MATCH (d:Entity)-[:WAS_DERIVED_FROM*1..50]->(src)
            WITH DISTINCT d, src
            SET d.tainted = true,
                d.tainted_by = CASE WHEN src.id IN coalesce(d.tainted_by, [])
                                    THEN d.tainted_by ELSE coalesce(d.tainted_by, []) + src.id END
            RETURN d.id AS id, d.kind AS kind, d.label AS label
            ORDER BY d.created_at
            """,
            id=entity_id, rid=rid, reason=reason, ts=now(),
        )

    def runs(self, limit: int = 20) -> list[dict]:
        return self._run(
            """
            MATCH (run:AgentRun)
            OPTIONAL MATCH (run)-[:USED]->(q:Question)
            OPTIONAL MATCH (a:Answer)-[:WAS_GENERATED_BY]->(:LLMCall)-[:PART_OF]->(run)
            RETURN run.id AS run_id, run.startedAt AS started, q.content AS question,
                   a.id AS answer_id, a.tainted AS tainted
            ORDER BY run.startedAt DESC LIMIT $limit
            """,
            limit=limit,
        )

    def facts(self) -> list[dict]:
        return self._run(
            """
            MATCH (f:Fact)
            OPTIONAL MATCH (f)-[:WAS_DERIVED_FROM*1..10]->(s:Source)
            RETURN f.id AS id, f.text AS text, f.tainted AS tainted, f.invalidated AS invalidated,
                   collect(DISTINCT s.uri) AS sources, f.created_at AS created
            ORDER BY created
            """
        )

    def dump(self) -> tuple[list[dict], list[dict]]:
        nodes = self._run(
            """
            MATCH (n) WHERE n:Entity OR n:Activity OR n:Agent
            RETURN n{.*} AS props, labels(n) AS labels
            """
        )
        rels = self._run(
            """
            MATCH (a)-[r]->(b)
            WHERE (a:Entity OR a:Activity) AND (b:Entity OR b:Activity OR b:Agent)
            RETURN coalesce(a.id, a.name) AS src, type(r) AS rel, coalesce(b.id, b.name) AS dst
            """
        )
        return nodes, rels

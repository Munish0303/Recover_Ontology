"""Export the Neo4j graph as standard W3C PROV-O (Turtle), so any RDF tool can read it."""

from __future__ import annotations

from rdflib import RDF, RDFS, XSD, Graph, Literal, Namespace, URIRef
from rdflib.namespace import DCTERMS, PROV

from .store import ProvStore

ID = Namespace("urn:agenttrace:id:")
AGENT = Namespace("urn:agenttrace:agent:")
AT = Namespace("urn:agenttrace:vocab#")

REL = {
    "USED": PROV.used,
    "WAS_GENERATED_BY": PROV.wasGeneratedBy,
    "WAS_DERIVED_FROM": PROV.wasDerivedFrom,
    "WAS_ATTRIBUTED_TO": PROV.wasAttributedTo,
    "WAS_ASSOCIATED_WITH": PROV.wasAssociatedWith,
    "WAS_INFORMED_BY": PROV.wasInformedBy,
    "WAS_INVALIDATED_BY": PROV.wasInvalidatedBy,
    "PART_OF": DCTERMS.isPartOf,
}


def _iri(key: str, is_agent: bool) -> URIRef:
    return AGENT[key.replace(" ", "_")] if is_agent else ID[key]


def to_prov_graph(store: ProvStore) -> Graph:
    nodes, rels = store.dump()
    g = Graph()
    g.bind("prov", PROV)
    g.bind("dcterms", DCTERMS)
    g.bind("at", AT)
    g.bind("id", ID)
    g.bind("agent", AGENT)

    agent_names = set()
    for n in nodes:
        p, labels = n["props"], set(n["labels"])
        if "Agent" in labels:
            agent_names.add(p["name"])
            s = _iri(p["name"], True)
            g.add((s, RDF.type, PROV.Agent))
            g.add((s, RDF.type, PROV.Person if p.get("kind") == "Person" else PROV.SoftwareAgent))
            g.add((s, RDFS.label, Literal(p["name"])))
            continue

        s = _iri(p["id"], False)
        base = PROV.Entity if "Entity" in labels else PROV.Activity
        g.add((s, RDF.type, base))
        if p.get("kind"):
            g.add((s, RDF.type, AT[p["kind"]]))
        if p.get("label"):
            g.add((s, RDFS.label, Literal(p["label"])))
        if p.get("content"):
            g.add((s, PROV.value, Literal(p["content"])))
        if p.get("uri"):
            g.add((s, PROV.atLocation, Literal(p["uri"], datatype=XSD.anyURI)))
        if p.get("sha256"):
            g.add((s, AT.sha256, Literal(p["sha256"])))
        for key, pred in (("created_at", PROV.generatedAtTime), ("startedAt", PROV.startedAtTime),
                          ("endedAt", PROV.endedAtTime)):
            if p.get(key):
                g.add((s, pred, Literal(p[key], datatype=XSD.dateTime)))
        if base == PROV.Entity:
            g.add((s, AT.invalidated, Literal(bool(p.get("invalidated")))))
            g.add((s, AT.tainted, Literal(bool(p.get("tainted")))))

    for r in rels:
        pred = REL.get(r["rel"])
        if pred is None:
            continue
        g.add((_iri(r["src"], False), pred, _iri(r["dst"], r["dst"] in agent_names)))
    return g

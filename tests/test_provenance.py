"""End-to-end provenance tests against a real Neo4j, with a scripted fake LLM.

These CLEAR THE GRAPH, so they only run when AGENTTRACE_TEST_NEO4J=1 is set.
"""

import os
from pathlib import Path

import pytest

from agenttrace.agent import Agent
from agenttrace.config import Settings
from agenttrace.export import to_prov_graph
from agenttrace.llm import LLMReply, ToolCall
from agenttrace.store import ProvStore
from agenttrace.tools import Toolbox

pytestmark = pytest.mark.skipif(
    os.getenv("AGENTTRACE_TEST_NEO4J") != "1",
    reason="set AGENTTRACE_TEST_NEO4J=1 to run (wipes the Neo4j graph)",
)


class ScriptedLLM:
    """Replays fixed replies. A callable reply gets the messages so it can cite real ids."""

    name = "fake-llm"

    def __init__(self, script):
        self.script = list(script)

    def chat(self, messages, tools=None):
        step = self.script.pop(0)
        return step(messages) if callable(step) else step


def last_entity_id(messages) -> str:
    content = messages[-1]["content"]
    return content.split("]", 1)[0].removeprefix("[entity:")


@pytest.fixture
def store():
    s = Settings.load()
    st = ProvStore(s.neo4j_uri, s.neo4j_user, s.neo4j_password)
    st.init_schema()
    st.reset()
    yield st
    st.reset()
    st.close()


@pytest.fixture
def workspace(tmp_path: Path) -> Path:
    (tmp_path / "report.txt").write_text("Vibration of M7: 6.2 mm/s", encoding="utf-8")
    (tmp_path / "policy.txt").write_text("Above 4.5 mm/s: maintain within 7 days", encoding="utf-8")
    return tmp_path


def learn_run(store, workspace):
    llm = ScriptedLLM([
        LLMReply("", [ToolCall("read_file", {"path": "report.txt"})]),
        lambda m: LLMReply("", [ToolCall("remember_fact", {
            "fact": "M7 vibration is 6.2 mm/s", "based_on": [last_entity_id(m)]})]),
        LLMReply("Noted: M7 vibrates at 6.2 mm/s."),
    ])
    return Agent(llm, store, Toolbox(workspace)).ask("What is the vibration of machine M7?")


def test_answer_lineage_reaches_the_file(store, workspace):
    result = learn_run(store, workspace)
    lineage = store.lineage(result.answer_id)
    uris = {r["entity"].get("uri") for r in lineage.values() if r["entity"]["kind"] == "Source"}
    assert any(u.endswith("/report.txt") for u in uris)
    kinds = {r["entity"]["kind"] for r in lineage.values()}
    assert {"Answer", "LLMResponse", "ToolResult", "Source", "Question"} <= kinds


def test_fact_is_recalled_in_a_later_run_and_retraction_propagates(store, workspace):
    learn_run(store, workspace)

    llm = ScriptedLLM([
        LLMReply("", [ToolCall("read_file", {"path": "policy.txt"})]),
        LLMReply("Yes, schedule M7 maintenance within 7 days."),
    ])
    second = Agent(llm, store, Toolbox(workspace)).ask("Does machine M7 vibration need maintenance?")
    assert [f["text"] for f in second.recalled] == ["M7 vibration is 6.2 mm/s"]

    # The second answer's lineage crosses runs: answer -> recalled fact -> report.txt
    lineage = store.lineage(second.answer_id)
    srcs = {r["entity"].get("uri", "").rsplit("/", 1)[-1]
            for r in lineage.values() if r["entity"]["kind"] == "Source"}
    assert srcs == {"report.txt", "policy.txt"}

    report = store.resolve("report.txt")
    affected = store.retract(report["id"], "sensor was miscalibrated")
    kinds = [a["kind"] for a in affected]
    assert kinds.count("Answer") == 2 and "Fact" in kinds

    # Retracting the report must not taint what came only from the policy file.
    policy_result = next(r for r in lineage.values()
                         if r["entity"]["kind"] == "ToolResult"
                         and "4.5" in (r["entity"].get("content") or ""))
    assert policy_result["entity"]["id"] not in {a["id"] for a in affected}

    # Tainted facts are no longer recalled.
    assert store.recall_facts("M7 vibration maintenance") == []


def test_reading_a_retracted_source_warns_the_model_and_taints_new_output(store, workspace):
    learn_run(store, workspace)
    store.retract(store.resolve("report.txt")["id"], "sensor was miscalibrated")

    seen = {}

    def answer(messages):
        seen["tool_msg"] = messages[-1]["content"]
        return LLMReply("The report was retracted.")

    llm = ScriptedLLM([LLMReply("", [ToolCall("read_file", {"path": "report.txt"})]), answer])
    result = Agent(llm, store, Toolbox(workspace), shield="off").ask("What is the vibration of M7?")

    assert "retracted (sensor was miscalibrated)" in seen["tool_msg"]
    assert store.resolve(result.answer_id)["tainted"] is True


def test_uncited_fact_falls_back_to_the_decision(store, workspace):
    llm = ScriptedLLM([
        LLMReply("", [ToolCall("read_file", {"path": "report.txt"})]),
        LLMReply("", [ToolCall("remember_fact", {"fact": "M7 is noisy", "based_on": ["bogus"]})]),
        LLMReply("ok"),
    ])
    Agent(llm, store, Toolbox(workspace)).ask("M7?")
    fact = store.facts()[0]
    assert fact["text"] == "M7 is noisy"
    assert any(u.endswith("/report.txt") for u in fact["sources"])  # still traceable


def test_export_is_valid_prov_o(store, workspace):
    learn_run(store, workspace)
    g = to_prov_graph(store)
    prov = "http://www.w3.org/ns/prov#"
    preds = {str(p) for p in g.predicates()}
    assert {prov + "used", prov + "wasGeneratedBy", prov + "wasDerivedFrom",
            prov + "wasAssociatedWith"} <= preds
    # Round-trips through Turtle.
    from rdflib import Graph
    assert len(Graph().parse(data=g.serialize(format="turtle"), format="turtle")) == len(g)


def test_shield_blocks_reuse_of_retracted_evidence_in_neo4j(store, workspace):
    learn_run(store, workspace)
    store.retract(store.resolve("report.txt")["id"], "sensor was miscalibrated")

    def tool_id(messages, needle):
        for m in messages:
            if m["role"] == "tool" and needle in m["content"]:
                return m["content"].split("]", 1)[0].removeprefix("[entity:")

    llm = ScriptedLLM([
        LLMReply("", [ToolCall("read_file", {"path": "report.txt"})]),
        LLMReply("", [ToolCall("read_file", {"path": "policy.txt"})]),
        lambda m: LLMReply(f"Yes, 6.2 mm/s [entity:{tool_id(m, 'Vibration')}]"),
        lambda m: LLMReply(f"Cannot decide: the report is retracted [entity:{tool_id(m, 'Above')}]"),
    ])
    result = Agent(llm, store, Toolbox(workspace), shield="block").ask("Maintain M7 for vibration?")
    assert result.monitor == "revised" and len(result.blocked) == 1
    assert store.resolve(result.answer_id)["monitor"] == "revised"
    assert store.resolve(result.blocked[0]["draft_id"])["blocked"] is True

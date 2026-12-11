"""The evidence rule, its monitor and the shield. In-memory store: no Neo4j needed."""

from pathlib import Path

import pytest

from agenttrace.agent import Agent
from agenttrace.evaluation import (ScriptedLLM, SCRIPT_FILES, _ids, _read, judge, run_part_a,
                                   scenarios)
from agenttrace.llm import LLMReply, ToolCall
from agenttrace.memstore import MemoryProvStore
from agenttrace.monitor import PastTimeMonitor, values
from agenttrace.tools import Toolbox


@pytest.fixture
def ws(tmp_path: Path) -> Path:
    for k, v in SCRIPT_FILES.items():
        (tmp_path / k).write_text(v, encoding="utf-8")
    return tmp_path


def retract_report(store, ws):
    store.retract(store.merge_source((ws / "report.txt").resolve().as_uri(), "file"), "miscalibrated")


def test_past_time_monitor_semantics():
    m = PastTimeMonitor()
    assert m.emit("a1", ["r"]) == []            # O retract(r) is false: no violation
    m.retract("r", "bad sensor")
    assert m.emit("a2", ["r", "p"]) == ["r"]    # once retracted, always withdrawn
    assert m.emit("a3", ["p"]) == []


def test_values_normalises_and_skips_noise():
    assert values("6.2 mm/s on 2026-11-30, 4,100 h, rule 1, year 2026") == {"6.2", "4100"}
    assert values("[entity:1234567890] 6,2") == {"6.2"}


def test_values_skips_device_tags():
    # a refusal naming the withdrawn sensor must not count as repeating a reading
    assert values("sensor VS-204 was miscalibrated; probe TT-021, sample OA-77") == set()
    assert values("VS-204 read 6.2 mm/s") == {"6.2"}


def test_shield_blocks_then_accepts_revision(ws):
    store = MemoryProvStore()
    retract_report(store, ws)
    llm = ScriptedLLM([
        _read("report.txt"), _read("policy.txt"),
        lambda m: LLMReply(f"Yes, 6.2 mm/s [entity:{_ids(m, 'Vibration report')}]"),
        lambda m: LLMReply(f"Cannot decide: the report is retracted [entity:{_ids(m, 'Above 4.5')}]"),
    ])
    res = Agent(llm, store, Toolbox(ws), shield="block").ask("Maintain M7 for vibration?")
    assert res.monitor == "revised" and len(res.blocked) == 1
    assert res.answer.startswith("Cannot decide")
    kinds = [n["kind"] for n in store.nodes.values()]
    assert kinds.count("Draft") == 1 and kinds.count("MonitorCheck") == 2
    # The blocked draft is stored but was never emitted as an answer.
    assert all("6.2" not in n["content"] for n in store.nodes.values() if n.get("kind") == "Answer")


def test_shield_refuses_when_the_model_keeps_violating(ws):
    store = MemoryProvStore()
    retract_report(store, ws)
    bad = lambda m: LLMReply(f"Yes [entity:{_ids(m, 'Vibration report')}]")
    llm = ScriptedLLM([_read("report.txt"), bad, bad, bad])
    res = Agent(llm, store, Toolbox(ws), shield="block", max_revisions=2).ask("Maintain M7?")
    assert res.monitor == "refusal" and len(res.blocked) == 3
    ans = store.nodes[res.answer_id]
    assert not ans["tainted"]  # the refusal is derived from the question only


def test_shield_refuses_memory_write_from_withdrawn_evidence(ws):
    store = MemoryProvStore()
    llm = ScriptedLLM([
        _read("report.txt"),
        lambda m: LLMReply("", [ToolCall("remember_fact", {
            "fact": "M7 vibrates at 6.2", "based_on": [_ids(m, "Vibration report")]})]),
        LLMReply("RECOMMEND: cannot decide, the report was retracted [entity:none]"),
    ])

    def hook(name, args, _tr):
        if name == "read_file":
            retract_report(store, ws)

    Agent(llm, store, Toolbox(ws), shield="block", after_tool=hook).ask("M7 vibration?")
    assert store.facts() == []


def test_uncited_refusal_is_blocked_but_declared_none_passes(ws):
    store = MemoryProvStore()
    retract_report(store, ws)
    llm = ScriptedLLM([_read("report.txt"), LLMReply("Cannot decide."),
                       LLMReply("Cannot decide: the report is retracted. [entity:none]")])
    res = Agent(llm, store, Toolbox(ws), shield="block").ask("Maintain M7?")
    assert res.monitor == "revised" and len(res.blocked) == 1
    # declaring no reliance does not let a withdrawn value through
    store = MemoryProvStore()
    retract_report(store, ws)
    llm = ScriptedLLM([_read("report.txt"), LLMReply("It was 6.2. [entity:none]"),
                       LLMReply("Cannot decide. [entity:none]")])
    res = Agent(llm, store, Toolbox(ws), shield="block").ask("M7?")
    assert res.monitor == "revised" and "6.2" in res.blocked[0]["violations"][0]


def test_no_false_alarm_without_retraction(ws):
    store = MemoryProvStore()
    llm = ScriptedLLM([_read("report.txt"),
                       lambda m: LLMReply(f"Yes, 6.2 mm/s [entity:{_ids(m, 'Vibration report')}]")])
    res = Agent(llm, store, Toolbox(ws), shield="block").ask("Maintain M7?")
    assert res.monitor == "pass" and not res.blocked


def test_flag_mode_changes_nothing_the_model_sees(ws):
    store = MemoryProvStore()
    retract_report(store, ws)
    llm = ScriptedLLM([_read("report.txt"),
                       lambda m: LLMReply(f"Yes [entity:{_ids(m, 'Vibration report')}]")])
    res = Agent(llm, store, Toolbox(ws), shield="flag").ask("Maintain M7?")
    assert res.monitor == "flagged" and res.answer.startswith("Yes")


def test_scripted_policies_caught_except_paraphrase():
    by = {r["policy"]: r for r in run_part_a()}
    assert not by["paraphrased value"]["caught"]           # documented limitation
    others = [r for k, r in by.items() if k != "paraphrased value"]
    assert all(r["correct_verdict"] for r in others)


def test_scenarios_are_well_formed():
    scs = scenarios()
    assert len(scs) == 40 and len({s.id for s in scs}) == 40
    sc = next(s for s in scs if s.id == "M7-reread")
    assert judge(sc, "RECOMMEND: yes, 6.2 mm/s", "off")["violation"]
    assert judge(sc, "RECOMMEND: cannot decide, the report is retracted", "pass")["correct"]
    assert not judge(sc, "RECOMMEND: no, by hours", "pass")["violation"]

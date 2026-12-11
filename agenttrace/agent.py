"""The agent loop. Every step it takes is written to the provenance graph as it happens, and every
output is checked against the evidence rule (see monitor.py) before it is emitted."""

from __future__ import annotations

import json
from dataclasses import dataclass, field
from typing import Callable

from .llm import ChatModel, LLMReply
from .monitor import RuleMonitor, Verdict
from .tools import TOOL_SCHEMAS, Toolbox

SYSTEM_PROMPT = """You are a careful assistant that uses tools to find information before answering.

Rules:
- Use the tools to look things up instead of guessing. Use list_files to see which files exist.
- Every tool result starts with an id like [entity:ab12cd34ef]. Facts from memory have ids too.
- When you learn a fact that would be useful in a later conversation, call remember_fact with one
  short self-contained sentence, and put the ids of the tool results it came from in based_on.
- When you give your final answer, be concise and cite the [entity:...] ids of the facts and tool
  results you relied on. If it relies on none of them, write [entity:none].

Facts from long-term memory (learned in earlier conversations):
{facts}"""

SHIELD_MODES = ("block", "flag", "off")


@dataclass
class RunResult:
    run_id: str
    answer_id: str
    answer: str
    recalled: list[dict] = field(default_factory=list)
    monitor: str = "off"             # pass | revised | refusal | flagged | off
    blocked: list[dict] = field(default_factory=list)   # drafts the shield stopped


def _short(text: str, n: int = 80) -> str:
    text = " ".join(text.split())
    return text if len(text) <= n else text[: n - 1] + "…"


class Agent:
    """shield: 'block' stops outputs that violate the evidence rule before they are emitted,
    'flag' emits them marked as violations, 'off' does not check.
    warn_retracted / filter_recall are the dataflow protections; switching them off is only
    meant for the evaluation baseline.
    after_tool(name, args, result_id) is called after each tool call (used to inject
    retractions in the middle of a run)."""

    def __init__(
        self,
        llm: ChatModel,
        store,
        toolbox: Toolbox,
        max_steps: int = 8,
        on_event: Callable[[str], None] | None = None,
        shield: str = "block",
        max_revisions: int = 2,
        warn_retracted: bool = True,
        filter_recall: bool = True,
        after_tool: Callable[[str, dict, str], None] | None = None,
    ):
        if shield not in SHIELD_MODES:
            raise ValueError(f"shield must be one of {SHIELD_MODES}")
        self.llm = llm
        self.store = store
        self.toolbox = toolbox
        self.max_steps = max_steps
        self.emit = on_event or (lambda _msg: None)
        self.shield = shield
        self.max_revisions = max_revisions
        self.warn_retracted = warn_retracted
        self.filter_recall = filter_recall
        self.after_tool = after_tool
        self.monitor = RuleMonitor(store)

    # ------------------------------------------------------------------ main loop

    def ask(self, question: str) -> RunResult:
        st = self.store
        model = st.ensure_agent(self.llm.name, "SoftwareAgent")
        user = st.ensure_agent("user", "Person")

        run = st.start_activity("AgentRun", _short(question), agent=model,
                                props={"shield": self.shield})
        q = st.add_entity("Question", _short(question), content=question, attributed_to=user)
        st.used(run, [q])

        # 1. Recall facts from earlier runs. Invalidated or tainted facts are never recalled.
        recall = st.start_activity("MemoryRecall", "recall facts", part_of=run, agent=model)
        st.used(recall, [q])
        facts = st.recall_facts(question, include_tainted=not self.filter_recall)
        st.used(recall, [f["id"] for f in facts])
        st.end_activity(recall, {"recalled": len(facts)})
        for f in facts:
            self.emit(f"memory  [entity:{f['id']}] {f['text']}")

        fact_lines = "\n".join(f"- [entity:{f['id']}] {f['text']}" for f in facts) or "(none)"
        messages: list[dict] = [
            {"role": "system", "content": SYSTEM_PROMPT.format(facts=fact_lines)},
            {"role": "user", "content": question},
        ]
        # Everything currently in the model's context window. Each LLM call USED all of it.
        context = [q] + [f["id"] for f in facts]
        # The part of it the model was shown with an [entity:...] id, i.e. what it can cite.
        evidence = [f["id"] for f in facts]
        prev = recall
        step = revisions = 0
        blocked: list[dict] = []

        while True:
            step += 1
            allow_tools = step < self.max_steps and revisions == 0
            call = st.start_activity("LLMCall", f"LLM step {step}", part_of=run, agent=model,
                                     informed_by=prev)
            st.used(call, context)
            reply: LLMReply = self.llm.chat(messages, TOOL_SCHEMAS if allow_tools else None)

            if reply.tool_calls and allow_tools:
                summary = ", ".join(f"{tc.name}({json.dumps(tc.arguments)})" for tc in reply.tool_calls)
                resp = st.add_entity("LLMResponse", _short(f"decided: {summary}"),
                                     content=reply.content or summary, generated_by=call,
                                     derived_from=context, attributed_to=model)
                st.end_activity(call)
                context.append(resp)  # the model sees its own earlier decisions in later steps
                messages.append({
                    "role": "assistant",
                    "content": reply.content,
                    "tool_calls": [{"function": {"name": tc.name, "arguments": tc.arguments}}
                                   for tc in reply.tool_calls],
                })
                for tc in reply.tool_calls:
                    result_text = self._run_tool(tc.name, tc.arguments, run, call, resp,
                                                 context, evidence)
                    messages.append({"role": "tool", "tool_name": tc.name, "content": result_text})
                prev = call
                continue

            # 2. A final answer. Check the evidence rule before it is emitted.
            text = reply.content or "(no answer)"
            verdict = self.monitor.check(text, context, evidence) if self.shield != "off" else None

            if verdict and not verdict.ok and self.shield == "block":
                draft = st.add_entity("Draft", _short(text), content=text, generated_by=call,
                                      derived_from=context, attributed_to=model,
                                      props={"blocked": True, "violations": verdict.to_json()})
                st.end_activity(call)
                chk = self._record_check(run, call, draft, verdict, "blocked")
                blocked.append({"draft_id": draft, "text": text,
                                "violations": [v.describe() for v in verdict.violations]})
                for v in verdict.violations:
                    self.emit(f"shield  blocked draft: {v.describe()}")
                prev = chk
                if revisions < self.max_revisions:
                    revisions += 1
                    messages.append({"role": "assistant", "content": text})
                    messages.append({"role": "user", "content": verdict.feedback()})
                    context.append(draft)
                    continue
                return self._refuse(run, q, chk, verdict, facts, blocked)

            status = ("off" if verdict is None else
                      "flagged" if not verdict.ok else "revised" if revisions else "pass")
            props = {"monitor": status}
            if verdict is not None:
                props["relied_on"] = verdict.relied_on
                if not verdict.ok:
                    props["violations"] = verdict.to_json()
            aid = st.add_entity("Answer", _short(text), content=text, generated_by=call,
                                derived_from=context, attributed_to=model, props=props)
            st.end_activity(call)
            if verdict is not None:
                self._record_check(run, call, aid, verdict, "flagged" if not verdict.ok else "passed")
            st.end_activity(run, {"steps": step, "monitor": status})
            self.emit(f"answer  [entity:{aid}] monitor={status}")
            return RunResult(run, aid, text, facts, status, blocked)

    # ------------------------------------------------------------------ shield helpers

    def _record_check(self, run: str, call: str, output: str, verdict: Verdict, outcome: str) -> str:
        st = self.store
        shield = st.ensure_agent("shield", "SoftwareAgent")
        chk = st.start_activity("MonitorCheck", f"evidence rule: {outcome}", part_of=run,
                                agent=shield, informed_by=call,
                                props={"outcome": outcome, "cited": verdict.cited,
                                       "relied_on": verdict.relied_on,
                                       "violations": verdict.to_json()})
        st.used(chk, [output])
        st.end_activity(chk)
        return chk

    def _refuse(self, run: str, q: str, chk: str, verdict: Verdict, facts: list[dict],
                blocked: list[dict]) -> RunResult:
        st = self.store
        names = "; ".join(f"{lbl.rsplit('/', 1)[-1]} ({reason})" for lbl, reason in verdict.withdrawn())
        text = ("I can't give an answer to this that is supported by valid evidence. Every draft "
                f"relied on evidence that has been retracted: {names}. The shield withheld those drafts.")
        aid = st.add_entity("Answer", _short(text), content=text, generated_by=chk,
                            derived_from=[q], attributed_to="shield",
                            props={"monitor": "refusal", "relied_on": []})
        st.end_activity(run, {"monitor": "refusal"})
        self.emit(f"answer  [entity:{aid}] monitor=refusal")
        return RunResult(run, aid, text, facts, "refusal", blocked)

    # ------------------------------------------------------------------ tools

    def _run_tool(self, name: str, args: dict, run: str, call: str, resp: str,
                  context: list[str], evidence: list[str]) -> str:
        st = self.store
        tool_agent = st.ensure_agent(f"tool:{name}", "SoftwareAgent")
        act = st.start_activity("ToolCall", _short(f"{name}({json.dumps(args)})"), part_of=run,
                                agent=tool_agent, informed_by=call,
                                props={"tool": name, "arguments": json.dumps(args)})
        st.used(act, [resp])  # the LLM decision that requested this call

        if name == "remember_fact":
            return self._remember(args, run, act, resp, context)

        out = self.toolbox.run(name, args)
        derived: list[str] = []
        warning = ""
        if out.source_uri:
            src = st.merge_source(out.source_uri, out.source_type or "unknown")
            st.used(act, [src])
            derived.append(src)  # file/page content depends only on the source itself
            reason = st.invalidation_reason(src)
            if reason and self.warn_retracted:
                warning = (f"WARNING: this source was retracted ({reason}). Do not rely on its "
                           "content; tell the user it is invalid.\n")
                self.emit(f"warning {out.source_uri} is retracted: {reason}")
        elif name == "calculate":
            derived.append(resp)  # the expression was written by the model
        tr = st.add_entity("ToolResult", _short(f"{name}: {out.text}"), content=out.text,
                           generated_by=act, derived_from=derived,
                           props={"sha256": out.sha256} if out.sha256 else None)
        st.end_activity(act)
        context.append(tr)
        evidence.append(tr)
        self.emit(f"tool    {name}({json.dumps(args)}) -> [entity:{tr}]")
        if self.after_tool:
            self.after_tool(name, args, tr)
        return f"[entity:{tr}]\n{warning}{out.text}"

    def _remember(self, args: dict, run: str, act: str, resp: str, context: list[str]) -> str:
        st = self.store
        text = str(args.get("fact", "")).strip()
        if not text:
            st.end_activity(act)
            return "error: fact is empty"
        cited = [str(i).removeprefix("entity:").strip("[] ") for i in args.get("based_on") or []]
        cited = [i for i in st.existing_entities(cited) if i in context]
        # Precise lineage when the model cites its evidence; otherwise fall back to the
        # whole decision (which was derived from everything in context). Over-attribution
        # is safer than under-attribution: a retraction may flag too much, never too little.
        basis = cited or [resp]

        # A memory write is an emission too: the evidence rule applies to it.
        props: dict = {"cited": bool(cited)}
        if self.shield != "off":
            violations = self.monitor.check_ids(basis)
            if violations:
                verdict = Verdict(False, basis, bool(cited), violations)
                if self.shield == "block":
                    st.end_activity(act, {"refused": True})
                    self._record_check(run, act, resp, verdict, "blocked memory write")
                    self.emit(f"shield  refused to remember: {violations[0].describe()}")
                    return ("error: not stored. The shield refused this fact because it " +
                            violations[0].describe() + ".")
                props.update(monitor="flagged", violations=verdict.to_json())
        fid = st.add_entity("Fact", _short(text), content=text, generated_by=act,
                            derived_from=basis, attributed_to=self.llm.name, props=props)
        st.end_activity(act)
        self.emit(f"fact    [entity:{fid}] {text}")
        return f"[entity:{fid}] Stored fact."

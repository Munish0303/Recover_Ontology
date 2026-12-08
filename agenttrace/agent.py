"""The agent loop. Every step it takes is written to the provenance graph as it happens."""

from __future__ import annotations

import json
from dataclasses import dataclass, field
from typing import Callable

from .llm import ChatModel, LLMReply
from .store import ProvStore
from .tools import TOOL_SCHEMAS, Toolbox

SYSTEM_PROMPT = """You are a careful assistant that uses tools to find information before answering.

Rules:
- Use the tools to look things up instead of guessing. Use list_files to see which files exist.
- Every tool result starts with an id like [entity:ab12cd34ef]. Facts from memory have ids too.
- When you learn a fact that would be useful in a later conversation, call remember_fact with one
  short self-contained sentence, and put the ids of the tool results it came from in based_on.
- When you give your final answer, be concise and mention which facts or files you relied on.

Facts from long-term memory (learned in earlier conversations):
{facts}"""


@dataclass
class RunResult:
    run_id: str
    answer_id: str
    answer: str
    recalled: list[dict] = field(default_factory=list)


def _short(text: str, n: int = 80) -> str:
    text = " ".join(text.split())
    return text if len(text) <= n else text[: n - 1] + "…"


class Agent:
    def __init__(
        self,
        llm: ChatModel,
        store: ProvStore,
        toolbox: Toolbox,
        max_steps: int = 8,
        on_event: Callable[[str], None] | None = None,
    ):
        self.llm = llm
        self.store = store
        self.toolbox = toolbox
        self.max_steps = max_steps
        self.emit = on_event or (lambda _msg: None)

    def ask(self, question: str) -> RunResult:
        st = self.store
        model = st.ensure_agent(self.llm.name, "SoftwareAgent")
        user = st.ensure_agent("user", "Person")

        run = st.start_activity("AgentRun", _short(question), agent=model)
        q = st.add_entity("Question", _short(question), content=question, attributed_to=user)
        st.used(run, [q])

        # 1. Recall facts from earlier runs. Invalidated or tainted facts are never recalled.
        recall = st.start_activity("MemoryRecall", "recall facts", part_of=run, agent=model)
        st.used(recall, [q])
        facts = st.recall_facts(question)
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
        prev = recall

        for step in range(1, self.max_steps + 1):
            last = step == self.max_steps
            call = st.start_activity("LLMCall", f"LLM step {step}", part_of=run, agent=model,
                                     informed_by=prev)
            st.used(call, context)
            reply: LLMReply = self.llm.chat(messages, None if last else TOOL_SCHEMAS)

            if not reply.tool_calls:
                answer = reply.content or "(no answer)"
                aid = st.add_entity("Answer", _short(answer), content=answer, generated_by=call,
                                    derived_from=context, attributed_to=model)
                st.end_activity(call)
                st.end_activity(run, {"steps": step})
                self.emit(f"answer  [entity:{aid}]")
                return RunResult(run, aid, answer, facts)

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
                result_text = self._run_tool(tc.name, tc.arguments, run, call, resp, context)
                messages.append({"role": "tool", "tool_name": tc.name, "content": result_text})
            prev = call

        raise RuntimeError("unreachable: the last step is always called without tools")

    def _run_tool(self, name: str, args: dict, run: str, call: str, resp: str,
                  context: list[str]) -> str:
        st = self.store
        tool_agent = st.ensure_agent(f"tool:{name}", "SoftwareAgent")
        act = st.start_activity("ToolCall", _short(f"{name}({json.dumps(args)})"), part_of=run,
                                agent=tool_agent, informed_by=call,
                                props={"tool": name, "arguments": json.dumps(args)})
        st.used(act, [resp])  # the LLM decision that requested this call

        if name == "remember_fact":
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
            fid = st.add_entity("Fact", _short(text), content=text, generated_by=act,
                                derived_from=basis, attributed_to=self.llm.name,
                                props={"cited": bool(cited)})
            st.end_activity(act)
            self.emit(f"fact    [entity:{fid}] {text}")
            return f"[entity:{fid}] Stored fact."

        out = self.toolbox.run(name, args)
        derived: list[str] = []
        warning = ""
        if out.source_uri:
            src = st.merge_source(out.source_uri, out.source_type or "unknown")
            st.used(act, [src])
            derived.append(src)  # file/page content depends only on the source itself
            reason = st.invalidation_reason(src)
            if reason:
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
        self.emit(f"tool    {name}({json.dumps(args)}) -> [entity:{tr}]")
        return f"[entity:{tr}]\n{warning}{out.text}"

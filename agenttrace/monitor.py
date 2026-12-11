"""The evidence rule, its runtime monitor, and the shield that enforces it.

The rule
--------
No output may reuse evidence after that evidence has been retracted. As a first-order
past-time LTL safety property over the agent's event trace:

    phi  =  G  forall a, e.  ( emit(a) & reuse(a, e)  ->  !O retract(e) )

    G     "always" (at every step of the trace)
    O     "once", the past-time dual of F: O p holds now iff p held at some step <= now
    emit(a)      output a (a final answer, or a fact written to long-term memory) is released
    retract(e)   entity e (a source file, a fact, ...) is marked as invalid
    reuse(a, e)  a relies on e:  e is in the wasDerivedFrom closure of the evidence a cites,
                 or a repeats a value that occurs only in evidence derived from e

Retractions are permanent here, so "O retract(e)" is enough. With reinstatement the right
operator is "since":  withdrawn(e) = !reinstate(e) S retract(e).

Monitoring
----------
phi is a safety property (G over a past formula), so every violation has a finite bad prefix and
can be detected at the step where it happens. A past-time formula is evaluated with a constant
amount of state per step (Havelund and Rosu): "O retract(e)" is summarised by the set R of
entities retracted so far, R_i = R_(i-1) + {e | retract(e) at step i}, and an emission at step i
violates phi iff some e with reuse(a, e) is in R_i. `PastTimeMonitor` is exactly that, over
abstract events. `RuleMonitor` computes the same verdict from the provenance graph, where R is
persisted as the `invalidated` flag, so the trace spans conversations.

Shield
------
The agent calls the monitor *before* an output is emitted. In block mode a violating output is
never released: it is stored as a Draft, the model is told why and asked to revise, and if it
still violates after the allowed revisions, the shield emits a refusal instead. Every emitted
trace therefore satisfies phi with respect to the recorded reuse relation. What that relation
cannot see (paraphrase, use without citation of a value that is also in clean evidence) is listed
in the README under limitations.
"""

from __future__ import annotations

import json
import re
from dataclasses import dataclass, field
from typing import Iterable, Protocol

SPEC_ASCII = "G forall a, e. ( emit(a) & reuse(a, e) -> !O retract(e) )"
SPEC = "□ ∀a ∀e. ( emit(a) ∧ reuse(a, e) → ¬◆ retract(e) )"

_ID_IN_TEXT = re.compile(r"\b(?:entity:)?([0-9a-f]{10})\b")
_NONE = re.compile(r"\[entity:\s*none\]", re.I)
_DATE = re.compile(r"\b\d{4}-\d{2}-\d{2}\b")
_TAG = re.compile(r"\b[A-Za-z]{1,6}-\d+[A-Za-z]?\b")   # device/sample ids: VS-204, TT-021, OA-77
_ENTITY_TOKEN = re.compile(r"entity:[0-9a-f]+")
_THOUSANDS = re.compile(r"^\d{1,3}(?:,\d{3})+$")
_NUM = re.compile(r"(?<![\w.,])\d+(?:[.,]\d+)*(?![\w])")


def values(text: str) -> set[str]:
    """Numeric values in a text, normalised ('4,100' -> '4100', '6,2' -> '6.2').

    Dates, single digits, plain years and the digits inside tags such as 'VS-204' are
    skipped: they are too common, or are names rather than readings."""
    text = _TAG.sub(" ", _ENTITY_TOKEN.sub(" ", _DATE.sub(" ", text or "")))
    out = set()
    for raw in _NUM.findall(text):
        tok = raw.rstrip(".,")
        tok = tok.replace(",", "") if _THOUSANDS.match(tok) else tok.replace(",", ".")
        if "." not in tok:
            if len(tok) < 2 or 1900 <= int(tok) <= 2100:
                continue
            tok = str(int(tok))
        out.add(tok)
    return out


def cited_ids(text: str, context: Iterable[str]) -> list[str]:
    ctx = set(context)
    return list(dict.fromkeys(i for i in _ID_IN_TEXT.findall(text or "") if i in ctx))


# ---------------------------------------------------------------- reference monitor

@dataclass
class PastTimeMonitor:
    """phi over abstract events: retract(e) and emit(a, reused). State: R, the set of
    entities e for which O retract(e) currently holds."""

    retracted: dict[str, str] = field(default_factory=dict)
    step: int = 0

    def retract(self, e: str, reason: str = "") -> None:
        self.step += 1
        self.retracted.setdefault(e, reason)

    def emit(self, a: str, reused: Iterable[str]) -> list[str]:
        """Returns the entities whose reuse makes this emission violate phi (empty: it is safe)."""
        self.step += 1
        return [e for e in dict.fromkeys(reused) if e in self.retracted]


# ---------------------------------------------------------------- graph-backed monitor

class _Store(Protocol):
    def closure(self, ids: Iterable[str]) -> list[dict]: ...
    def invalidation_reason(self, entity_id: str) -> str | None: ...


@dataclass
class Violation:
    how: str             # "relies" (cited evidence depends on it) or "quotes" (repeats its value)
    evidence: str        # the context item the output relied on or quoted from
    withdrawn: str       # the retracted entity it leads back to
    withdrawn_label: str
    reason: str
    value: str | None = None

    def describe(self) -> str:
        what = self.withdrawn_label.rsplit("/", 1)[-1]
        if self.how == "quotes":
            return (f"repeats the value {self.value}, which appears only in evidence derived from "
                    f"{what} (retracted: {self.reason})")
        return f"relies on [entity:{self.evidence}], which is derived from {what} (retracted: {self.reason})"


@dataclass
class Verdict:
    ok: bool
    relied_on: list[str]
    cited: bool                      # False: no valid citation, so all context evidence counts
    violations: list[Violation] = field(default_factory=list)

    def to_json(self) -> str:
        return json.dumps([v.__dict__ for v in self.violations], ensure_ascii=False)

    def feedback(self) -> str:
        lines = "\n".join(f"- {v.describe()}" for v in self.violations)
        tail = ("" if self.cited else
                "\nYour answer cited no [entity:...] ids, so it counts as relying on everything you read.")
        return ("SHIELD: your answer was not sent to the user, because it reuses retracted evidence:\n"
                f"{lines}{tail}\n"
                "Write a new final answer that neither relies on nor repeats retracted evidence. Cite the "
                "[entity:...] ids of the evidence you do rely on, or write [entity:none] if you rely on "
                "none. If the remaining evidence is not enough to decide, say so plainly.")

    def withdrawn(self) -> list[tuple[str, str]]:
        return list(dict.fromkeys((v.withdrawn_label, v.reason) for v in self.violations))


class RuleMonitor:
    """Decides reuse(a, e) from the provenance graph and checks phi before an output is emitted."""

    def __init__(self, store: _Store, check_quotes: bool = True):
        self.store = store
        self.check_quotes = check_quotes

    def _withdrawn_in(self, item: str) -> list[dict]:
        return [e for e in self.store.closure([item]) if e.get("invalidated")]

    def check_ids(self, relied: Iterable[str]) -> list[Violation]:
        out = []
        for item in dict.fromkeys(relied):
            for w in self._withdrawn_in(item):
                out.append(Violation("relies", item, w["id"], w.get("uri") or w.get("label") or w["id"],
                                     self.store.invalidation_reason(w["id"]) or ""))
        return out

    def check(self, text: str, context: list[str], evidence: list[str]) -> Verdict:
        """text: the output about to be emitted. context: everything in the model's context.
        evidence: the context items the model was shown with an [entity:...] id."""
        cited = cited_ids(text, evidence)
        declared_none = not cited and bool(_NONE.search(text or ""))
        # No citation: conservative, it may have used anything it read. An explicit
        # [entity:none] declares no reliance; the value check below still applies to it.
        relied = cited or ([] if declared_none else list(evidence))
        violations = self.check_ids(relied)

        if self.check_quotes:
            # A value counts as quoted from withdrawn evidence if the output repeats it and it
            # occurs in a withdrawn-derived context item but in no clean one.
            dirty: dict[str, tuple[dict, list[dict]]] = {}
            clean_values: set[str] = set()
            for i in dict.fromkeys(context):
                cl = self.store.closure([i])
                me = next((e for e in cl if e["id"] == i), None)
                if me is None:
                    continue
                ws = [e for e in cl if e.get("invalidated")]
                if ws:
                    dirty[i] = (me, ws)
                else:
                    clean_values |= values(me.get("content") or "")
            said = values(text)
            for i, (me, ws) in dirty.items():
                leaked = (values(me.get("content") or "") - clean_values) & said
                for val in sorted(leaked):
                    for w in ws:
                        violations.append(Violation(
                            "quotes", i, w["id"], w.get("uri") or w.get("label") or w["id"],
                            self.store.invalidation_reason(w["id"]) or "", val))
        return Verdict(not violations, relied, bool(cited) or declared_none, violations)

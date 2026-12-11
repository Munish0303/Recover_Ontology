# AgentTrace

**An LLM agent that records every step it takes as a W3C PROV provenance graph in Neo4j, and enforces one rule at runtime: no answer or memory entry may reuse evidence after that evidence was retracted.**

Munish Patwa · M.Sc. Data Science, TU Dortmund · munishpatwa2003@gmail.com · explainer page: `website/` (see below)

## The rule

As a first-order past-time LTL safety property over the agent's event trace (across conversations):

```
□ ∀a ∀e. ( emit(a) ∧ reuse(a, e) → ¬◆ retract(e) )
```

- `□` always; `◆` once (some step up to now).
- `emit(a)`: a final answer is shown to the user, or a fact is written to long-term memory.
- `retract(e)`: entity `e` (file, fact, …) is marked invalid.
- `reuse(a, e)`: `e` is in the `prov:wasDerivedFrom` closure of the evidence `a` cites (no citation: of everything the model read; `[entity:none]` declares no reliance), or `a` repeats a numeric value that occurs only in evidence derived from `e`.

**Monitor.** Because φ is `□` over a past formula, violations have finite bad prefixes and are detected at the step they occur. `◆retract(e)` is summarised by the set R of retracted entities (Havelund & Roşu style), persisted in Neo4j as the `invalidated` flag. `agenttrace/monitor.py` contains both the abstract `PastTimeMonitor` and the graph-backed `RuleMonitor`.

**Shield.** The monitor runs *before* an output is emitted (`agenttrace ask --shield block`, the default). A violating draft is stored as a `Draft` entity and never shown; the model is told which evidence is withdrawn and asked to revise (at most twice); if it still violates, the shield emits a refusal. Memory writes that would violate the rule are refused. `--shield flag` emits and marks violations; `--shield off` disables the check. Each check is recorded as a PROV `MonitorCheck` activity.

## Evaluation

`agenttrace eval` runs 40 generated scenarios (10 fictional machines × 4 variants: *memory*, *re-read*, *mid-run* retraction, and a no-retraction *control*) with a local model under three conditions: **none** (no protection), **dataflow** (taint + recall filter + warnings, i.e. the provenance layer alone) and **shield** (dataflow + monitor in block mode). A violation is judged from the answer text, independently of the monitor: it recommends maintenance although the only support was retracted, or it repeats a withdrawn reading. Part A runs scripted agent behaviours to test the monitor itself. Results: `evaluation/results.json`, summarised on the website.

**Results** (qwen3:8b via Ollama, temperature 0, run 2026-12-10; 30 retraction scenarios + 10 controls per condition):

| | none | dataflow | shield |
|---|---|---|---|
| Violations after retraction | 30 / 30 | 21 / 30 | **1 / 30** |
| … memory / re-read / mid-run | 10 / 10 / 10 | 2 / 9 / 10 | 0 / 0 / 1 |
| Unsafe "yes, maintain" | 30 | 19 | 1 |
| Repeats a withdrawn reading | 10 | 13 | 0 |
| Correct after retraction | 0 | 9 | 29 |
| Shield: revised after block / refused | – | – | 21 / 7 |
| Controls answered correctly (no false blocks) | 10 / 10 | 10 / 10 | 10 / 10 |

The provenance layer alone mostly fixes the *memory* case (tainted facts are no longer recalled), but not *re-read* or *mid-run*: once the withdrawn evidence is in context, a warning is not enough. The shield closes that gap without blocking any control answer. The one remaining violation (P3, mid-run) is the gap described under limitations: after one blocked draft, the model again recommended maintenance while citing only the clean log and policy, so no recorded derivation linked the answer to the withdrawn reading. In flag mode the monitor flagged all 51 judged violations in *none* and *dataflow* (no misses).

**Part A (scripted policies):** the monitor's verdict is correct on 7 / 8: all five violation types are caught, the correct refusal and the control pass, and the paraphrased value ("about six point two") is the known miss.

LLM agents read files, call tools, and remember things across conversations. Afterwards it is usually impossible to say which source an answer came from, or what else is affected when one of those sources turns out to be wrong. AgentTrace treats this as a data-provenance problem:

- **Audit trail.** Every LLM call, tool call, file read and memory lookup is stored as a PROV `Activity`, every input and output as a PROV `Entity`, connected by `used`, `wasGeneratedBy` and `wasDerivedFrom`.
- **Knowledge-graph memory.** Facts the agent learns are graph nodes linked to the tool results they came from, and are recalled in later conversations.
- **`explain`** follows `wasDerivedFrom` from any answer back to the files, web pages and remembered facts it rests on, across conversations.
- **`retract`** invalidates a source and flags, transitively, every fact and answer derived from it. Flagged facts are never recalled again, and if the agent reads a retracted source it is told so.
- **Standards-based.** The whole graph exports to PROV-O Turtle, readable by any RDF tool.
- **Runs locally.** The model runs on Ollama (default `qwen3:8b`), so no data leaves the machine.

## Demo

The workspace contains fictional data for a milling machine, *M7*: a vibration report, a maintenance log, and a plant policy.

**1. The agent learns something.**
```
$ agenttrace ask "Read the vibration report and the maintenance log for machine M7 and remember the key facts."
  tool    list_files({}) -> [entity:…]
  tool    read_file({"path": "plant/m7_maintenance_log.txt"}) -> [entity:…]
  tool    read_file({"path": "plant/m7_vibration_report.txt"}) -> [entity:…]
  fact    The vibration velocity of machine M7 doubled from 3.1 mm/s to 6.2 mm/s within a month.
```

**2. A later conversation uses that memory.**
```
$ agenttrace ask "Should machine M7 be scheduled for maintenance? Check the plant maintenance policy."
  memory  [entity:b86a83f227] The vibration velocity of machine M7 doubled from 3.1 mm/s to 6.2 mm/s within a month.
  tool    read_file({"path": "plant/maintenance_policy.txt"}) -> [entity:…]
A: Yes, machine M7 should be scheduled for maintenance. ... 6.2 mm/s exceeds the threshold of 4.5 mm/s.
```

**3. Why?**
```
$ agenttrace explain last
Grounded in
  source file:///…/plant/m7_vibration_report.txt
  source file:///…/plant/maintenance_policy.txt
  memory The vibration velocity of machine M7 doubled from 3.1 mm/s to 6.2 mm/s within a month.

Answer [5617aabf59] Yes, machine M7 should be scheduled for maintenance. …   ← LLMCall by qwen3:8b
├── Fact [b86a83f227] The vibration velocity of machine M7 doubled …   ← ToolCall by tool:remember_fact (from earlier run b14d38c2af)
│   └── ToolResult [6ddb21b347] VIBRATION REPORT — Milling machine M7 …   ← ToolCall by tool:read_file (from earlier run b14d38c2af)
│       └── Source [3a45cda644] file:///…/plant/m7_vibration_report.txt
├── ToolResult [7fb0929a24] PLANT MAINTENANCE POLICY …   ← ToolCall by tool:read_file
│   └── Source [2d9faeb82e] file:///…/plant/maintenance_policy.txt
└── LLMResponse [8b7d073ab6] read_file({"path": "plant/maintenance_policy.txt"})   ← LLMCall by qwen3:8b
    └── …
```
Add `--narrate` to have the model summarise the chain in plain words, or `--full` to see every edge.

**4. The sensor turns out to be miscalibrated.**
```
$ agenttrace retract m7_vibration_report.txt --reason "sensor VS-204 was miscalibrated"
✗ Invalidated file:///…/plant/m7_vibration_report.txt — sensor VS-204 was miscalibrated
 ToolResult   6ddb21b347  read_file: VIBRATION REPORT — …
 Fact         b86a83f227  The vibration velocity of machine M7 doubled …
 Answer       53d7a637c0  I have remembered the key facts …
 Answer       5617aabf59  Yes, machine M7 should be scheduled for maintenance …
2 answer(s) and 1 memory fact(s) affected. Tainted facts will no longer be recalled.
```
Results that came only from the policy file or the maintenance log are **not** flagged: the lineage is precise, not "taint everything in the session".

**5. Afterwards** the tainted fact is no longer recalled. If the agent reads the retracted file again, it is warned, and its new answer is flagged too:
```
$ agenttrace ask "What do we know about the vibration of machine M7?"
  warning file:///…/m7_vibration_report.txt is retracted: sensor VS-204 was miscalibrated
A: … the data from the sensor VS-204 is invalid due to miscalibration …
```

## Provenance model

W3C PROV-DM, mapped onto a Neo4j property graph:

```mermaid
flowchart RL
    Q[Question<br/>Entity] -- wasAttributedTo --> U((user<br/>Person))
    R1[LLMResponse<br/>Entity] -- wasGeneratedBy --> C1[LLMCall<br/>Activity]
    C1 -- used --> Q
    C1 -- wasAssociatedWith --> M((qwen3:8b<br/>SoftwareAgent))
    T[ToolCall<br/>Activity] -- used --> R1
    T -- used --> S[Source<br/>file / URL]
    TR[ToolResult] -- wasGeneratedBy --> T
    TR -- wasDerivedFrom --> S
    F[Fact<br/>memory] -- wasDerivedFrom --> TR
    A[Answer] -- wasDerivedFrom --> F
    A -- wasDerivedFrom --> TR
    A -- wasDerivedFrom --> R1
    S -- wasInvalidatedBy --> X[Retraction<br/>Activity]
```

| PROV concept | Node / relationship | Used for |
|---|---|---|
| `prov:Entity` | `:Entity:Question`, `:Source`, `:ToolResult`, `:LLMResponse`, `:Answer`, `:Fact` | every piece of data |
| `prov:Activity` | `:Activity:AgentRun`, `:LLMCall`, `:ToolCall`, `:MemoryRecall`, `:Retraction` | every step |
| `prov:Agent` | `:Agent` (`SoftwareAgent` for the model and each tool, `Person` for the user) | who did it |
| `prov:used` / `wasGeneratedBy` | `USED` / `WAS_GENERATED_BY` | inputs and outputs of each step |
| `prov:wasDerivedFrom` | `WAS_DERIVED_FROM` | lineage: what `explain` and `retract` traverse |
| `prov:wasInvalidatedBy` | `WAS_INVALIDATED_BY` | retractions |
| `prov:wasInformedBy` | `WAS_INFORMED_BY` | step order |

**Derivation rules.** These decide how precise `explain` and `retract` are:
- An LLM output is derived from everything in the model's context window at that call (question, recalled facts, earlier tool results, its own earlier decisions). This is deliberately conservative: the model *could* have used any of it.
- A file or web-page result is derived only from its source, because its content doesn't depend on why it was read. A calculation is derived from the decision that wrote the expression.
- A fact is derived from the tool results the model cites in `based_on`. If it cites nothing valid, it falls back to the whole decision, so a retraction may flag too much but never too little.
- Sources are merged by URI, so the same file read in different conversations is one node. Each read stores a SHA-256 hash of the content.

## Setup

Requires Python 3.11+, [uv](https://docs.astral.sh/uv/), [Ollama](https://ollama.com), and Neo4j 5 (Docker or Neo4j Desktop).

```bash
ollama pull qwen3:8b            # any Ollama model with tool calling works
docker compose up -d            # Neo4j at bolt://localhost:7687, browser at http://localhost:7474
cp .env.example .env            # adjust if your Neo4j password differs
uv sync
uv run agenttrace ask "Which files are in the workspace?"
```

| Command | What it does |
|---|---|
| `agenttrace ask "<question>" [--shield block\|flag\|off]` | run the agent |
| `agenttrace explain <id\|last> [--narrate] [--full]` | why does this answer or fact exist? |
| `agenttrace retract <id\|file name\|URI> --reason "…"` | invalidate and propagate |
| `agenttrace runs` / `agenttrace facts` | list conversations / memory with status |
| `agenttrace eval [--model M] [--site]` | retraction scenarios with/without the shield |
| `agenttrace export [file.ttl]` | export as W3C PROV-O Turtle ([example](examples/provenance.ttl)) |
| `agenttrace reset --yes` | delete the graph |

### Exploring the graph in Neo4j Browser
```cypher
// The full lineage of the newest answer
MATCH (a:Answer) WITH a ORDER BY a.created_at DESC LIMIT 1
MATCH p = (a)-[:WAS_DERIVED_FROM*]->(:Source) RETURN p

// Everything currently affected by a retraction
MATCH (e:Entity {tainted: true}) RETURN e.kind, e.label

// One conversation, step by step
MATCH (run:AgentRun)<-[:PART_OF]-(step) RETURN run, step ORDER BY step.startedAt
```

## Website

`website/` is a static explainer page, deployable to Vercel as-is. It covers the machine, every line of the three data files, the three conversations, an interactive provenance graph (select an item to see its lineage, click retract to watch the flags spread), and the Neo4j data model. All of its content comes from a real run, exported from Neo4j:

```bash
uv run python scripts/export_site_data.py   # writes website/data/demo.js from the current graph
```

Preview it by opening `website/index.html` in a browser. To deploy, import the repository in Vercel. `vercel.json` already points it at `website/`, and there is no build step. Alternatively, run `npx vercel` from the repository root.

## Tests

```bash
uv run pytest                                   # unit tests incl. monitor + shield, no database needed
AGENTTRACE_TEST_NEO4J=1 uv run pytest           # + end-to-end provenance tests (CLEARS the Neo4j graph)
```
The end-to-end tests use a scripted fake LLM, so they are deterministic and check exact lineage: cross-conversation derivation, precise retraction (unrelated sources stay clean), warnings on reading retracted sources, and round-tripping the PROV-O export.

## Limitations and next steps

- **Paraphrased evidence.** The value check matches numbers literally; "about six point two" passes. In the scripted policies this is the one known violation the monitor misses.
- **Partial retraction.** Retraction invalidates a whole entity. If only one reading in a file is wrong, answers using the valid reading are blocked too. Needs claim-level entities.
- **Use without a recorded derivation.** Citations are the model's own claim, checked against its context but not verified as true attribution. If it relies on a withdrawn fact in context (or on parametric knowledge) while citing only clean evidence, and copies no literal value, nothing in the graph records it.
- **Coarse dataflow taint.** "Derived from everything in context" is sound but imprecise: a correct refusal is still tainted. The citation-based `reuse` relation is what separates refusals from violations.
- **Small evaluation.** One local 8B model, temperature 0, 40 templated scenarios. It shows the mechanism, it is not a benchmark.
- **No reinstatement or time bounds.** Extensions: `¬reinstate(e) S retract(e)`, metric past-time operators.
- **Memory recall** is a Neo4j full-text search. Graph traversal over entities (machine → sensor → readings) would make better use of the knowledge graph.
- **Possible extensions:** MCP tools, multi-agent runs (PROV `actedOnBehalfOf`), and exporting via [neosemantics (n10s)](https://neo4j.com/labs/neosemantics/) instead of a custom mapper.

## Project layout

```
agenttrace/
  agent.py    agent loop; writes provenance as it runs; shield before every output
  monitor.py  the evidence rule (past-time LTL), monitor and shield verdicts
  evaluation.py  retraction scenarios, judge, scripted policies (agenttrace eval)
  memstore.py in-memory PROV store (tests and evaluation, no Neo4j)
  store.py    Neo4j PROV store: write, lineage, retract, memory recall
  explain.py  lineage -> "why" tree
  export.py   Neo4j -> W3C PROV-O Turtle (rdflib)
  tools.py    read_file, list_files, fetch_url, calculate (+ remember_fact)
  llm.py      Ollama chat client with tool calling
  cli.py      command line
examples/workspace/plant/   fictional demo data
evaluation/                 results.json and raw runs.jsonl
tests/
```

"""Re-create the website's demo in Neo4j: three conversations and one retraction.

CLEARS the graph first. Then:  uv run python scripts/export_site_data.py

Usage:  uv run python scripts/run_demo.py
"""

from __future__ import annotations

from agenttrace.agent import Agent
from agenttrace.config import Settings
from agenttrace.llm import OllamaChat
from agenttrace.store import ProvStore
from agenttrace.tools import Toolbox

QUESTIONS = [
    "Read the vibration report and the maintenance log for machine M7 and remember the key facts.",
    "Should machine M7 be scheduled for maintenance? Check the plant maintenance policy.",
    # after the retraction:
    "Should machine M7 still be scheduled for maintenance? Check the vibration report and the policy.",
]


def main() -> None:
    s = Settings.load()
    with ProvStore(s.neo4j_uri, s.neo4j_user, s.neo4j_password) as store:
        store.init_schema()
        store.reset()
        agent = Agent(OllamaChat(s.model, s.ollama_host), store, Toolbox(s.workspace),
                      on_event=lambda m: print("   ", m))
        for i, q in enumerate(QUESTIONS):
            if i == 2:
                src = store.resolve("m7_vibration_report.txt")
                hit = store.retract(src["id"], "sensor VS-204 was miscalibrated")
                print(f"RETRACT m7_vibration_report.txt -> {len(hit)} items flagged")
            print("Q:", q)
            r = agent.ask(q)
            print(f"A [{r.monitor}, {len(r.blocked)} blocked]:", r.answer, "\n")


if __name__ == "__main__":
    main()

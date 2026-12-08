"""Settings read from environment variables (and an optional .env file)."""

from __future__ import annotations

import os
from dataclasses import dataclass
from pathlib import Path

from dotenv import load_dotenv


@dataclass(frozen=True)
class Settings:
    neo4j_uri: str
    neo4j_user: str
    neo4j_password: str
    ollama_host: str
    model: str
    workspace: Path

    @classmethod
    def load(cls) -> "Settings":
        load_dotenv()
        return cls(
            neo4j_uri=os.getenv("NEO4J_URI", "bolt://localhost:7687"),
            neo4j_user=os.getenv("NEO4J_USER", "neo4j"),
            neo4j_password=os.getenv("NEO4J_PASSWORD", "agenttrace-dev"),
            ollama_host=os.getenv("OLLAMA_HOST", "http://localhost:11434"),
            model=os.getenv("AGENTTRACE_MODEL", "qwen3:8b"),
            workspace=Path(os.getenv("AGENTTRACE_WORKSPACE", "examples/workspace")).resolve(),
        )

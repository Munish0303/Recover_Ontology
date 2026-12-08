"""Minimal chat client for a local Ollama model with tool calling."""

from __future__ import annotations

import json
from dataclasses import dataclass, field
from typing import Any, Protocol

import httpx


@dataclass
class ToolCall:
    name: str
    arguments: dict[str, Any]


@dataclass
class LLMReply:
    content: str
    tool_calls: list[ToolCall] = field(default_factory=list)


class ChatModel(Protocol):
    name: str

    def chat(self, messages: list[dict], tools: list[dict] | None = None) -> LLMReply: ...


class OllamaChat:
    """Talks to Ollama's /api/chat endpoint. Runs fully on the local machine."""

    def __init__(self, model: str, host: str = "http://localhost:11434", timeout: float = 300.0):
        self.name = model
        self._client = httpx.Client(base_url=host, timeout=timeout)

    def chat(self, messages: list[dict], tools: list[dict] | None = None) -> LLMReply:
        payload: dict[str, Any] = {
            "model": self.name,
            "messages": messages,
            "stream": False,
            "think": False,  # skip reasoning traces on models like qwen3 for speed
            "options": {"temperature": 0},
        }
        if tools:
            payload["tools"] = tools
        resp = self._client.post("/api/chat", json=payload)
        resp.raise_for_status()
        msg = resp.json()["message"]
        calls = []
        for tc in msg.get("tool_calls") or []:
            fn = tc["function"]
            args = fn.get("arguments") or {}
            if isinstance(args, str):
                try:
                    args = json.loads(args)
                except json.JSONDecodeError:
                    args = {"raw": args}
            calls.append(ToolCall(name=fn["name"], arguments=args))
        return LLMReply(content=(msg.get("content") or "").strip(), tool_calls=calls)

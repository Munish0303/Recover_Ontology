"""Tools the agent can call. Each returns its output and, if it read something, the source URI."""

from __future__ import annotations

import ast
import hashlib
import operator
from dataclasses import dataclass
from html.parser import HTMLParser
from pathlib import Path

import httpx

MAX_CHARS = 4000


@dataclass
class ToolOutput:
    text: str
    source_uri: str | None = None   # the external thing that was read, if any
    source_type: str | None = None  # "file" | "url"
    sha256: str | None = None       # hash of what was read, so later changes are detectable


# Schemas in the JSON format Ollama (and OpenAI-style APIs) expect.
TOOL_SCHEMAS = [
    {
        "type": "function",
        "function": {
            "name": "read_file",
            "description": "Read a text file from the workspace. Use list_files first to see what exists.",
            "parameters": {
                "type": "object",
                "properties": {"path": {"type": "string", "description": "Path relative to the workspace"}},
                "required": ["path"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "list_files",
            "description": "List the files available in the workspace.",
            "parameters": {"type": "object", "properties": {}},
        },
    },
    {
        "type": "function",
        "function": {
            "name": "fetch_url",
            "description": "Download a web page (http/https) and return its text.",
            "parameters": {
                "type": "object",
                "properties": {"url": {"type": "string"}},
                "required": ["url"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "calculate",
            "description": "Evaluate an arithmetic expression, e.g. '(4.9 - 4.5) / 4.5 * 100'.",
            "parameters": {
                "type": "object",
                "properties": {"expression": {"type": "string"}},
                "required": ["expression"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "remember_fact",
            "description": (
                "Save one short, self-contained fact to long-term memory so later conversations can use it. "
                "List the [entity:...] ids of the tool results the fact is based on in based_on."
            ),
            "parameters": {
                "type": "object",
                "properties": {
                    "fact": {"type": "string"},
                    "based_on": {"type": "array", "items": {"type": "string"}},
                },
                "required": ["fact"],
            },
        },
    },
]


class _TextExtractor(HTMLParser):
    def __init__(self) -> None:
        super().__init__()
        self.parts: list[str] = []
        self._skip = 0

    def handle_starttag(self, tag, attrs):
        if tag in ("script", "style", "noscript"):
            self._skip += 1

    def handle_endtag(self, tag):
        if tag in ("script", "style", "noscript") and self._skip:
            self._skip -= 1

    def handle_data(self, data):
        if not self._skip and data.strip():
            self.parts.append(data.strip())


def _sha(data: str) -> str:
    return hashlib.sha256(data.encode("utf-8")).hexdigest()


_OPS = {
    ast.Add: operator.add, ast.Sub: operator.sub, ast.Mult: operator.mul,
    ast.Div: operator.truediv, ast.Pow: operator.pow, ast.Mod: operator.mod,
    ast.FloorDiv: operator.floordiv, ast.USub: operator.neg, ast.UAdd: operator.pos,
}


def safe_eval(expression: str) -> float:
    """Arithmetic only: numbers, + - * / ** % //, parentheses. No names, no calls."""

    def ev(node: ast.AST) -> float:
        if isinstance(node, ast.Expression):
            return ev(node.body)
        if isinstance(node, ast.Constant) and isinstance(node.value, (int, float)):
            return node.value
        if isinstance(node, ast.BinOp) and type(node.op) in _OPS:
            if isinstance(node.op, ast.Pow) and abs(ev(node.right)) > 100:
                raise ValueError("exponent too large")
            return _OPS[type(node.op)](ev(node.left), ev(node.right))
        if isinstance(node, ast.UnaryOp) and type(node.op) in _OPS:
            return _OPS[type(node.op)](ev(node.operand))
        raise ValueError(f"unsupported expression element: {type(node).__name__}")

    return ev(ast.parse(expression, mode="eval"))


class Toolbox:
    """Executes tool calls. remember_fact is handled by the agent, since it writes to memory."""

    def __init__(self, workspace: Path):
        self.workspace = workspace.resolve()

    def _resolve(self, path: str) -> Path:
        p = (self.workspace / path).resolve()
        if not p.is_relative_to(self.workspace):
            raise PermissionError(f"{path!r} is outside the workspace")
        return p

    def run(self, name: str, args: dict) -> ToolOutput:
        try:
            if name == "list_files":
                files = sorted(
                    str(p.relative_to(self.workspace)).replace("\\", "/")
                    for p in self.workspace.rglob("*") if p.is_file()
                )
                return ToolOutput("\n".join(files) or "(workspace is empty)")
            if name == "read_file":
                p = self._resolve(str(args.get("path", "")))
                text = p.read_text(encoding="utf-8")
                return ToolOutput(text[:MAX_CHARS], p.as_uri(), "file", _sha(text))
            if name == "fetch_url":
                url = str(args.get("url", ""))
                if not url.startswith(("http://", "https://")):
                    raise ValueError("only http(s) URLs are allowed")
                resp = httpx.get(url, timeout=15, follow_redirects=True,
                                 headers={"User-Agent": "agenttrace/0.1"})
                resp.raise_for_status()
                raw = resp.text
                if "html" in resp.headers.get("content-type", ""):
                    ex = _TextExtractor()
                    ex.feed(raw)
                    raw = "\n".join(ex.parts)
                return ToolOutput(raw[:MAX_CHARS], str(resp.url), "url", _sha(raw))
            if name == "calculate":
                return ToolOutput(str(safe_eval(str(args.get("expression", "")))))
            return ToolOutput(f"error: unknown tool {name!r}")
        except Exception as exc:  # the model sees the error and can recover
            return ToolOutput(f"error: {exc}")

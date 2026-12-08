from pathlib import Path

import pytest

from agenttrace.store import lucene_query
from agenttrace.tools import Toolbox, safe_eval


def test_safe_eval_arithmetic():
    assert safe_eval("(6.2 - 4.5) / 4.5 * 100") == pytest.approx(37.777, rel=1e-3)
    assert safe_eval("-2 ** 3") == -8


@pytest.mark.parametrize("expr", ["__import__('os')", "a + 1", "open('x')", "2 ** 1000"])
def test_safe_eval_rejects_non_arithmetic(expr):
    with pytest.raises((ValueError, SyntaxError)):
        safe_eval(expr)


def test_lucene_query_strips_syntax_and_stopwords():
    q = lucene_query('Should M7 be "scheduled" for maintenance? (vibration*)')
    assert q == "maintenance OR scheduled OR vibration"
    assert lucene_query("is it?") == ""


def test_read_file_stays_inside_workspace(tmp_path: Path):
    (tmp_path / "a.txt").write_text("hello", encoding="utf-8")
    box = Toolbox(tmp_path)
    out = box.run("read_file", {"path": "a.txt"})
    assert out.text == "hello" and out.source_type == "file" and out.sha256
    escaped = box.run("read_file", {"path": "../../etc/passwd"})
    assert escaped.text.startswith("error:") and escaped.source_uri is None

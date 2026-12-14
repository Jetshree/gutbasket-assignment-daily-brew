"""Safety tests for the answer cache (brew_buddy.AnswerCache). No API key, no network, no LLM call.
Run from backend/:  python -m pytest tests/test_cache.py -s -q
A false match = serving the cached answer of a DIFFERENT question, i.e. a wrong answer. Target: zero. canonical() is never weakened to make tests pass."""
import json, os, shutil
import pytest
import brew_buddy as bb
from brew_buddy import AnswerCache, canonical

HERE = os.path.dirname(__file__)
PAIRS = json.load(open(os.path.join(HERE, "cache_pairs.json"), encoding="utf-8"))
ENTRY = {"answer": "A", "model": "m", "retrieved": ["kb-001"]}

def fresh(tmp_path, **kw):
    return AnswerCache(path=str(tmp_path / "c.json"), **kw)

def hit(tmp_path, a, b):
    c = fresh(tmp_path); c.put(a, ENTRY)
    return c.get(b) is not None

@pytest.mark.parametrize("p", [x for x in PAIRS if x["must_match"] is False], ids=lambda p: p["note"])
def test_different_questions_never_match(p, tmp_path):
    assert not hit(tmp_path, p["a"], p["b"]), f"FALSE MATCH ({p['note']}): {p['a']!r} == {p['b']!r}"

@pytest.mark.parametrize("p", [x for x in PAIRS if x["must_match"] is True], ids=lambda p: p["note"])
def test_same_question_matches(p, tmp_path):
    assert hit(tmp_path, p["a"], p["b"]), f"expected a hit ({p['note']}): {p['a']!r} vs {p['b']!r}"

def test_report(tmp_path, capsys):
    rows = {"false": [], "true": [], "either": []}
    for p in PAIRS:
        rows[{False: "false", True: "true", "either": "either"}[p["must_match"]]].append((p, hit(tmp_path, p["a"], p["b"])))
    fm = [p for p, h in rows["false"] if h]; miss = [p for p, h in rows["true"] if not h]; eh = [p for p, h in rows["either"] if h]
    with capsys.disabled():
        print(f"\nmust_match=false: {len(rows['false'])} pairs, FALSE MATCHES = {len(fm)}")
        for p in fm: print(f"   FALSE MATCH ({p['note']}): {p['a']!r}  ==  {p['b']!r}")
        print(f"must_match=true : {len(rows['true'])} pairs, hits {len(rows['true']) - len(miss)}/{len(rows['true'])}")
        for p in miss: print(f"   MISSED ({p['note']}): {p['a']!r} vs {p['b']!r}")
        print(f"either (real paraphrases, not scored): hit rate {len(eh)}/{len(rows['either'])}")
        for p, h in rows["either"]: print(f"   {'HIT ' if h else 'miss'} {p['a']!r} | {p['b']!r}")

@pytest.mark.parametrize("q", ["My order 48213 hasn't arrived", "call me on 9876543210", "mail me at someone@example.com", "order 1234567 status"])
def test_personal_data_never_stored(q, tmp_path):
    c = fresh(tmp_path); c.put(q, ENTRY)
    assert c.get(q) is None
    assert not (tmp_path / "c.json").exists() or q.lower() not in (tmp_path / "c.json").read_text(encoding="utf-8").lower()

def test_four_digits_are_cacheable(tmp_path):
    c = fresh(tmp_path); c.put("is the 2024 batch fresh", ENTRY); assert c.get("is the 2024 batch fresh") is not None

def _saved(tmp_path, **kw):
    c = fresh(tmp_path, **kw); c.put("how long does cold brew last", ENTRY); return c

def test_unchanged_settings_reuse_cache(tmp_path):
    _saved(tmp_path); assert fresh(tmp_path).get("how long does cold brew last") is not None

def test_changed_kb_invalidates(tmp_path):
    shutil.copy("kb/kb.json", tmp_path / "kb2.json"); _saved(tmp_path, kb_path=str(tmp_path / "kb2.json"))
    with open(tmp_path / "kb2.json", "a", encoding="utf-8") as f: f.write(" ")
    assert fresh(tmp_path, kb_path=str(tmp_path / "kb2.json")).get("how long does cold brew last") is None

def test_changed_prompt_invalidates(tmp_path):
    _saved(tmp_path, prompt="P1"); assert fresh(tmp_path, prompt="P2").get("how long does cold brew last") is None
    assert fresh(tmp_path, prompt="P1").get("how long does cold brew last") is not None

def test_changed_model_invalidates(tmp_path):
    _saved(tmp_path, model="m1"); assert fresh(tmp_path, model="m2").get("how long does cold brew last") is None

def test_changed_top_k_invalidates(tmp_path):
    _saved(tmp_path, top_k=3); assert fresh(tmp_path, top_k=4).get("how long does cold brew last") is None
    assert fresh(tmp_path, top_k=3).get("how long does cold brew last") is not None

def test_module_settings_feed_the_version(tmp_path, monkeypatch):
    c1 = fresh(tmp_path).version
    monkeypatch.setattr(bb, "TOP_K", bb.TOP_K + 1); assert fresh(tmp_path).version != c1
    monkeypatch.undo(); monkeypatch.setattr(bb, "ANSWER_MODEL", "other-model"); assert fresh(tmp_path).version != c1
    monkeypatch.undo(); monkeypatch.setattr(bb, "PROMPT", bb.PROMPT + "x"); assert fresh(tmp_path).version != c1

@pytest.mark.parametrize("content", ["{not json", "", "[]", '{"version": "x", "items": 5}', "\x00\x01 binary", '{"version": null}'])
def test_corrupt_cache_file_starts_empty(tmp_path, content):
    (tmp_path / "c.json").write_text(content, encoding="utf-8")
    c = fresh(tmp_path); assert c.items == {}
    c.put("how long does cold brew last", ENTRY); assert fresh(tmp_path).get("how long does cold brew last") is not None   # and it heals

def test_bad_entries_are_dropped_not_crashing(tmp_path):
    good = fresh(tmp_path); good.put("is delivery free", ENTRY)
    d = json.load(open(tmp_path / "c.json", encoding="utf-8")); d["items"]["broken"] = {"answer": 5}; d["items"]["also"] = "str"
    json.dump(d, open(tmp_path / "c.json", "w", encoding="utf-8"))
    c = fresh(tmp_path); assert c.get("is delivery free") is not None and "broken" not in c.items and "also" not in c.items

def test_cache_path_without_directory(tmp_path, monkeypatch):
    monkeypatch.chdir(tmp_path)
    c = AnswerCache(path="cache.json", kb_path=os.path.join(HERE, "..", "kb", "kb.json")); c.put("is delivery free", ENTRY)
    assert (tmp_path / "cache.json").exists()

def test_atomic_write_keeps_old_file_when_replace_fails(tmp_path, monkeypatch):
    c = fresh(tmp_path); c.put("is delivery free", ENTRY)
    before = (tmp_path / "c.json").read_text(encoding="utf-8")
    def boom(*a, **k): raise OSError("disk error")
    monkeypatch.setattr(os, "replace", boom)
    c.put("do you sell decaf", ENTRY)                                  # must not raise: persisting is best effort
    assert (tmp_path / "c.json").read_text(encoding="utf-8") == before   # old file intact, not half-written
    assert not [f for f in os.listdir(tmp_path) if f.endswith(".tmp")]    # temp file cleaned up

def test_atomic_write_leaves_no_temp_files(tmp_path):
    c = fresh(tmp_path)
    for q in ("is delivery free", "do you sell decaf", "how long cold brew last"): c.put(q, ENTRY)
    assert sorted(os.listdir(tmp_path)) == ["c.json"]

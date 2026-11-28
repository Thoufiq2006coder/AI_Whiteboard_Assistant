# BoardWise AI – Backend Tests
# Run from the project root: pytest backend/tests/ -v
# No real API calls are made – all Gemini interactions are mocked.

import sys
import io
from pathlib import Path
from types import SimpleNamespace
from typing import Any

import pytest
from PIL import Image

# Make backend packages importable
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

import config
import gemini_service as gs
from google.genai import errors as genai_errors
from schemas import ExtractionOutput, NoteItem, QAOutput, TermItem, normalize_level

KEY = "AIzaSyDUMMYKEYFORTESTING123456789"


# ---------------------------------------------------------------- Helpers
def api_error(code: int, msg: str = "x") -> genai_errors.APIError:
    return genai_errors.APIError(code, {"error": {"code": code, "message": msg, "status": "X"}})


def fake_client(models: list[str]):
    """Client whose models.list() returns the given model names."""
    lst = [SimpleNamespace(name=f"models/{m}", supported_actions=["generateContent"]) for m in models]
    return SimpleNamespace(models=SimpleNamespace(list=lambda: lst))


def reset_cache():
    gs._MODEL_CACHE.clear()


# ---------------------------------------------------------------- config / schema tests
def test_api_key_validation():
    assert not config.is_api_key_valid("")
    assert not config.is_api_key_valid("PASTE_YOUR_KEY_HERE")
    assert not config.is_api_key_valid("short")
    assert config.is_api_key_valid(KEY)


def test_placeholder_key_rejected():
    assert not config.is_api_key_valid("PASTE_YOUR_KEY_HERE")
    assert not config.is_api_key_valid("YOUR_API_KEY")


def test_confidence_normalisation():
    assert normalize_level("high") == "High"
    assert normalize_level("Medium confidence") == "Medium"
    assert normalize_level("LOW") == "Low"
    assert normalize_level(None) == "Medium"
    assert NoteItem(content="x", confidence="low").confidence == "Low"
    assert TermItem(term="a", definition="b", confidence="HIGH").confidence == "High"


def test_no_dead_models_in_candidates():
    assert "gemini-2.0-flash" not in config.MODEL_CANDIDATES


# ---------------------------------------------------------------- image tests
def test_image_payload_handles_modes_and_resizes():
    for mode in ("RGB", "RGBA", "P", "L"):
        part = gs.prepare_image_payload(Image.new(mode, (3200, 1800)))
        assert part.inline_data.mime_type == "image/jpeg"
        out = Image.open(io.BytesIO(part.inline_data.data))
        assert max(out.size) == config.IMAGE_MAX_DIMENSION


def test_image_to_base64_returns_string():
    b64 = gs.image_to_base64_jpeg(Image.new("RGB", (100, 100)))
    assert isinstance(b64, str) and len(b64) > 0


# ---------------------------------------------------------------- model resolution
def test_resolve_prefers_candidates_that_exist():
    reset_cache()
    c = fake_client(["gemini-3.6-flash", "gemini-3.5-flash-lite", "gemini-3.6-flash-tts"])
    assert gs.resolve_models(c, "k1")[0] == "gemini-3.6-flash"


def test_resolve_skips_retired_models_and_falls_back_to_any_flash():
    reset_cache()
    c = fake_client(["gemini-9.9-flash", "gemini-9.9-flash-image", "gemini-9.9-pro"])
    assert gs.resolve_models(c, "k2") == ["gemini-9.9-flash"]


def test_resolve_uses_env_override():
    reset_cache()
    import os
    os.environ["GEMINI_MODEL"] = "gemini-3.5-flash-lite"
    try:
        c = fake_client(["gemini-3.6-flash", "gemini-3.5-flash-lite"])
        assert gs.resolve_models(c, "k3")[0] == "gemini-3.5-flash-lite"
    finally:
        del os.environ["GEMINI_MODEL"]


# ---------------------------------------------------------------- _call_gemini fallback tests
GOOD = QAOutput(answer="a", confidence="High", answerable_from_board=True, how_to_verify="v")


def _run(side_effects: dict, models=("gemini-a-flash", "gemini-b-flash")):
    """Runs _call_gemini where each model name maps to a result or an exception."""
    reset_cache()
    gs._MODEL_CACHE["kk"] = list(models)
    calls = []

    def fake_generate(client, model, contents, cfg):
        calls.append(model)
        r = side_effects[model]
        if isinstance(r, Exception):
            raise r
        return r

    orig = gs._generate
    gs._generate = fake_generate
    try:
        return gs._call_gemini(object(), "kk", ["x"], QAOutput, 0.2, "sys"), calls
    finally:
        gs._generate = orig


def test_falls_back_when_first_model_404():
    (res, used), calls = _run({
        "gemini-a-flash": api_error(404, "not found"),
        "gemini-b-flash": SimpleNamespace(parsed=GOOD, text=""),
    })
    assert used == "gemini-b-flash" and "gemini-a-flash" in calls


def test_falls_back_on_quota_for_first_model():
    (res, used), _ = _run({
        "gemini-a-flash": api_error(429, "quota"),
        "gemini-b-flash": SimpleNamespace(parsed=GOOD, text=""),
    })
    assert used == "gemini-b-flash"


def test_parses_text_when_parsed_missing():
    (res, used), _ = _run({
        "gemini-a-flash": SimpleNamespace(parsed=None, text=GOOD.model_dump_json()),
        "gemini-b-flash": None,
    })
    assert res.answer == "a" and used == "gemini-a-flash"


def test_all_models_404_gives_actionable_message():
    with pytest.raises(gs.GeminiServiceError) as exc_info:
        _run({
            "gemini-a-flash": api_error(404, "not found"),
            "gemini-b-flash": api_error(404, "not found"),
        })
    assert "GEMINI_MODEL" in str(exc_info.value)


def test_bad_key_message():
    with pytest.raises(gs.GeminiServiceError) as exc_info:
        _run({
            "gemini-a-flash": api_error(400, "API key not valid. Please pass a valid API key."),
            "gemini-b-flash": api_error(400, "API key not valid. Please pass a valid API key."),
        })
    assert "API key" in str(exc_info.value)


def test_gemini3_gets_no_temperature():
    cfg = gs._build_config("gemini-3.6-flash", QAOutput, 0.2, "s")
    assert cfg.temperature is None


def test_older_model_gets_temperature():
    cfg = gs._build_config("gemini-2.5-flash", QAOutput, 0.2, "s")
    assert cfg.temperature == 0.2


# ---------------------------------------------------------------- notes helpers
def _extraction() -> ExtractionOutput:
    return ExtractionOutput(
        title="SHM", overall_legibility="medium",
        equations=[
            NoteItem(content="$x=A\\cos t$", confidence="High"),
            NoteItem(content="T=2\\pi/\\omega", confidence="low", confidence_reason="faint"),
        ],
        key_terms=[TermItem(term="A", definition="Amplitude", confidence="High")],
        suggested_questions=["q1", "q2", "q3", "q4"],
    )


def test_extraction_dict_starts_unconfirmed_and_strips_dollars():
    d = gs.extraction_to_dict(_extraction())
    assert all(not i["is_confirmed"] for i in gs.iter_items(d))
    assert d["equations"][0]["content"] == "x=A\\cos t"
    assert len(d["suggested_questions"]) == 3
    assert gs.notes_stats(d) == (3, 0, 1)


def test_markdown_marks_unverified():
    d = gs.extraction_to_dict(_extraction())
    d["key_terms"][0]["is_confirmed"] = True
    md = gs.format_notes_to_markdown(d, mark_unverified=True)
    assert "# SHM" in md
    assert "$$\nx=A\\cos t\n$$" in md
    assert "*(unverified)*" in md
    assert "Amplitude *(unverified)*" not in md  # confirmed term is not tagged


def test_markdown_no_unverified_tag_without_flag():
    d = gs.extraction_to_dict(_extraction())
    md = gs.format_notes_to_markdown(d, mark_unverified=False)
    assert "unverified" not in md


# ---------------------------------------------------------------- health endpoint (mock FastAPI)
def test_health_returns_key_configured_false_when_placeholder(monkeypatch):
    """Simulates the /api/health logic without running the server."""
    monkeypatch.setattr(config, "load_environment", lambda: None)
    monkeypatch.setenv("GOOGLE_API_KEY", "PASTE_YOUR_KEY_HERE")
    key = config.get_api_key()
    assert not config.is_api_key_valid(key)

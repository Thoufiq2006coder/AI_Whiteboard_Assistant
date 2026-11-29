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
from fastapi.testclient import TestClient

# Make backend packages importable
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

import config
import gemini_service as gs
import main
from google.genai import errors as genai_errors
from schemas import ExtractionOutput, NoteItem, QAOutput, TermItem, normalize_level

KEY = "DUMMY_KEY_FOR_TESTING_123456789"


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


@pytest.mark.parametrize(("latex", "expected"), [
    (r"x(t) = A\cos(\omega t + \phi)", "x(t) = A cos(ω t + φ)"),
    (r"\alpha \beta \gamma \delta \epsilon \varepsilon \zeta \eta", "α β γ δ ε ε ζ η"),
    (r"\theta \vartheta \iota \kappa \lambda \mu \nu \xi", "θ ϑ ι κ λ μ ν ξ"),
    (r"\pi \rho \sigma \tau \upsilon \phi \varphi \chi \psi \omega", "π ρ σ τ υ φ φ χ ψ ω"),
    (r"\Gamma \Delta \Theta \Lambda \Xi \Pi \Sigma \Phi \Psi \Omega", "Γ Δ Θ Λ Ξ Π Σ Φ Ψ Ω"),
    (r"\times \cdot \pm \mp \div \leq \geq \neq \approx \equiv", "× · ± ∓ ÷ ≤ ≥ ≠ ≈ ≡"),
    (r"\propto \infty \partial \nabla \int \sum \prod", "∝ ∞ ∂ ∇ ∫ ∑ ∏"),
    (r"\rightarrow \leftarrow \Rightarrow \to \in \angle \perp \parallel", "→ ← ⇒ → ∈ ∠ ⊥ ∥"),
    (r"\cos \sin \tan \log \ln \exp \lim", "cos sin tan log ln exp lim"),
    (r"\sqrt{x}", "√(x)"),
    (r"\degree", "°"),
    (r"x^2 + x^3 + x^n + x^{2}", "x² + x³ + xⁿ + x²"),
    (r"x_0 + x_1 + x_{max}", "x₀ + x₁ + xₘₐₓ"),
    (r"\frac{a}{b}", "(a)/(b)"),
    (r"\frac{a+b}{c}", "(a+b)/(c)"),
    (r"\left(x\right) \, \text{hello} \mathrm{m} \mathbf{v}", "(x) hello m v"),
    (r"\vec{x}", "x⃗"),
    (r"\unknown{a}", "unknowna"),
])
def test_latex_to_unicode(latex, expected):
    assert gs.latex_to_unicode(latex) == expected


def test_plain_text_formatter_converts_math_in_every_section():
    text = gs.format_notes_to_text({
        "title": "Physics",
        "equations": [{"content": r"x(t) = A\cos(\omega t + \phi)", "confidence": "High"}],
        "key_terms": [{"term": r"\omega", "definition": r"\text{angular frequency}", "confidence": "High"}],
        "diagram_notes": [{"content": r"\sqrt{x^2}", "confidence": "High"}],
        "other_notes": [{"content": r"\vec{x}", "confidence": "High"}],
    })

    assert "A cos(ω t + φ)" in text
    assert "ω: angular frequency" in text
    assert "√(x²)" in text
    assert "x⃗" in text
    assert "\\" not in text


def test_export_returns_plain_text_file():
    client = TestClient(main.app)
    response = client.post("/api/export", json={
        "notes": {
            "title": "SHM",
            "equations": [{"content": "x(t) = A\\cos(\\omega t + \\phi)", "confidence": "High"}],
            "key_terms": [{"term": "A", "definition": "Amplitude", "confidence": "Medium", "is_confirmed": False}],
            "diagram_notes": [],
            "other_notes": [],
        },
    })

    assert response.status_code == 200
    assert response.headers["content-type"] == "text/plain; charset=utf-8"
    assert response.headers["content-disposition"].endswith('filename="shm.txt"')
    assert response.content.startswith(b"\xef\xbb\xbf")
    assert "A cos(ω t + φ)" in response.text
    assert "#" not in response.text
    assert "**" not in response.text
    assert "$$" not in response.text


# ---------------------------------------------------------------- health endpoint (mock FastAPI)
def test_health_returns_key_configured_false_when_placeholder(monkeypatch):
    """Simulates the /api/health logic without running the server."""
    monkeypatch.setattr(config, "load_environment", lambda: None)
    monkeypatch.setenv("GOOGLE_API_KEY", "PASTE_YOUR_KEY_HERE")
    key = config.get_api_key()
    assert not config.is_api_key_valid(key)


# ---------------------------------------------------------------- Q&A response_type tests
def test_qa_smalltalk_clears_board_metadata():
    out = QAOutput(
        response_type="smalltalk",
        answer="Hi! Upload or review your whiteboard notes and ask me anything about them.",
        confidence="High",
        answerable_from_board=False,
        missing_context="something",
        evidence=["ev"],
        reasoning_steps=["step"],
        how_to_verify="check",
    )
    assert out.response_type == "smalltalk"
    assert out.answerable_from_board is True
    assert out.missing_context is None
    assert out.evidence == []
    assert out.reasoning_steps == []
    assert out.how_to_verify is None


def test_qa_related_concept_caps_confidence_and_accepts_no_verify():
    out = QAOutput(
        response_type="related_concept",
        answer="The board writes $x(t) = A\\cos(\\omega t + \\phi)$. Cosine is used because at $t=0$ the mass starts at maximum displacement.",
        confidence="High",
        answerable_from_board=False,
    )
    assert out.response_type == "related_concept"
    assert out.confidence == "Medium"  # capped from High since not on board
    assert out.how_to_verify is None


def test_qa_off_topic_caps_confidence():
    out = QAOutput(
        response_type="off_topic",
        answer="I can only help with this whiteboard. Try asking about the equations on the board.",
        confidence="High",
        answerable_from_board=False,
    )
    assert out.confidence == "Medium"


def test_answer_whiteboard_question_handles_all_response_types(monkeypatch):
    reset_cache()
    gs._MODEL_CACHE[KEY] = ["gemini-a-flash"]
    captured_prompts = []

    def make_fake(resp_obj):
        def fake_gen(client, model, contents, cfg):
            captured_prompts.append(contents[-1])
            return SimpleNamespace(parsed=resp_obj, text="")
        return fake_gen

    # 1. smalltalk
    monkeypatch.setattr(gs, "_generate", make_fake(QAOutput(
        response_type="smalltalk", answer="Hello! How can I help with your board?",
        confidence="High", answerable_from_board=True,
    )))
    res, _ = gs.answer_whiteboard_question("hi", "# SHM", None, KEY)
    assert res.response_type == "smalltalk"
    assert "smalltalk" in captured_prompts[-1]

    # 2. related_concept
    monkeypatch.setattr(gs, "_generate", make_fake(QAOutput(
        response_type="related_concept",
        answer="The board shows $x(t) = A\\cos(\\omega t + \\phi)$. Cosine is used when $x(0) = A$.",
        confidence="High", answerable_from_board=False,
    )))
    res, _ = gs.answer_whiteboard_question("why are we not using sin here?", "# SHM", None, KEY)
    assert res.response_type == "related_concept"
    assert res.confidence == "Medium"

    # 3. off_topic
    monkeypatch.setattr(gs, "_generate", make_fake(QAOutput(
        response_type="off_topic",
        answer="I can only help with this whiteboard on SHM. Try asking what $\\omega$ represents.",
        confidence="Low", answerable_from_board=False,
    )))
    res, _ = gs.answer_whiteboard_question("what is the capital of France?", "# SHM", None, KEY)
    assert res.response_type == "off_topic"
    assert res.confidence == "Low"

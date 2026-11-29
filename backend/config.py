"""Configuration constants and settings for BoardWise AI (FastAPI backend)."""

import os
from pathlib import Path
from dotenv import load_dotenv

# ----------------------------------------------------------------- Models
# Google retires Gemini models regularly, so a single hard-coded name is fragile.
# How the model is chosen (see gemini_service.resolve_models):
#   1. GEMINI_MODEL in your .env file (if you set it) is tried first.
#   2. Then the names in MODEL_CANDIDATES, in order.
#   3. Only models that your API key can actually see (client.models.list()) are used.
MODEL_CANDIDATES = [
    "gemini-3.6-flash",
    "gemini-3.5-flash-lite",
    "gemini-3.1-flash-lite",
    "gemini-3-flash-preview",
    "gemini-2.5-flash",
]
IMAGE_MAX_DIMENSION = 1600
EXTRACTION_TEMPERATURE = 0.2
QA_TEMPERATURE = 0.2
CHAT_HISTORY_TURNS = 4

# ----------------------------------------------------------------- Grounding rules
SYSTEM_INSTRUCTION = (
    "You are BoardWise AI, an AI study assistant (not a human). Use a neutral, clear, helpful tone. "
    "For greetings or small talk, reply briefly and warmly. For board questions, ground the answer in visible board content and notes. "
    "For related subject concepts, answer accurately from general knowledge while labeling the answer as general knowledge, not from the board. "
    "Never invent board content. Use Medium confidence for general knowledge; never claim board evidence for it. "
    "For off-topic questions, politely redirect to the board topic and suggest 1-2 related questions. "
    "Write all math in $...$ or $$...$$."
)

# ----------------------------------------------------------------- Environment / API key
_CACHED_API_KEY: str | None = None
_CACHED_MODEL: str | None = None
_ENV_LOADED = False


def load_environment(force: bool = False):
    """Loads environment variables once from backend/.env or parent .env without overriding real env vars."""
    global _ENV_LOADED
    if _ENV_LOADED and not force:
        return
    env_path = Path(__file__).resolve().parent / ".env"
    if env_path.exists():
        load_dotenv(dotenv_path=env_path, override=False)
    _ENV_LOADED = True


def clear_config_cache():
    """Resets cached env/key/model (useful for tests or explicit reload)."""
    global _ENV_LOADED, _CACHED_API_KEY, _CACHED_MODEL
    _ENV_LOADED = False
    _CACHED_API_KEY = None
    _CACHED_MODEL = None


def get_api_key() -> str:
    """Reads and caches the Google AI Studio key from the environment."""
    global _CACHED_API_KEY
    if _CACHED_API_KEY is None:
        load_environment()
        _CACHED_API_KEY = (os.getenv("GOOGLE_API_KEY") or os.getenv("GEMINI_API_KEY") or "").strip().strip('"').strip("'")
    return _CACHED_API_KEY


def is_api_key_valid(key: str) -> bool:
    """True when a key is configured and is not the placeholder."""
    clean = (key or "").strip()
    return bool(clean and clean not in ("PASTE_YOUR_KEY_HERE", "YOUR_API_KEY") and len(clean) >= 15)


def get_preferred_model() -> str:
    """Optional model override from .env (GEMINI_MODEL=...), cached."""
    global _CACHED_MODEL
    if _CACHED_MODEL is None:
        load_environment()
        _CACHED_MODEL = os.getenv("GEMINI_MODEL", "").strip()
    return _CACHED_MODEL


load_environment()

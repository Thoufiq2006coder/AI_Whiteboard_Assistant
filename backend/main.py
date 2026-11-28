"""FastAPI backend for BoardWise AI.

Endpoints:
  GET  /api/health      – returns {ok, key_configured}
  POST /api/extract     – multipart image upload → structured notes JSON
  POST /api/ask         – {question, notes, image_b64?, history} → grounded answer JSON
  POST /api/export      – {notes} → Markdown file download
"""

import base64
import io
import logging
from typing import Any, Dict, List, Optional

from fastapi import FastAPI, File, Form, HTTPException, UploadFile, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import Response, JSONResponse
from pydantic import BaseModel
from PIL import Image, UnidentifiedImageError

import config
import gemini_service

# ---------------------------------------------------------------- App setup
logging.basicConfig(level=logging.INFO, format="%(levelname)s  %(name)s  %(message)s")
logger = logging.getLogger("boardwise")

app = FastAPI(title="BoardWise AI", version="1.0.0", docs_url="/api/docs")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ---------------------------------------------------------------- Allowed image types
_ALLOWED_MIME = {"image/png", "image/jpeg", "image/jpg", "image/webp"}
_MAX_FILE_MB = 20
_MAX_FILE_BYTES = _MAX_FILE_MB * 1024 * 1024


# ---------------------------------------------------------------- Helpers
def _error(kind: str, message: str, status_code: int = 400) -> JSONResponse:
    """Returns a structured {error: {kind, message}} response."""
    return JSONResponse(
        status_code=status_code,
        content={"error": {"kind": kind, "message": message}},
    )


def _get_api_key() -> str:
    """Gets the API key and raises a structured 401 if it's missing/placeholder."""
    key = config.get_api_key()
    if not config.is_api_key_valid(key):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={"kind": "missing_key",
                    "message": "API key is missing or still the placeholder. "
                               "Open backend/.env, replace PASTE_YOUR_KEY_HERE with your key "
                               "from aistudio.google.com/app/apikey, save, and restart the backend."},
        )
    return key


def _load_image_from_bytes(raw: bytes) -> Image.Image:
    """Loads and validates an uploaded image. Raises HTTPException on failure."""
    try:
        img = Image.open(io.BytesIO(raw))
        img = __import__("PIL.ImageOps", fromlist=["exif_transpose"]).exif_transpose(img)
        img.load()
        return img.copy()
    except UnidentifiedImageError:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail={"kind": "corrupt_image",
                    "message": "That file could not be opened as an image. "
                               "Please upload a PNG, JPG, or WEBP photo of the whiteboard."},
        )
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail={"kind": "corrupt_image", "message": f"Could not read the image file: {exc}"},
        )


# ---------------------------------------------------------------- /api/health
@app.get("/api/health")
async def health():
    """Quick health check; tells the frontend whether an API key is configured."""
    key = config.get_api_key()
    return {"ok": True, "key_configured": config.is_api_key_valid(key)}


# ---------------------------------------------------------------- /api/extract
@app.post("/api/extract")
async def extract(image: UploadFile = File(...)):
    """
    Accepts a whiteboard image, calls Gemini to extract structured notes,
    and returns the notes JSON plus a base64-encoded preview of the processed image.
    """
    # --- validate content type ---
    ct = (image.content_type or "").lower()
    if ct not in _ALLOWED_MIME:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail={"kind": "unsupported_type",
                    "message": f"Unsupported file type '{ct}'. Please upload PNG, JPG, or WEBP."},
        )

    raw = await image.read()
    if len(raw) > _MAX_FILE_BYTES:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail={"kind": "file_too_large",
                    "message": f"File exceeds the {_MAX_FILE_MB} MB limit. Please upload a smaller image."},
        )

    img = _load_image_from_bytes(raw)
    api_key = _get_api_key()

    try:
        extraction, model_used = gemini_service.extract_whiteboard_content(img, api_key)
    except gemini_service.GeminiServiceError as exc:
        msg = str(exc)
        # Map message to kind for the frontend
        if "API key" in msg or "api_key" in msg.lower():
            kind = "invalid_key"
        elif "quota" in msg.lower() or "rate limit" in msg.lower():
            kind = "quota"
        elif "not found" in msg.lower() or "GEMINI_MODEL" in msg:
            kind = "model_not_found"
        elif "busy" in msg.lower() or "overloaded" in msg.lower():
            kind = "busy"
        elif "internet" in msg.lower() or "network" in msg.lower():
            kind = "network"
        else:
            kind = "gemini_error"
        raise HTTPException(status_code=503, detail={"kind": kind, "message": msg})

    notes = gemini_service.extraction_to_dict(extraction)
    image_b64 = gemini_service.image_to_base64_jpeg(img)

    logger.info("Extracted notes from whiteboard using model=%s", model_used)
    return {
        "notes": notes,
        "image_b64": image_b64,
        "model_used": model_used,
    }


# ---------------------------------------------------------------- /api/ask
class AskRequest(BaseModel):
    question: str
    notes: Dict[str, Any]
    image_b64: Optional[str] = None      # base64-encoded JPEG from the extract response
    history: Optional[List[Dict[str, Any]]] = None


@app.post("/api/ask")
async def ask(req: AskRequest):
    """
    Answers a student question using the reviewed notes and (optionally) the board image.
    """
    if not req.question.strip():
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail={"kind": "empty_question", "message": "Please enter a question."},
        )

    api_key = _get_api_key()

    # Reconstruct image from base64 if provided
    image: Optional[Image.Image] = None
    if req.image_b64:
        try:
            img_bytes = base64.b64decode(req.image_b64)
            image = Image.open(io.BytesIO(img_bytes))
            image.load()
        except Exception:
            image = None  # non-fatal: answer without the image

    reviewed_md = gemini_service.format_notes_to_markdown(req.notes, mark_unverified=True)

    try:
        qa_out, model_used = gemini_service.answer_whiteboard_question(
            question=req.question.strip(),
            reviewed_notes_text=reviewed_md,
            image=image,
            api_key=api_key,
            chat_history=req.history or [],
        )
    except gemini_service.GeminiServiceError as exc:
        msg = str(exc)
        kind = "gemini_error"
        if "API key" in msg or "api_key" in msg.lower():
            kind = "invalid_key"
        elif "quota" in msg.lower() or "rate limit" in msg.lower():
            kind = "quota"
        elif "busy" in msg.lower():
            kind = "busy"
        elif "network" in msg.lower() or "internet" in msg.lower():
            kind = "network"
        raise HTTPException(status_code=503, detail={"kind": kind, "message": msg})

    logger.info("Answered question using model=%s answerable=%s", model_used, qa_out.answerable_from_board)
    return {
        "answer": qa_out.answer,
        "confidence": qa_out.confidence,
        "answerable_from_board": qa_out.answerable_from_board,
        "missing_context": qa_out.missing_context,
        "evidence": qa_out.evidence,
        "reasoning_steps": qa_out.reasoning_steps,
        "how_to_verify": qa_out.how_to_verify,
        "model_used": model_used,
    }


# ---------------------------------------------------------------- /api/export
class ExportRequest(BaseModel):
    notes: Dict[str, Any]
    mark_unverified: bool = True


@app.post("/api/export")
async def export_notes(req: ExportRequest):
    """Returns the notes as a Markdown file download."""
    import re
    md = gemini_service.format_notes_to_markdown(req.notes, mark_unverified=req.mark_unverified)
    title = req.notes.get("title") or "whiteboard_notes"
    safe = re.sub(r"[^A-Za-z0-9]+", "_", title).strip("_").lower() or "whiteboard_notes"
    filename = f"{safe}.md"
    return Response(
        content=md.encode("utf-8"),
        media_type="text/markdown",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


# ---------------------------------------------------------------- Exception handler
@app.exception_handler(HTTPException)
async def http_exception_handler(request, exc: HTTPException):
    detail = exc.detail
    if isinstance(detail, dict) and "kind" in detail:
        return JSONResponse(
            status_code=exc.status_code,
            content={"error": detail},
        )
    return JSONResponse(
        status_code=exc.status_code,
        content={"error": {"kind": "http_error", "message": str(detail)}},
    )

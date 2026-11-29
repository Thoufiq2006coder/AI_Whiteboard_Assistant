"""FastAPI backend for BoardWise AI.

Endpoints:
  GET  /api/health      – returns {ok, key_configured}
  POST /api/extract     – multipart image upload → structured notes JSON
  POST /api/ask         – {question, notes, image_b64?, history} → grounded answer JSON
  POST /api/export      – {notes} → plain text file download
"""

import base64
import io
import logging
from typing import Any, Dict, List, Optional

from fastapi import FastAPI, File, HTTPException, Request, UploadFile, status
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import Response, JSONResponse
from pydantic import BaseModel
from PIL import Image, ImageOps, UnidentifiedImageError

try:
    import pillow_heif
    pillow_heif.register_heif_opener()
except ImportError:
    pass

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

_ALLOWED_MIME = {"image/png", "image/jpeg", "image/jpg", "image/webp", "image/heic", "image/heif"}
_ALLOWED_EXT = {".png", ".jpg", ".jpeg", ".webp", ".heic", ".heif"}
_MAX_FILE_MB = 20
_MAX_FILE_BYTES = _MAX_FILE_MB * 1024 * 1024


def _error(kind: str, message: str, status_code: int = 400) -> JSONResponse:
    return JSONResponse(status_code=status_code, content={"error": {"kind": kind, "message": message}})


def _get_api_key() -> str:
    key = config.get_api_key()
    if not config.is_api_key_valid(key):
        raise HTTPException(status_code=401, detail={"kind": "missing_key", "message": "API key is missing or still the placeholder. Open backend/.env and set GOOGLE_API_KEY."})
    return key


def _load_image_from_bytes(raw: bytes) -> Image.Image:
    try:
        img = ImageOps.exif_transpose(Image.open(io.BytesIO(raw)))
        img.load()
        return img.copy()
    except (UnidentifiedImageError, OSError, ValueError):
        raise HTTPException(status_code=422, detail={"kind": "corrupt_image", "message": "That file could not be opened as an image. Please upload a PNG, JPG, WEBP, or HEIC photo."})


@app.exception_handler(RequestValidationError)
async def request_validation_handler(request: Request, exc: RequestValidationError):
    message = "Invalid request. " + "; ".join(str(e["msg"]) for e in exc.errors())
    return _error("validation_error", message, 422)


@app.exception_handler(HTTPException)
async def http_exception_handler(request: Request, exc: HTTPException):
    if isinstance(exc.detail, dict) and "kind" in exc.detail:
        return _error(exc.detail["kind"], exc.detail["message"], exc.status_code)
    return _error("http_error", str(exc.detail), exc.status_code)


@app.get("/api/health")
def health():
    key = config.get_api_key()
    return {"ok": True, "key_configured": config.is_api_key_valid(key)}


@app.post("/api/extract")
def extract(image: UploadFile = File(...)):
    ct = (image.content_type or "").lower()
    ext = ("." + image.filename.rsplit(".", 1)[-1].lower()) if image.filename and "." in image.filename else ""
    if ct not in _ALLOWED_MIME and ext not in _ALLOWED_EXT:
        raise HTTPException(status_code=422, detail={"kind": "unsupported_type", "message": f"Unsupported file type '{ct or ext}'. Please upload PNG, JPG, WEBP, or HEIC."})

    raw = image.file.read()
    if len(raw) > _MAX_FILE_BYTES:
        raise HTTPException(status_code=413, detail={"kind": "file_too_large", "message": f"File exceeds the {_MAX_FILE_MB} MB limit. Please upload a smaller image."})

    img = _load_image_from_bytes(raw)
    api_key = _get_api_key()
    try:
        extraction, model_used = gemini_service.extract_whiteboard_content(img, api_key)
    except gemini_service.GeminiServiceError as exc:
        raise HTTPException(status_code=503, detail={"kind": exc.kind, "message": str(exc)})

    processed_b64 = gemini_service.image_to_base64_jpeg(img)
    logger.info("Extracted notes from whiteboard using model=%s", model_used)
    return {"notes": gemini_service.extraction_to_dict(extraction), "image_b64": processed_b64, "model_used": model_used}


class AskRequest(BaseModel):
    question: str
    notes: Dict[str, Any]
    image_b64: Optional[str] = None
    history: Optional[List[Dict[str, Any]]] = None


@app.post("/api/ask")
def ask(req: AskRequest):
    if not req.question.strip():
        raise HTTPException(status_code=422, detail={"kind": "empty_question", "message": "Please enter a question."})

    api_key = _get_api_key()
    image_bytes = None
    if req.image_b64:
        try:
            image_bytes = base64.b64decode(req.image_b64, validate=True)
        except Exception:
            image_bytes = None

    reviewed_md = gemini_service.format_notes_to_markdown(req.notes, mark_unverified=True)
    try:
        qa_out, model_used = gemini_service.answer_whiteboard_question(
            question=req.question.strip(), reviewed_notes_text=reviewed_md, image=None,
            image_bytes=image_bytes, api_key=api_key, chat_history=req.history or [],
        )
    except gemini_service.GeminiServiceError as exc:
        raise HTTPException(status_code=503, detail={"kind": exc.kind, "message": str(exc)})

    logger.info("Answered question using model=%s answerable=%s", model_used, qa_out.answerable_from_board)
    return {"response_type": qa_out.response_type, "answer": qa_out.answer, "confidence": qa_out.confidence,
            "answerable_from_board": qa_out.answerable_from_board, "missing_context": qa_out.missing_context,
            "evidence": qa_out.evidence, "reasoning_steps": qa_out.reasoning_steps,
            "how_to_verify": qa_out.how_to_verify, "model_used": model_used}


class ExportRequest(BaseModel):
    notes: Dict[str, Any]
    mark_unverified: bool = True


@app.post("/api/export")
def export_notes(req: ExportRequest):
    import re
    text = gemini_service.format_notes_to_text(req.notes, mark_unverified=req.mark_unverified)
    title = req.notes.get("title") or "whiteboard_notes"
    safe = re.sub(r"[^A-Za-z0-9]+", "_", title).strip("_").lower() or "whiteboard_notes"
    return Response(content=text.encode("utf-8-sig"), media_type="text/plain; charset=utf-8",
                    headers={"Content-Disposition": f'attachment; filename="{safe}.txt"'})

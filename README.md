# BoardWise AI – AI Whiteboard Companion

A Human-AI Interaction (HAI) course project. Upload a photo of a classroom whiteboard, let Google Gemini extract structured notes (with KaTeX equations and confidence levels), review and correct the notes, and ask grounded questions in a Q&A chat.

---

## Architecture

```
Browser (Vite + React + TypeScript on :5173)
   │  /api/* (proxied to http://127.0.0.1:8000)
   ▼
FastAPI Backend (uvicorn on :8000)
   │  reads GOOGLE_API_KEY from backend/.env
   ▼
Google Gemini API (auto-discovers available Flash models)
```

- The Gemini API key **never** reaches the browser.
- Uploaded images are processed in memory only (EXIF-rotated, converted to RGB, resized to max 1600px) and are never saved to disk.

---

## Prerequisites

- **Node.js 20+** – https://nodejs.org
- **Python 3.10+** – https://python.org

---

## Quick Start (Windows)

### 1. Add your Gemini API key

Open **`backend/.env`** and replace `PASTE_YOUR_KEY_HERE` on line 1 with your key from [aistudio.google.com/app/apikey](https://aistudio.google.com/app/apikey):

```env
GOOGLE_API_KEY=AIzaSy...your_actual_key...
```

### 2. Create the Python virtual environment & install backend dependencies

From the project root (`AI_Whiteboard_Assistant/`):

```powershell
cd backend
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
cd ..
```

### 3. Install frontend and root dependencies

```powershell
cd frontend
npm install
cd ..
npm install
```

### 4. Start both servers with one command

From the project root (`AI_Whiteboard_Assistant/`):

```powershell
npm run dev
```

This runs both:
- **Backend (FastAPI):** `http://127.0.0.1:8000` (auto-uses `backend\.venv\Scripts\python.exe`)
- **Frontend (Vite):** `http://localhost:5173`

Open **http://localhost:5173** in your browser. *(Do not open port `8000` directly — that is the JSON API server.)*

---

## Backend API Endpoints

| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/api/health` | Returns `{ ok, key_configured }` so the UI can detect missing/placeholder keys. |
| `POST` | `/api/extract` | Accepts a multipart image (`PNG`/`JPG`/`JPEG`/`WEBP`), extracts structured notes, and returns notes JSON + base64 preview. |
| `POST` | `/api/ask` | Accepts `{ question, notes, image_b64, history }` and returns a grounded answer with confidence, evidence, reasoning steps, and verification tip. |
| `POST` | `/api/export` | Converts edited notes into a downloadable `.md` file with LaTeX equations and definitions. |

---

## Human-AI Interaction (HAI) Principles Applied

1. **Setting Expectations & Limits:** Upload screen explains what the AI does well, where it struggles, and photo tips before processing.
2. **Calibrated Trust:** Qualitative confidence pills (`High`, `Medium`, `Low`) with a dot; nothing is pre-confirmed.
3. **Human-in-the-Loop:** Every item starts unchecked and editable; the student's reviewed notes become the ground truth for Q&A.
4. **Communicating Uncertainty:** `Medium`/`Low` items show a `Why flagged` reason, plus an overall board legibility rating and unclear regions list.
5. **Explainability:** Each Q&A answer includes a collapsible **Why this answer?** section (evidence + reasoning steps) and a **How to verify** tip.
6. **Mixed Initiative:** Suggests 3 starter questions based on the extracted board content.
7. **Error Recovery:** Friendly, actionable screens/banners for missing API keys, unreachable backend, quota limits, corrupt images, and off-board questions.
8. **Accurate Mental Model:** Clearly identifies as an AI tool in a neutral tone with a persistent sidebar disclaimer.

---

## Project Structure

```
AI_Whiteboard_Assistant/
├── backend/
│   ├── main.py              # FastAPI app & endpoints
│   ├── gemini_service.py    # Model auto-discovery, retry/fallback, extraction, Q&A, Markdown export
│   ├── schemas.py           # Pydantic models & confidence normalization
│   ├── config.py            # Constants, system instruction, .env loader
│   ├── requirements.txt
│   ├── .env                 # Your API key (git-ignored)
│   ├── .env.example
│   └── tests/
│       └── test_backend.py  # Mocked unit tests (no real API calls)
├── frontend/
│   ├── index.html
│   ├── package.json
│   ├── vite.config.ts       # Proxies /api -> http://127.0.0.1:8000
│   └── src/
│       ├── App.tsx
│       ├── api/client.ts    # Typed API client
│       ├── lib/utils.ts
│       ├── types/index.ts   # Shared TypeScript interfaces
│       └── components/      # UploadScreen, ProcessingScreen, NotesScreen, QAScreen, etc.
├── legacy_streamlit/        # Original Streamlit UI preserved for reference
├── .gitignore
├── package.json             # Root dev/build scripts using concurrently
└── README.md
```

---

## Running Tests & Build Checks

**Backend unit tests (mocked Gemini responses):**

```powershell
cd backend
.\.venv\Scripts\python.exe -m pytest tests/test_backend.py -v
```

**Frontend TypeScript check & production build:**

```powershell
cd frontend
npm run build
```

---

## Troubleshooting

- **Seeing `{"detail":"Not Found"}` in the browser:** You opened `http://127.0.0.1:8000` (the API). Open **http://localhost:5173** instead.
- **"Cannot reach the BoardWise server":** Make sure both servers are running via `npm run dev` from the root folder. If an old Vite process was stuck on port `5173`, stop it (`Ctrl+C`) and re-run `npm run dev`, checking the terminal for the active `localhost:517x` URL.
- **"API key needed" screen:** Open `backend/.env`, replace `PASTE_YOUR_KEY_HERE` with your Gemini API key, save, and restart `npm run dev`.

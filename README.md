# BoardWise AI – AI Whiteboard Companion

A Human-AI Interaction course project. Upload a photo of a classroom whiteboard; Gemini extracts organized notes; you review and correct them; then ask grounded questions in a chat.

## Prerequisites

- **Node 20+** – https://nodejs.org
- **Python 3.10+** – https://python.org

---

## Quick start

### 1. Add your API key

Open **`backend/.env`** and replace `PASTE_YOUR_KEY_HERE` with your key from https://aistudio.google.com/app/apikey:

```
GOOGLE_API_KEY=AIzaSy…your_key_here
```

### 2. Create a Python virtual environment and install backend dependencies

```powershell
cd backend
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
```

### 3. Install frontend dependencies

```powershell
cd ..\frontend
npm install
```

### 4. Start both servers with one command

From the **project root** (`AI_Whiteboard_Assistant/`):

```powershell
npm install          # installs concurrently
npm run dev          # starts backend on :8000 and frontend on :5173
```

Then open **http://localhost:5173** in your browser.

---

## Project structure

```
AI_Whiteboard_Assistant/
├── backend/
│   ├── main.py           ← FastAPI app (all Gemini calls here)
│   ├── gemini_service.py ← extraction + Q&A logic
│   ├── schemas.py        ← Pydantic models
│   ├── config.py         ← model auto-discovery, env loading
│   ├── requirements.txt
│   ├── .env              ← your API key (never commit this)
│   └── tests/
│       └── test_backend.py
├── frontend/
│   └── src/
│       ├── App.tsx
│       ├── components/   ← UploadScreen, NotesScreen, QAScreen, etc.
│       ├── api/client.ts ← typed API calls
│       ├── types/        ← shared TypeScript types
│       └── lib/utils.ts
├── legacy_streamlit/     ← original Streamlit version (not deleted)
├── package.json          ← root scripts (npm run dev)
└── README.md
```

---

## Running tests

```powershell
cd backend
.venv\Scripts\activate
pytest tests/ -v
```

---

## Security notes

- The API key **never** reaches the browser. All Gemini calls go through the FastAPI backend.
- `backend/.env` is listed in `.gitignore` and must never be committed.
- Uploaded images are held in memory only during the request; nothing is written to disk.

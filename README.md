# BoardWise AI

BoardWise AI is an AI whiteboard companion for students. It extracts structured notes from a classroom whiteboard photo, lets the student review and confirm those notes, downloads them as a plain text `.txt` file, and answers questions using both the reviewed notes and the board image.

## Prerequisites

- Node.js 20+
- Python 3.10+
- A Google Gemini API key

## Setup

### Windows

```powershell
cd backend
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
cd ..
Copy-Item backend\.env.example backend\.env
npm install
cd frontend
npm install
cd ..
npm run dev
```

### macOS / Linux

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cd ..
cp backend/.env.example backend/.env
npm install
cd frontend
npm install
cd ..
npm run dev
```

Open `http://localhost:5173`. The frontend proxies `/api` to `http://127.0.0.1:8000`.

Put the Gemini key in `backend/.env`:

```env
GOOGLE_API_KEY=PASTE_YOUR_KEY_HERE
```

Optionally set `GEMINI_MODEL` to a model available to your account.

## Project structure

- `backend/` – FastAPI server, Gemini integration, schemas, configuration, and tests
- `frontend/` – React 18, TypeScript, Vite, Tailwind UI
- `scripts/run-backend.mjs` – cross-platform backend launcher
- `package.json` – root development command

## Tests and build

```bash
cd frontend
npm run typecheck
npm run build
npm run test
npx playwright install chromium
npm run test:e2e
cd ../backend
python -m pytest tests -q
```

From the project root, frontend test dependencies must first be installed with `cd frontend && npm install`.

## Troubleshooting

### Cannot reach the server

Run `npm run dev` from the project root and confirm that both Vite and FastAPI start. FastAPI should listen on port 8000 and Vite on port 5173.

### Missing key

Create `backend/.env` from `backend/.env.example`, set `GOOGLE_API_KEY`, and restart the servers.

### Model not found

Set `GEMINI_MODEL` in `backend/.env` to a model available to your API key, or remove it to use automatic model discovery.

### HEIC photos

HEIC/HEIF uploads are accepted when `pillow-heif` is installed in the backend environment. Browsers that cannot preview HEIC will show a filename placeholder until extraction completes.

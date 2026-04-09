# Build Guide

## 1. Prerequisites

- Windows PowerShell
- Python 3.12+
- Node.js 18+
- npm

## 2. Python Environment (Backend)

From project root:

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
pip install -r requirements.txt
```

## 3. Environment Variables

Edit `.env` at project root:

```env
GEMINI_API_KEY=your_valid_key_here
LLM_PROVIDER=gemini
LLM_MODEL=gemma-4-31b
LOG_LEVEL=INFO
```

Notes:
- `GEMINI_API_KEY` must be valid, otherwise `/api/chat` returns 500 with `API_KEY_INVALID`.
- If your key/project cannot access `gemma-4-31b`, change `LLM_MODEL` to an available model for your account.

## 4. Run Backend (FastAPI)

From project root:

```powershell
$env:PYTHONPATH='src'
.\.venv\Scripts\python.exe -m uvicorn backend.app.main:app --host 127.0.0.1 --port 8000 --reload
```

Health check:

```powershell
Invoke-WebRequest -Uri http://127.0.0.1:8000/health -UseBasicParsing | Select-Object -ExpandProperty Content
```

Expected:

```json
{"status":"ok"}
```

## 5. Run Frontend (Vite)

In another terminal:

```powershell
Set-Location src/frontend
npm install
npx vite --host 127.0.0.1 --port 5173 --strictPort
```

Open:
- http://localhost:5173/

## 6. Test Chat API Quickly

From project root:

```powershell
$json = '{"messages":[{"role":"user","content":"Em chua biet tim dinh cua y=x^2-4x+3 nhu the nao"}],"grade":"10","subject":"toan","hints_count":0}'
$bytes = [System.Text.Encoding]::UTF8.GetBytes($json)
Invoke-RestMethod -Uri http://127.0.0.1:8000/api/chat -Method POST -ContentType 'application/json; charset=utf-8' -Body $bytes
```

## 7. Security Check (Frontend)

From `src/frontend`:

```powershell
npm audit --audit-level=high
```

Current expected status:

- `found 0 vulnerabilities`

## 8. Common Issues

- Error: `No API key was provided` or `API_KEY_INVALID`
  - Check `.env` and restart backend.
- Error: `Import "google.generativeai" could not be resolved`
  - Use current dependency set from `requirements.txt` and reinstall in `.venv`.
- Backend cannot import package
  - Ensure backend is launched with `.venv` Python and `PYTHONPATH=src`.

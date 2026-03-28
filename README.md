# Microsoft Business Applications Chatbot

Web chatbot that answers questions about **Dynamics 365**, **Power Apps**, **Power Automate**, and **Power BI** using your uploaded documents (PDF, DOCX, XLSX, TXT). Answers are generated with the **Deepseek** API from extracted document text.

## Prerequisites

- Python 3.11+
- Node.js 18+ (for the web UI)
- A [Deepseek](https://api.deepseek.com) API key

## Backend

```bash
cd backend
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
copy .env.example .env
# Edit .env and set DEEPSEEK_API_KEY
python -m uvicorn main:app --reload --host 127.0.0.1 --port 8000
```

On first run, SQLite database and `data/uploads/` are created under the repo root.

## Frontend

```bash
cd frontend
npm install
npm run dev
```

With the dev server running, open **`http://127.0.0.1:5173`** (recommended on Windows). You can also run `npm run open-browser` from `frontend/` after `npm run dev` is already running.

The dev server proxies `/api` to the backend on port 8000 — start the backend too, or health checks and chat will fail.

## Usage

1. Open **Library**, upload release notes or guides. **Product/area tags are detected automatically** from the extracted text (you can still add extra comma-separated labels). One PDF can map to several products.
2. To add another file as a **new version** of the same logical document, enter the existing **document ID** on upload.
3. Open **Chat**, optionally restrict by **document** and/or **product/area** tags, then ask questions.

## API overview

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/health` | Status and whether an API key is set |
| GET | `/api/documents` | List documents (latest version summary) |
| GET | `/api/documents/{id}` | Document detail and version history |
| POST | `/api/documents` | Multipart upload (`title`, `products` and/or `product` as comma/newline-separated tags, `version_label`, `document_id`, `file`) |
| POST | `/api/chat` | JSON `{ "message": "...", "document_ids": [...] or null, "product_filters": [...] or null }` |

## Configuration

Environment variables (see `backend/.env.example`):

- `DEEPSEEK_API_KEY` (required for real answers)
- `DEEPSEEK_BASE_URL` (default `https://api.deepseek.com/v1`)
- `DEEPSEEK_CHAT_MODEL` (default `deepseek-chat`)
- `CORS_ORIGINS` (comma-separated; default includes Vite dev URLs)
- `DATABASE_URL` (optional; defaults to SQLite at `data/app.db`)

## Architecture notes

- **Document storage**: files on disk under `data/uploads/`; metadata and extracted text in SQLite.
- **Context window**: the service concatenates the **latest version per document** (or only selected IDs) up to `max_context_chars` (see `ba_chatbot/core/config.py`).
- **Production**: swap SQLite for PostgreSQL, use Azure Blob for files, and add Azure AD in front of admin and chat endpoints.

# ECHOSENSE

**AI-Powered Customer Intelligence and Complaint Management Platform**  
*Beyond Conversations. Understanding Customers.*

Working multi-business SaaS prototype built for the ETP Project Synopsis. Businesses connect ECHOSENSE to their existing websites via a single JavaScript embed tag (`widget.js`), analyze customer messages using an NLP, sentiment, frustration, and configurable business-rule urgency pipeline, and review/resolve complaints inside a real-time human-in-the-loop dashboard.

## Team Members

| No. | Team Member | USN |
| --- | --- | --- |
| 1 | Swayam Talekar | `4SO25CB402` |
| 2 | Satyam Manjrekar | `4SO25CB401` |
| 3 | Geoffrey Antony | `4SO25CB400` |
| 4 | Yaschita MS | `4SO24CB062` |
| 5 | Yashaswi Shetty | `4SO24CB063` |
| 6 | Rhea Rodrigues | `4SO22CB036` |

## What's Implemented

- **7-Step End-to-End Workflow**
  1. **Business Registration & Setup** (`/auth?mode=register`): Create isolated business workspaces with hashed passwords (PBKDF2-HMAC-SHA256) and HS256 JWT tokens, or one-click switch across 3 seeded demo accounts (*Kora Home Goods*, *Northline Express*, *Verve Pay*; password `demo1234`).
  2. **Website Integration** (`/dashboard/embed`): Customize bot name, greeting, accent color, corner position, and follow-up behavior; copy a business-specific `<script src=".../api/widget.js" data-business-key="es_live_..."></script>` snippet; rotate API keys; test on a **real standalone plain HTML page** (`/api/sample-site/:slug`) with Shadow DOM isolation.
  3. **Customer Starts a Chat** (`/demo`, `/storefront`, `/api/sample-site/:slug`): Multi-turn conversational chatbot that acknowledges issues empathetically, collects missing order IDs/emails, logs tickets, and receives live human staff replies.
  4. **AI / NLP Conversation Analysis** (`backend/nlp_engine.py`): Clause-aware negation sentiment scoring, frustration cue detection, entity extraction (order refs, emails, `$`/`₹` amounts, delay days, repeat contact counts), weighted category classification, and configurable per-business urgency rules. Optional OpenAI-compatible LLM refinement via `OPENAI_API_KEY` + `ECHOSENSE_ENABLE_LLM=1`.
  5. **Summary & Action Suggestion**: Generates concise summaries, recommended next steps, and editable draft staff replies — including exact fidelity on the synopsis illustrative example.
  6. **Database & Real-Time Business Dashboard** (`/dashboard`): Normalized SQLite persistence (PostgreSQL-ready schema) with live Server-Sent Events (`/api/stream/:business_id`), KPI overview, 14-day trend charts, automatic recurring complaint clustering, and CSV report export.
  7. **Human Review & Resolution** (`/dashboard/complaints`): Approve AI suggestions or override Category, Sentiment, and Priority with a logged reason in the Audit Trail, send live replies back into the customer widget, assign staff, update status, and record resolutions.
- **Live Split-Screen Presentation Mode** (`/demo`): Customer website widget on the left, live business dashboard inbox on the right, 7-step guided progress bar, and full NLP pipeline/JSON inspector below.
- **Urgency Rules Studio & Simulator** (`/dashboard/rules`): Add, toggle, edit, and test business-specific escalation rules in real time.
- **NLP Sandbox** (`/dashboard/nlp-lab`): Test arbitrary sentences (including negation checks like *"not broken, no issues"*) without creating a ticket.

## Tech Stack

- **Frontend:** React 18, TypeScript, Vite, Tailwind CSS v4, Recharts, Lucide Icons
- **Backend:** Python 3.11, FastAPI, Uvicorn, Server-Sent Events (SSE)
- **Database:** SQLite (WAL mode, normalized relational schema designed for straightforward PostgreSQL deployment)
- **Embed Widget:** Zero-dependency vanilla JavaScript Shadow DOM widget (`backend/widget.js`)

## Running Locally

### Option 1: Single Server (Production Build)
```bash
# 1. Build frontend
cd frontend && npm install && npm run build && cd ..

# 2. Start FastAPI (serves API + widget.js + built React app on port 8000)
python3 -m venv backend/.venv
backend/.venv/bin/pip install -r backend/requirements.txt
cd backend && .venv/bin/uvicorn main:app --host 0.0.0.0 --port 8000
```
Open `http://localhost:8000`.

### Option 2: Separate Dev Servers
```bash
# Terminal 1 (Backend API on port 8000)
cd backend && .venv/bin/uvicorn main:app --reload --host 0.0.0.0 --port 8000

# Terminal 2 (Vite dev server on port 5173, proxies /api -> 127.0.0.1:8000)
cd frontend && npm run dev
```

## Scope Note

Sentiment, urgency, and recommended actions are AI-generated suggestions, not guaranteed judgments. Human staff remain responsible for reviewing complaints and deciding on final resolutions.

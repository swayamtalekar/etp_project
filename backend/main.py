"""
ECHOSENSE FastAPI Backend
AI-Powered Customer Intelligence and Complaint Management Platform
Tagline: Beyond Conversations. Understanding Customers.
"""

from __future__ import annotations

import asyncio
import csv
import html as html_lib
import io
import json
import re
import sqlite3
from collections import Counter, defaultdict
from contextlib import asynccontextmanager
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional, Set

from fastapi import Cookie, Depends, FastAPI, Header, HTTPException, Query, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, HTMLResponse, Response, StreamingResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

from auth import (
    create_access_token,
    decode_access_token,
    generate_api_key,
    hash_password,
    verify_password,
)
from database import db_session, init_db
from nlp_engine import analyze_conversation, default_urgency_rules, generate_bot_reply
from seed import seed_database

BASE_DIR = Path(__file__).parent
FRONTEND_DIST = BASE_DIR.parent / "frontend" / "dist"
WIDGET_JS_PATH = BASE_DIR / "widget.js"


@asynccontextmanager
async def lifespan(_app: FastAPI):
    init_db()
    with db_session() as conn:
        seed_database(conn)
    yield


app = FastAPI(
    title="ECHOSENSE API",
    description="AI-Powered Customer Intelligence and Complaint Management Platform",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

# In-memory SSE subscriber queues keyed by business_id
_sse_subscribers: Dict[int, Set[asyncio.Queue]] = defaultdict(set)


async def broadcast_event(business_id: int, event_type: str, payload: Dict[str, Any]) -> None:
    queues = list(_sse_subscribers.get(business_id, set()))
    if not queues:
        return
    data = json.dumps({"type": event_type, "payload": payload, "ts": _now_iso()})
    for q in queues:
        try:
            q.put_nowait(data)
        except asyncio.QueueFull:
            pass


def _now_iso() -> str:
    return datetime.now(timezone.utc).replace(microsecond=0).isoformat().replace("+00:00", "Z")


def _slugify(name: str) -> str:
    s = re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-")
    return s[:40] or "business"


def _row_to_business(row: sqlite3.Row, include_key: bool = True) -> Dict[str, Any]:
    d = {
        "id": row["id"],
        "name": row["name"],
        "slug": row["slug"],
        "industry": row["industry"],
        "website_url": row["website_url"],
        "owner_name": row["owner_name"],
        "owner_email": row["owner_email"],
        "bot_name": row["bot_name"],
        "bot_subtitle": row["bot_subtitle"],
        "bot_greeting": row["bot_greeting"],
        "accent_color": row["accent_color"],
        "widget_position": row["widget_position"],
        "placeholder_text": row["placeholder_text"],
        "collect_order_id": bool(row["collect_order_id"]),
        "auto_followup": bool(row["auto_followup"]),
        "is_demo": bool(row["is_demo"]),
        "created_at": row["created_at"],
    }
    if include_key:
        d["api_key"] = row["api_key"]
    return d


def _row_to_rule(row: sqlite3.Row) -> Dict[str, Any]:
    try:
        kws = json.loads(row["keywords_json"] or "[]")
    except Exception:
        kws = []
    return {
        "id": row["id"],
        "business_id": row["business_id"],
        "name": row["name"],
        "description": row["description"],
        "rule_type": row["rule_type"],
        "threshold_value": row["threshold_value"],
        "keywords": kws,
        "target_priority": row["target_priority"],
        "enabled": bool(row["enabled"]),
        "created_at": row["created_at"],
    }


def _row_to_conversation(row: sqlite3.Row, msg_count: Optional[int] = None) -> Dict[str, Any]:
    def _jload(col: str, fallback: Any) -> Any:
        try:
            return json.loads(row[col] or "")
        except Exception:
            return fallback

    out = {
        "id": row["id"],
        "ticket_code": row["ticket_code"],
        "business_id": row["business_id"],
        "session_id": row["session_id"],
        "customer_name": row["customer_name"],
        "customer_email": row["customer_email"],
        "channel": row["channel"],
        "order_ref": row["order_ref"],
        "status": row["status"],
        "assignee": row["assignee"],
        "is_complaint": bool(row["is_complaint"]),
        "intent": row["intent"],
        "ai_category": row["ai_category"],
        "ai_secondary_category": row["ai_secondary_category"],
        "ai_category_confidence": row["ai_category_confidence"],
        "ai_category_scores": _jload("ai_category_scores_json", []),
        "ai_sentiment": row["ai_sentiment"],
        "ai_sentiment_score": row["ai_sentiment_score"],
        "ai_frustration_detected": bool(row["ai_frustration_detected"]),
        "ai_sentiment_label": row["ai_sentiment_label"],
        "ai_priority": row["ai_priority"],
        "ai_priority_label": row["ai_priority_label"],
        "ai_summary": row["ai_summary"],
        "ai_next_step": row["ai_next_step"],
        "ai_draft_reply": row["ai_draft_reply"],
        "ai_keywords": _jload("ai_keywords_json", []),
        "ai_entities": _jload("ai_entities_json", {}),
        "ai_matched_rules": _jload("ai_matched_rules_json", []),
        "ai_tokens": _jload("ai_tokens_json", []),
        "analysis_engine": row["analysis_engine"],
        "analysis_ms": row["analysis_ms"],
        "category": row["category"],
        "sentiment": row["sentiment"],
        "priority": row["priority"],
        "human_verified": bool(row["human_verified"]),
        "verified_by": row["verified_by"],
        "verified_at": row["verified_at"],
        "has_human_override": (
            row["category"] != row["ai_category"]
            or row["sentiment"] != row["ai_sentiment"]
            or row["priority"] != row["ai_priority"]
        ),
        "internal_notes": row["internal_notes"],
        "resolution_notes": row["resolution_notes"],
        "resolved_at": row["resolved_at"],
        "created_at": row["created_at"],
        "updated_at": row["updated_at"],
    }
    if msg_count is not None:
        out["message_count"] = msg_count
    return out


def _set_auth_cookie(response: Response, request: Request, token: str) -> None:
    is_https = (
        request.url.scheme == "https"
        or request.headers.get("x-forwarded-proto", "").lower() == "https"
    )
    response.set_cookie(
        key="echosense_token",
        value=token,
        max_age=60 * 60 * 24 * 7,
        httponly=True,
        samesite="none" if is_https else "lax",
        secure=is_https,
        path="/",
    )


def _get_current_business(
    x_echosense_token: Optional[str] = Header(default=None, alias="X-EchoSense-Token"),
    authorization: Optional[str] = Header(default=None),
    cookie_token: Optional[str] = Cookie(default=None, alias="echosense_token"),
    token_query: Optional[str] = Query(default=None, alias="token"),
) -> Dict[str, Any]:
    raw_token = ""
    if x_echosense_token and x_echosense_token.strip():
        raw_token = x_echosense_token.strip()
    elif authorization and authorization.lower().startswith("bearer "):
        raw_token = authorization[7:].strip()
    elif token_query and token_query.strip():
        raw_token = token_query.strip()
    elif cookie_token and cookie_token.strip():
        raw_token = cookie_token.strip()

    if not raw_token:
        raise HTTPException(status_code=401, detail="Authentication required.")
    payload = decode_access_token(raw_token)
    if not payload:
        raise HTTPException(status_code=401, detail="Invalid or expired session token.")
    biz_id = int(payload["sub"])
    with db_session() as conn:
        row = conn.execute("SELECT * FROM businesses WHERE id = ?", (biz_id,)).fetchone()
        if not row:
            raise HTTPException(status_code=401, detail="Business account not found.")
        return _row_to_business(row)


def _next_ticket_code(conn: sqlite3.Connection) -> str:
    row = conn.execute("SELECT MAX(id) AS mx FROM conversations").fetchone()
    base = 1040 + (row["mx"] or 0) + 1
    while conn.execute("SELECT 1 FROM conversations WHERE ticket_code = ?", (f"ES-{base}",)).fetchone():
        base += 1
    return f"ES-{base}"


# ------------------------- Pydantic Schemas -------------------------

class RegisterRequest(BaseModel):
    business_name: str = Field(..., min_length=2, max_length=80)
    industry: str = Field(default="E-commerce", max_length=60)
    website_url: str = Field(default="", max_length=200)
    owner_name: str = Field(..., min_length=2, max_length=80)
    email: str = Field(..., min_length=4, max_length=120)
    password: str = Field(..., min_length=6, max_length=100)
    bot_name: Optional[str] = Field(default=None, max_length=60)
    bot_greeting: Optional[str] = Field(default=None, max_length=400)
    accent_color: str = Field(default="#173B34", max_length=20)


class LoginRequest(BaseModel):
    email: str
    password: str


class DemoLoginRequest(BaseModel):
    slug: str = "kora-home"


class AnalyzePreviewRequest(BaseModel):
    text: str = Field(..., min_length=2, max_length=3000)
    business_id: Optional[int] = None


class WidgetMessageRequest(BaseModel):
    business_key: str = Field(..., min_length=6)
    session_id: str = Field(..., min_length=3, max_length=120)
    message: str = Field(..., min_length=1, max_length=3000)
    customer_name: str = Field(default="Website Visitor", max_length=80)
    customer_email: str = Field(default="", max_length=120)
    channel: str = Field(default="embed_widget", max_length=40)


class BusinessSettingsUpdate(BaseModel):
    name: Optional[str] = Field(default=None, min_length=2, max_length=80)
    industry: Optional[str] = Field(default=None, max_length=60)
    website_url: Optional[str] = Field(default=None, max_length=200)
    bot_name: Optional[str] = Field(default=None, min_length=1, max_length=60)
    bot_subtitle: Optional[str] = Field(default=None, max_length=80)
    bot_greeting: Optional[str] = Field(default=None, min_length=2, max_length=400)
    accent_color: Optional[str] = Field(default=None, max_length=20)
    widget_position: Optional[str] = Field(default=None, pattern="^(bottom-right|bottom-left)$")
    placeholder_text: Optional[str] = Field(default=None, max_length=120)
    collect_order_id: Optional[bool] = None
    auto_followup: Optional[bool] = None


class RuleCreateRequest(BaseModel):
    name: str = Field(..., min_length=2, max_length=80)
    description: str = Field(default="", max_length=240)
    rule_type: str = Field(..., pattern="^(repeat_contact|delay_days|amount_threshold|keyword_match|negative_sentiment)$")
    threshold_value: Optional[float] = None
    keywords: List[str] = Field(default_factory=list)
    target_priority: str = Field(default="High", pattern="^(Medium|High|Critical)$")
    enabled: bool = True


class RuleUpdateRequest(BaseModel):
    name: Optional[str] = Field(default=None, min_length=2, max_length=80)
    description: Optional[str] = Field(default=None, max_length=240)
    threshold_value: Optional[float] = None
    keywords: Optional[List[str]] = None
    target_priority: Optional[str] = Field(default=None, pattern="^(Medium|High|Critical)$")
    enabled: Optional[bool] = None


class ReviewUpdateRequest(BaseModel):
    category: Optional[str] = None
    sentiment: Optional[str] = Field(default=None, pattern="^(Positive|Neutral|Negative)$")
    priority: Optional[str] = Field(default=None, pattern="^(Low|Medium|High|Critical)$")
    status: Optional[str] = Field(default=None, pattern="^(Open|In Review|Waiting on Customer|Escalated|Resolved|Closed)$")
    assignee: Optional[str] = None
    internal_notes: Optional[str] = None
    resolution_notes: Optional[str] = None
    human_verified: Optional[bool] = None
    override_reason: str = Field(default="", max_length=300)
    actor_name: Optional[str] = None


class StaffReplyRequest(BaseModel):
    content: str = Field(..., min_length=1, max_length=3000)
    sender_name: Optional[str] = None
    update_status: Optional[str] = Field(
        default=None,
        pattern="^(Open|In Review|Waiting on Customer|Escalated|Resolved|Closed)$",
    )


# ------------------------- Public & Utility Routes -------------------------

@app.get("/api/health")
def health() -> Dict[str, Any]:
    with db_session() as conn:
        biz_count = conn.execute("SELECT COUNT(*) FROM businesses").fetchone()[0]
        conv_count = conn.execute("SELECT COUNT(*) FROM conversations").fetchone()[0]
    return {
        "status": "ok",
        "service": "ECHOSENSE API",
        "businesses": biz_count,
        "conversations": conv_count,
        "engine": "echosense-nlp-v2",
    }


@app.get("/api/businesses/public")
def list_public_businesses() -> List[Dict[str, Any]]:
    """Lists demo businesses so visitors can explore multi-tenant isolation easily."""
    with db_session() as conn:
        rows = conn.execute(
            """
            SELECT b.*, (SELECT COUNT(*) FROM conversations c WHERE c.business_id = b.id) AS ticket_count,
                   (SELECT COUNT(*) FROM conversations c WHERE c.business_id = b.id AND c.status NOT IN ('Resolved','Closed')) AS open_count
            FROM businesses b
            ORDER BY b.is_demo DESC, b.id ASC
            """
        ).fetchall()
        result = []
        for r in rows:
            item = {
                "id": r["id"],
                "name": r["name"],
                "slug": r["slug"],
                "industry": r["industry"],
                "website_url": r["website_url"],
                "bot_name": r["bot_name"],
                "bot_subtitle": r["bot_subtitle"],
                "bot_greeting": r["bot_greeting"],
                "accent_color": r["accent_color"],
                "widget_position": r["widget_position"],
                "placeholder_text": r["placeholder_text"],
                "is_demo": bool(r["is_demo"]),
                "api_key": r["api_key"],
                "owner_name": r["owner_name"],
                "ticket_count": r["ticket_count"],
                "open_count": r["open_count"],
            }
            result.append(item)
        return result


@app.post("/api/analyze/preview")
def analyze_preview(req: AnalyzePreviewRequest) -> Dict[str, Any]:
    """Stateless live NLP inspection endpoint used on the Landing Page & NLP Lab."""
    rules = None
    biz_name = "our team"
    if req.business_id:
        with db_session() as conn:
            b = conn.execute("SELECT name FROM businesses WHERE id = ?", (req.business_id,)).fetchone()
            if b:
                biz_name = b["name"]
            r_rows = conn.execute(
                "SELECT * FROM urgency_rules WHERE business_id = ? ORDER BY id ASC",
                (req.business_id,),
            ).fetchall()
            if r_rows:
                rules = [_row_to_rule(r) for r in r_rows]
    return analyze_conversation(req.text.strip(), rules=rules, business_name=biz_name)


# ------------------------- Auth Routes -------------------------

@app.post("/api/auth/register")
def register_business(req: RegisterRequest, request: Request, response: Response) -> Dict[str, Any]:
    email = req.email.strip().lower()
    if "@" not in email or "." not in email:
        raise HTTPException(status_code=400, detail="Please enter a valid email address.")

    now = _now_iso()
    base_slug = _slugify(req.business_name)
    api_key = generate_api_key()
    pw_hash = hash_password(req.password)
    bot_name = (req.bot_name or f"{req.business_name.split()[0]} Assistant").strip()
    bot_greeting = (
        req.bot_greeting
        or f"Hi! Welcome to {req.business_name}. Describe your question or issue and our team will assist you right away."
    ).strip()

    with db_session() as conn:
        exists = conn.execute("SELECT 1 FROM businesses WHERE lower(owner_email) = ?", (email,)).fetchone()
        if exists:
            raise HTTPException(status_code=409, detail="An account with this email already exists.")

        slug = base_slug
        n = 2
        while conn.execute("SELECT 1 FROM businesses WHERE slug = ?", (slug,)).fetchone():
            slug = f"{base_slug}-{n}"
            n += 1

        cur = conn.execute(
            """
            INSERT INTO businesses (
                name, slug, industry, website_url, api_key, owner_name, owner_email,
                password_hash, bot_name, bot_subtitle, bot_greeting, accent_color,
                widget_position, placeholder_text, collect_order_id, auto_followup, is_demo, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'Usually replies in seconds', ?, ?, 'bottom-right', 'Describe your question or issue...', 1, 1, 0, ?)
            """,
            (
                req.business_name.strip(), slug, req.industry.strip(), req.website_url.strip(),
                api_key, req.owner_name.strip(), email, pw_hash, bot_name, bot_greeting,
                req.accent_color.strip() or "#173B34", now,
            ),
        )
        biz_id = cur.lastrowid

        parts = req.owner_name.strip().split()
        initials = "".join(p[0].upper() for p in parts[:2]) or "AD"
        conn.execute(
            "INSERT INTO staff_members (business_id, name, role, email, initials) VALUES (?, ?, 'Account Owner', ?, ?)",
            (biz_id, req.owner_name.strip(), email, initials),
        )

        for rule in default_urgency_rules():
            conn.execute(
                """
                INSERT INTO urgency_rules (
                    business_id, name, description, rule_type, threshold_value,
                    keywords_json, target_priority, enabled, created_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    biz_id, rule["name"], rule["description"], rule["rule_type"],
                    rule["threshold_value"], json.dumps(rule["keywords"]),
                    rule["target_priority"], 1 if rule["enabled"] else 0, now,
                ),
            )

        row = conn.execute("SELECT * FROM businesses WHERE id = ?", (biz_id,)).fetchone()
        staff = [dict(r) for r in conn.execute("SELECT * FROM staff_members WHERE business_id = ?", (biz_id,)).fetchall()]

    token = create_access_token(biz_id, email, req.owner_name.strip())
    _set_auth_cookie(response, request, token)
    return {"token": token, "business": _row_to_business(row), "staff": staff}


@app.post("/api/auth/login")
def login_business(req: LoginRequest, request: Request, response: Response) -> Dict[str, Any]:
    email = req.email.strip().lower()
    with db_session() as conn:
        row = conn.execute("SELECT * FROM businesses WHERE lower(owner_email) = ?", (email,)).fetchone()
        if not row or not verify_password(req.password, row["password_hash"]):
            raise HTTPException(status_code=401, detail="Invalid email or password.")
        staff = [dict(r) for r in conn.execute("SELECT * FROM staff_members WHERE business_id = ?", (row["id"],)).fetchall()]
    token = create_access_token(row["id"], row["owner_email"], row["owner_name"])
    _set_auth_cookie(response, request, token)
    return {"token": token, "business": _row_to_business(row), "staff": staff}


@app.post("/api/auth/demo-login")
def demo_login(req: DemoLoginRequest, request: Request, response: Response) -> Dict[str, Any]:
    """One-click demo workspace switcher for smooth academic & product demonstrations."""
    with db_session() as conn:
        row = conn.execute("SELECT * FROM businesses WHERE slug = ?", (req.slug,)).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Business workspace not found.")
        staff = [dict(r) for r in conn.execute("SELECT * FROM staff_members WHERE business_id = ?", (row["id"],)).fetchall()]
    token = create_access_token(row["id"], row["owner_email"], row["owner_name"])
    _set_auth_cookie(response, request, token)
    return {"token": token, "business": _row_to_business(row), "staff": staff}


@app.post("/api/auth/logout")
def logout_business(response: Response) -> Dict[str, bool]:
    response.delete_cookie(key="echosense_token", path="/")
    return {"ok": True}


@app.get("/api/auth/me")
def auth_me(biz: Dict[str, Any] = Depends(_get_current_business)) -> Dict[str, Any]:
    with db_session() as conn:
        staff = [dict(r) for r in conn.execute("SELECT * FROM staff_members WHERE business_id = ?", (biz["id"],)).fetchall()]
    return {"business": biz, "staff": staff}


# ------------------------- Real-Time SSE Stream -------------------------

@app.get("/api/stream/{business_id}")
async def sse_stream(
    business_id: int,
    request: Request,
    token: Optional[str] = Query(default=None),
    cookie_token: Optional[str] = Cookie(default=None, alias="echosense_token"),
):
    # Allow authenticated business or demo accounts for split-screen walkthrough
    with db_session() as conn:
        row = conn.execute("SELECT id, is_demo FROM businesses WHERE id = ?", (business_id,)).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Business not found.")
        if not row["is_demo"]:
            raw = (token or cookie_token or "").strip()
            payload = decode_access_token(raw)
            if not payload or int(payload["sub"]) != business_id:
                raise HTTPException(status_code=401, detail="Unauthorized stream subscription.")

    queue: asyncio.Queue = asyncio.Queue(maxsize=50)
    _sse_subscribers[business_id].add(queue)

    async def event_generator():
        try:
            yield f"data: {json.dumps({'type': 'connected', 'business_id': business_id})}\n\n"
            while True:
                if await request.is_disconnected():
                    break
                try:
                    data = await asyncio.wait_for(queue.get(), timeout=20.0)
                    yield f"data: {data}\n\n"
                except asyncio.TimeoutError:
                    yield ": keepalive\n\n"
        finally:
            _sse_subscribers[business_id].discard(queue)

    return StreamingResponse(
        event_generator(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no",
        },
    )


# ------------------------- Embeddable Widget Endpoints -------------------------

@app.get("/api/widget.js")
def serve_widget_js() -> Response:
    if not WIDGET_JS_PATH.exists():
        raise HTTPException(status_code=404, detail="widget.js missing")
    return Response(
        content=WIDGET_JS_PATH.read_text(encoding="utf-8"),
        media_type="application/javascript; charset=utf-8",
        headers={"Cache-Control": "no-cache"},
    )


@app.get("/api/widget/config")
def get_widget_config(key: str = Query(..., min_length=6)) -> Dict[str, Any]:
    with db_session() as conn:
        row = conn.execute("SELECT * FROM businesses WHERE api_key = ?", (key.strip(),)).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Unknown business API key.")
        return {
            "business_id": row["id"],
            "business_name": row["name"],
            "slug": row["slug"],
            "bot_name": row["bot_name"],
            "bot_subtitle": row["bot_subtitle"],
            "bot_greeting": row["bot_greeting"],
            "accent_color": row["accent_color"],
            "widget_position": row["widget_position"],
            "placeholder_text": row["placeholder_text"],
            "collect_order_id": bool(row["collect_order_id"]),
            "auto_followup": bool(row["auto_followup"]),
        }


@app.get("/api/widget/session/{session_id}")
def get_widget_session(session_id: str, key: str = Query(..., min_length=6)) -> Dict[str, Any]:
    with db_session() as conn:
        biz = conn.execute("SELECT id FROM businesses WHERE api_key = ?", (key.strip(),)).fetchone()
        if not biz:
            raise HTTPException(status_code=404, detail="Unknown business API key.")
        conv = conn.execute(
            "SELECT * FROM conversations WHERE business_id = ? AND session_id = ? ORDER BY id DESC LIMIT 1",
            (biz["id"], session_id),
        ).fetchone()
        if not conv:
            return {"conversation": None, "messages": []}
        msgs = [
            dict(m)
            for m in conn.execute(
                "SELECT id, sender, sender_name, content, created_at FROM messages WHERE conversation_id = ? ORDER BY id ASC",
                (conv["id"],),
            ).fetchall()
        ]
        return {
            "conversation": {
                "id": conv["id"],
                "ticket_code": conv["ticket_code"],
                "status": conv["status"],
                "priority": conv["priority"],
                "category": conv["category"],
                "human_verified": bool(conv["human_verified"]),
            },
            "messages": msgs,
        }


@app.post("/api/widget/message")
async def post_widget_message(req: WidgetMessageRequest) -> Dict[str, Any]:
    text = req.message.strip()
    if not text:
        raise HTTPException(status_code=400, detail="Message cannot be empty.")

    now = _now_iso()
    with db_session() as conn:
        biz = conn.execute("SELECT * FROM businesses WHERE api_key = ?", (req.business_key.strip(),)).fetchone()
        if not biz:
            raise HTTPException(status_code=404, detail="Invalid business embed key.")

        rules = [
            _row_to_rule(r)
            for r in conn.execute(
                "SELECT * FROM urgency_rules WHERE business_id = ? ORDER BY id ASC", (biz["id"],)
            ).fetchall()
        ]

        existing = conn.execute(
            "SELECT * FROM conversations WHERE business_id = ? AND session_id = ? ORDER BY id DESC LIMIT 1",
            (biz["id"], req.session_id),
        ).fetchone()

        is_new = existing is None
        if is_new:
            tcode = _next_ticket_code(conn)
            full_customer_text = text
            turn_count = 1
            analysis = analyze_conversation(full_customer_text, rules=rules, business_name=biz["name"])

            order_ref = analysis["entities"]["order_refs"][0] if analysis["entities"]["order_refs"] else ""
            cust_email = req.customer_email.strip() or (
                analysis["entities"]["emails"][0] if analysis["entities"]["emails"] else ""
            )

            ccur = conn.execute(
                """
                INSERT INTO conversations (
                    ticket_code, business_id, session_id, customer_name, customer_email,
                    channel, order_ref, status, assignee, is_complaint, intent,
                    ai_category, ai_secondary_category, ai_category_confidence, ai_category_scores_json,
                    ai_sentiment, ai_sentiment_score, ai_frustration_detected, ai_sentiment_label,
                    ai_priority, ai_priority_label, ai_summary, ai_next_step, ai_draft_reply,
                    ai_keywords_json, ai_entities_json, ai_matched_rules_json, ai_tokens_json,
                    analysis_engine, analysis_ms,
                    category, sentiment, priority, human_verified, verified_by, verified_at,
                    internal_notes, resolution_notes, resolved_at, created_at, updated_at
                ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
                """,
                (
                    tcode, biz["id"], req.session_id, req.customer_name.strip() or "Website Visitor",
                    cust_email, req.channel, order_ref, "Open", "",
                    1 if analysis["is_complaint"] else 0, analysis["intent"],
                    analysis["category"], analysis["secondary_category"],
                    analysis["category_confidence"], json.dumps(analysis["category_scores"]),
                    analysis["sentiment"], analysis["sentiment_score"],
                    1 if analysis["frustration_detected"] else 0, analysis["sentiment_label"],
                    analysis["priority"], analysis["priority_label"],
                    analysis["summary"], analysis["next_step"], analysis["draft_reply"],
                    json.dumps(analysis["keywords"]), json.dumps(analysis["entities"]),
                    json.dumps(analysis["matched_rules"]), json.dumps(analysis["token_highlights"]),
                    analysis["analysis_engine"], analysis["analysis_ms"],
                    analysis["category"], analysis["sentiment"], analysis["priority"],
                    0, "", "", "", "", "", now, now,
                ),
            )
            conv_id = ccur.lastrowid

            # Store initial bot greeting so transcript shows full context
            conn.execute(
                "INSERT INTO messages (conversation_id, sender, sender_name, content, created_at) VALUES (?, 'bot', ?, ?, ?)",
                (conv_id, biz["bot_name"], biz["bot_greeting"], now),
            )
            conn.execute(
                "INSERT INTO messages (conversation_id, sender, sender_name, content, created_at) VALUES (?, 'customer', ?, ?, ?)",
                (conv_id, req.customer_name.strip() or "Website Visitor", text, now),
            )

            bot_reply = generate_bot_reply(
                text, full_customer_text, turn_count, tcode,
                {"category": analysis["category"], "primary_category": analysis["primary_category"], "is_complaint": analysis["is_complaint"]},
                {"sentiment": analysis["sentiment"]},
                {"priority": analysis["priority"]},
                analysis["entities"],
                collect_order_id=bool(biz["collect_order_id"]),
                auto_followup=bool(biz["auto_followup"]),
                bot_name=biz["bot_name"],
            )
            conn.execute(
                "INSERT INTO messages (conversation_id, sender, sender_name, content, created_at) VALUES (?, 'bot', ?, ?, ?)",
                (conv_id, biz["bot_name"], bot_reply, now),
            )

            conn.execute(
                """
                INSERT INTO audit_logs (conversation_id, business_id, actor, action, field_name, old_value, new_value, reason, created_at)
                VALUES (?, ?, 'ECHOSENSE NLP', 'ai_analyzed', 'classification', '', ?, ?, ?)
                """,
                (
                    conv_id, biz["id"],
                    f"{analysis['category']} · {analysis['sentiment']} · {analysis['priority']}",
                    f"Initial turn analyzed in {analysis['analysis_ms']} ms ({len(analysis['matched_rules'])} rule(s) matched).",
                    now,
                ),
            )
        else:
            conv_id = existing["id"]
            tcode = existing["ticket_code"]
            conn.execute(
                "INSERT INTO messages (conversation_id, sender, sender_name, content, created_at) VALUES (?, 'customer', ?, ?, ?)",
                (conv_id, existing["customer_name"], text, now),
            )
            prev_cust_msgs = [
                r["content"]
                for r in conn.execute(
                    "SELECT content FROM messages WHERE conversation_id = ? AND sender = 'customer' ORDER BY id ASC",
                    (conv_id,),
                ).fetchall()
            ]
            turn_count = len(prev_cust_msgs)
            full_customer_text = "\n".join(prev_cust_msgs)
            analysis = analyze_conversation(full_customer_text, rules=rules, business_name=biz["name"])

            order_ref = existing["order_ref"] or (
                analysis["entities"]["order_refs"][0] if analysis["entities"]["order_refs"] else ""
            )
            cust_email = existing["customer_email"] or req.customer_email.strip() or (
                analysis["entities"]["emails"][0] if analysis["entities"]["emails"] else ""
            )

            # Respect human overrides if staff already verified this conversation
            eff_cat = existing["category"] if existing["human_verified"] else analysis["category"]
            eff_sent = existing["sentiment"] if existing["human_verified"] else analysis["sentiment"]
            eff_prio = existing["priority"] if existing["human_verified"] else analysis["priority"]
            new_status = "Open" if existing["status"] == "Waiting on Customer" else existing["status"]

            conn.execute(
                """
                UPDATE conversations SET
                    order_ref = ?, customer_email = ?, status = ?,
                    is_complaint = ?, intent = ?,
                    ai_category = ?, ai_secondary_category = ?, ai_category_confidence = ?,
                    ai_category_scores_json = ?, ai_sentiment = ?, ai_sentiment_score = ?,
                    ai_frustration_detected = ?, ai_sentiment_label = ?,
                    ai_priority = ?, ai_priority_label = ?, ai_summary = ?,
                    ai_next_step = ?, ai_draft_reply = ?, ai_keywords_json = ?,
                    ai_entities_json = ?, ai_matched_rules_json = ?, ai_tokens_json = ?,
                    analysis_engine = ?, analysis_ms = ?,
                    category = ?, sentiment = ?, priority = ?, updated_at = ?
                WHERE id = ?
                """,
                (
                    order_ref, cust_email, new_status,
                    1 if analysis["is_complaint"] else 0, analysis["intent"],
                    analysis["category"], analysis["secondary_category"],
                    analysis["category_confidence"], json.dumps(analysis["category_scores"]),
                    analysis["sentiment"], analysis["sentiment_score"],
                    1 if analysis["frustration_detected"] else 0, analysis["sentiment_label"],
                    analysis["priority"], analysis["priority_label"],
                    analysis["summary"], analysis["next_step"], analysis["draft_reply"],
                    json.dumps(analysis["keywords"]), json.dumps(analysis["entities"]),
                    json.dumps(analysis["matched_rules"]), json.dumps(analysis["token_highlights"]),
                    analysis["analysis_engine"], analysis["analysis_ms"],
                    eff_cat, eff_sent, eff_prio, now, conv_id,
                ),
            )

            bot_reply = generate_bot_reply(
                text, full_customer_text, turn_count, tcode,
                {"category": analysis["category"], "primary_category": analysis["primary_category"], "is_complaint": analysis["is_complaint"]},
                {"sentiment": analysis["sentiment"]},
                {"priority": analysis["priority"]},
                analysis["entities"],
                collect_order_id=bool(biz["collect_order_id"]),
                auto_followup=bool(biz["auto_followup"]),
                bot_name=biz["bot_name"],
            )
            conn.execute(
                "INSERT INTO messages (conversation_id, sender, sender_name, content, created_at) VALUES (?, 'bot', ?, ?, ?)",
                (conv_id, biz["bot_name"], bot_reply, now),
            )
            conn.execute(
                """
                INSERT INTO audit_logs (conversation_id, business_id, actor, action, field_name, old_value, new_value, reason, created_at)
                VALUES (?, ?, 'ECHOSENSE NLP', 'ai_analyzed', 're-analysis', '', ?, ?, ?)
                """,
                (
                    conv_id, biz["id"],
                    f"{analysis['category']} · {analysis['sentiment']} · {analysis['priority']}",
                    f"Re-analyzed after customer turn #{turn_count} ({analysis['analysis_ms']} ms).",
                    now,
                ),
            )

        conv_row = conn.execute("SELECT * FROM conversations WHERE id = ?", (conv_id,)).fetchone()
        msgs = [
            dict(m)
            for m in conn.execute(
                "SELECT id, sender, sender_name, content, created_at FROM messages WHERE conversation_id = ? ORDER BY id ASC",
                (conv_id,),
            ).fetchall()
        ]
        conv_dict = _row_to_conversation(conv_row, msg_count=len(msgs))

    await broadcast_event(
        biz["id"],
        "conversation_created" if is_new else "conversation_updated",
        {"conversation": conv_dict, "is_new": is_new},
    )

    return {
        "is_new": is_new,
        "conversation": conv_dict,
        "messages": msgs,
        "analysis": analysis,
        "bot_reply": bot_reply,
    }


@app.get("/api/sample-site/{slug}", response_class=HTMLResponse)
def standalone_sample_site(slug: str) -> HTMLResponse:
    """
    A genuine plain HTML external website embedding ECHOSENSE via ONE <script> tag.
    Great for live ETP demonstration (View Page Source shows the exact snippet!).
    """
    with db_session() as conn:
        biz = conn.execute("SELECT * FROM businesses WHERE slug = ?", (slug,)).fetchone()
        if not biz:
            biz = conn.execute("SELECT * FROM businesses ORDER BY id ASC LIMIT 1").fetchone()
        if not biz:
            raise HTTPException(status_code=404, detail="No business found.")

    name = html_lib.escape(biz["name"])
    industry = html_lib.escape(biz["industry"])
    api_key = html_lib.escape(biz["api_key"])
    accent = html_lib.escape(biz["accent_color"])

    snippet_escaped = html_lib.escape(
        f'<script src="/api/widget.js" data-business-key="{biz["api_key"]}"></script>'
    )

    page_html = f"""<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>{name} — Standalone Website with ECHOSENSE Embed</title>
  <style>
    * {{ box-sizing: border-box; margin: 0; padding: 0; }}
    body {{ font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; background: #F7F5F0; color: #1A1C1E; line-height: 1.6; }}
    .demo-banner {{ background: #14171A; color: #ECEAE4; font-size: 12.5px; padding: 10px 24px; display: flex; justify-content: space-between; align-items: center; gap: 16px; flex-wrap: wrap; }}
    .demo-banner code {{ background: rgba(255,255,255,0.1); padding: 2px 7px; border-radius: 4px; font-family: ui-monospace, SFMono-Regular, monospace; font-size: 11.5px; color: #D7EFE4; }}
    .demo-banner a {{ color: #fff; text-decoration: underline; font-weight: 500; }}
    header {{ max-width: 1080px; margin: 0 auto; padding: 24px; display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid #E2DED5; }}
    .brand {{ font-size: 20px; font-weight: 700; letter-spacing: -0.02em; color: {accent}; }}
    nav {{ display: flex; gap: 24px; font-size: 14px; color: #54595F; }}
    .hero {{ max-width: 1080px; margin: 48px auto; padding: 0 24px; display: grid; grid-template-columns: 1.1fr 0.9fr; gap: 40px; align-items: center; }}
    @media (max-width: 780px) {{ .hero {{ grid-template-columns: 1fr; }} }}
    h1 {{ font-size: 40px; line-height: 1.12; letter-spacing: -0.03em; margin-bottom: 16px; font-weight: 600; }}
    .lead {{ font-size: 16px; color: #50565B; margin-bottom: 24px; }}
    .pill {{ display: inline-block; font-size: 12px; letter-spacing: 0.06em; text-transform: uppercase; color: {accent}; border: 1px solid #D5D0C5; padding: 4px 10px; border-radius: 4px; margin-bottom: 14px; background: #fff; }}
    .card-grid {{ max-width: 1080px; margin: 40px auto 80px; padding: 0 24px; display: grid; grid-template-columns: repeat(3, 1fr); gap: 20px; }}
    @media (max-width: 780px) {{ .card-grid {{ grid-template-columns: 1fr; }} }}
    .card {{ background: #fff; border: 1px solid #E2DED5; border-radius: 10px; overflow: hidden; }}
    .card img {{ width: 100%; height: 220px; object-fit: cover; display: block; background: #EAE6DC; }}
    .card-body {{ padding: 16px; }}
    .card-title {{ font-weight: 600; font-size: 15px; margin-bottom: 4px; }}
    .card-meta {{ font-size: 13px; color: #666B70; display: flex; justify-content: space-between; }}
    .source-box {{ max-width: 1080px; margin: 0 auto 90px; padding: 0 24px; }}
    .source-inner {{ background: #fff; border: 1px solid #DFDBD2; border-radius: 10px; padding: 20px 24px; }}
    .source-inner h3 {{ font-size: 14px; text-transform: uppercase; letter-spacing: 0.05em; color: #595E64; margin-bottom: 10px; }}
    pre {{ background: #171A1D; color: #E8F3EE; padding: 14px 16px; border-radius: 8px; overflow-x: auto; font-size: 12.5px; font-family: ui-monospace, SFMono-Regular, monospace; }}
    .hero-img {{ width: 100%; border-radius: 12px; border: 1px solid #DFDBD2; display: block; object-fit: cover; max-height: 360px; }}
    .note {{ font-size: 13px; color: #565B61; margin-top: 10px; }}
  </style>
</head>
<body>
  <div class="demo-banner">
    <span><strong>Plain HTML Embed Verification</strong> — This standalone HTML page loads the real <code>widget.js</code> script (zero React code).</span>
    <a href="/dashboard/embed">← Back to ECHOSENSE Dashboard</a>
  </div>
  <header>
    <div class="brand">{name}</div>
    <nav>
      <span>Catalog</span>
      <span>Track Order</span>
      <span>Returns</span>
      <span>Help</span>
    </nav>
  </header>
  <section class="hero">
    <div>
      <span class="pill">{industry}</span>
      <h1>Everyday objects, made with quiet care.</h1>
      <p class="lead">This external host page demonstrates Step 2 &amp; Step 3 of the ECHOSENSE workflow: pasting a single JavaScript embed snippet puts a live, business-specific support widget on any existing website.</p>
      <p class="note">Open the floating chat button in the corner and send a complaint — then check the <strong>{name}</strong> inbox in your ECHOSENSE dashboard to see it arrive live with AI analysis.</p>
    </div>
    <img class="hero-img" src="/images/kora-hero.jpg" alt="{name} showcase" />
  </section>
  <section class="card-grid">
    <div class="card">
      <img src="/images/kora-vase.jpg" alt="Speckled Stoneware Pitcher" />
      <div class="card-body">
        <div class="card-title">Speckled Stoneware Pitcher</div>
        <div class="card-meta"><span>Oatmeal glaze</span><strong>$84</strong></div>
      </div>
    </div>
    <div class="card">
      <img src="/images/kora-mug-set.jpg" alt="Terracotta-Base Mug Duo" />
      <div class="card-body">
        <div class="card-title">Terracotta-Base Mug Duo</div>
        <div class="card-meta"><span>Set of 2 + linen</span><strong>$48</strong></div>
      </div>
    </div>
    <div class="card">
      <img src="/images/kora-bowl.jpg" alt="Low Moss Serving Bowl" />
      <div class="card-body">
        <div class="card-title">Low Moss Serving Bowl</div>
        <div class="card-meta"><span>Wheel-thrown 28cm</span><strong>$92</strong></div>
      </div>
    </div>
  </section>
  <section class="source-box">
    <div class="source-inner">
      <h3>Active embed code inside this HTML document (inspect with View Page Source)</h3>
      <pre>{snippet_escaped}</pre>
      <p class="note">Isolated inside a Shadow DOM container so styles never clash with the host website. Replies sent by staff in the dashboard stream back into this widget automatically.</p>
    </div>
  </section>

  <!-- ECHOSENSE Business-Specific Embed Snippet -->
  <script src="/api/widget.js" data-business-key="{api_key}" data-channel="standalone_html" data-auto-open="true"></script>
</body>
</html>"""
    return HTMLResponse(content=page_html)


# ------------------------- Authenticated Business Routes -------------------------

@app.get("/api/business/settings")
def get_business_settings(biz: Dict[str, Any] = Depends(_get_current_business)) -> Dict[str, Any]:
    with db_session() as conn:
        staff = [dict(r) for r in conn.execute("SELECT * FROM staff_members WHERE business_id = ?", (biz["id"],)).fetchall()]
    return {"business": biz, "staff": staff}


@app.patch("/api/business/settings")
def update_business_settings(
    req: BusinessSettingsUpdate,
    biz: Dict[str, Any] = Depends(_get_current_business),
) -> Dict[str, Any]:
    updates: Dict[str, Any] = {}
    for field in [
        "name", "industry", "website_url", "bot_name", "bot_subtitle",
        "bot_greeting", "accent_color", "widget_position", "placeholder_text",
    ]:
        val = getattr(req, field)
        if val is not None:
            updates[field] = val.strip()
    if req.collect_order_id is not None:
        updates["collect_order_id"] = 1 if req.collect_order_id else 0
    if req.auto_followup is not None:
        updates["auto_followup"] = 1 if req.auto_followup else 0

    if not updates:
        return {"business": biz}

    set_clause = ", ".join(f"{k} = ?" for k in updates.keys())
    params = list(updates.values()) + [biz["id"]]
    with db_session() as conn:
        conn.execute(f"UPDATE businesses SET {set_clause} WHERE id = ?", params)
        row = conn.execute("SELECT * FROM businesses WHERE id = ?", (biz["id"],)).fetchone()
    return {"business": _row_to_business(row)}


@app.post("/api/business/regenerate-key")
def regenerate_api_key(biz: Dict[str, Any] = Depends(_get_current_business)) -> Dict[str, Any]:
    new_key = generate_api_key()
    with db_session() as conn:
        conn.execute("UPDATE businesses SET api_key = ? WHERE id = ?", (new_key, biz["id"]))
        row = conn.execute("SELECT * FROM businesses WHERE id = ?", (biz["id"],)).fetchone()
    return {"business": _row_to_business(row)}


# ------------------------- Configurable Urgency Rules -------------------------

@app.get("/api/rules")
def list_rules(biz: Dict[str, Any] = Depends(_get_current_business)) -> List[Dict[str, Any]]:
    with db_session() as conn:
        rows = conn.execute(
            "SELECT * FROM urgency_rules WHERE business_id = ? ORDER BY id ASC",
            (biz["id"],),
        ).fetchall()
    return [_row_to_rule(r) for r in rows]


@app.post("/api/rules")
def create_rule(req: RuleCreateRequest, biz: Dict[str, Any] = Depends(_get_current_business)) -> Dict[str, Any]:
    clean_kws = [k.strip().lower() for k in req.keywords if k.strip()]
    with db_session() as conn:
        cur = conn.execute(
            """
            INSERT INTO urgency_rules (
                business_id, name, description, rule_type, threshold_value,
                keywords_json, target_priority, enabled, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                biz["id"], req.name.strip(), req.description.strip(), req.rule_type,
                req.threshold_value, json.dumps(clean_kws), req.target_priority,
                1 if req.enabled else 0, _now_iso(),
            ),
        )
        row = conn.execute("SELECT * FROM urgency_rules WHERE id = ?", (cur.lastrowid,)).fetchone()
    return _row_to_rule(row)


@app.patch("/api/rules/{rule_id}")
def update_rule(
    rule_id: int,
    req: RuleUpdateRequest,
    biz: Dict[str, Any] = Depends(_get_current_business),
) -> Dict[str, Any]:
    with db_session() as conn:
        row = conn.execute(
            "SELECT * FROM urgency_rules WHERE id = ? AND business_id = ?",
            (rule_id, biz["id"]),
        ).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Rule not found.")

        updates: Dict[str, Any] = {}
        if req.name is not None:
            updates["name"] = req.name.strip()
        if req.description is not None:
            updates["description"] = req.description.strip()
        if req.threshold_value is not None:
            updates["threshold_value"] = req.threshold_value
        if req.keywords is not None:
            updates["keywords_json"] = json.dumps([k.strip().lower() for k in req.keywords if k.strip()])
        if req.target_priority is not None:
            updates["target_priority"] = req.target_priority
        if req.enabled is not None:
            updates["enabled"] = 1 if req.enabled else 0

        if updates:
            set_clause = ", ".join(f"{k} = ?" for k in updates.keys())
            conn.execute(
                f"UPDATE urgency_rules SET {set_clause} WHERE id = ? AND business_id = ?",
                list(updates.values()) + [rule_id, biz["id"]],
            )
            row = conn.execute("SELECT * FROM urgency_rules WHERE id = ?", (rule_id,)).fetchone()
    return _row_to_rule(row)


@app.delete("/api/rules/{rule_id}")
def delete_rule(rule_id: int, biz: Dict[str, Any] = Depends(_get_current_business)) -> Dict[str, Any]:
    with db_session() as conn:
        cur = conn.execute(
            "DELETE FROM urgency_rules WHERE id = ? AND business_id = ?",
            (rule_id, biz["id"]),
        )
        if cur.rowcount == 0:
            raise HTTPException(status_code=404, detail="Rule not found.")
    return {"deleted": True, "id": rule_id}


# ------------------------- Conversations & Human Review -------------------------

@app.get("/api/conversations")
def list_conversations(
    status: Optional[str] = Query(default=None),
    priority: Optional[str] = Query(default=None),
    sentiment: Optional[str] = Query(default=None),
    category: Optional[str] = Query(default=None),
    verified: Optional[str] = Query(default=None),  # all | verified | unverified
    search: Optional[str] = Query(default=None),
    sort: str = Query(default="newest"),  # newest | priority | sentiment
    limit: int = Query(default=100, ge=1, le=500),
    biz: Dict[str, Any] = Depends(_get_current_business),
) -> Dict[str, Any]:
    clauses = ["c.business_id = ?"]
    params: List[Any] = [biz["id"]]

    if status and status != "All":
        if status == "Active":
            clauses.append("c.status NOT IN ('Resolved', 'Closed')")
        else:
            clauses.append("c.status = ?")
            params.append(status)
    if priority and priority != "All":
        clauses.append("c.priority = ?")
        params.append(priority)
    if sentiment and sentiment != "All":
        clauses.append("c.sentiment = ?")
        params.append(sentiment)
    if category and category != "All":
        clauses.append("c.category LIKE ?")
        params.append(f"%{category}%")
    if verified == "verified":
        clauses.append("c.human_verified = 1")
    elif verified == "unverified":
        clauses.append("c.human_verified = 0")
    if search and search.strip():
        q = f"%{search.strip()}%"
        clauses.append(
            "(c.ticket_code LIKE ? OR c.customer_name LIKE ? OR c.order_ref LIKE ? OR c.ai_summary LIKE ? OR c.category LIKE ? OR c.ai_keywords_json LIKE ?)"
        )
        params.extend([q, q, q, q, q, q])

    order_sql = "c.created_at DESC, c.id DESC"
    if sort == "priority":
        order_sql = (
            "CASE c.priority WHEN 'Critical' THEN 0 WHEN 'High' THEN 1 WHEN 'Medium' THEN 2 ELSE 3 END ASC, "
            "c.created_at DESC"
        )
    elif sort == "sentiment":
        order_sql = "c.ai_sentiment_score ASC, c.created_at DESC"

    where_sql = " AND ".join(clauses)
    with db_session() as conn:
        rows = conn.execute(
            f"""
            SELECT c.*, (SELECT COUNT(*) FROM messages m WHERE m.conversation_id = c.id) AS msg_count
            FROM conversations c
            WHERE {where_sql}
            ORDER BY {order_sql}
            LIMIT ?
            """,
            params + [limit],
        ).fetchall()

        total_all = conn.execute(
            "SELECT COUNT(*) FROM conversations WHERE business_id = ?",
            (biz["id"],),
        ).fetchone()[0]

    items = [_row_to_conversation(r, msg_count=r["msg_count"]) for r in rows]
    return {"items": items, "count": len(items), "total_all": total_all}


@app.get("/api/conversations/export/csv")
def export_conversations_csv(biz: Dict[str, Any] = Depends(_get_current_business)) -> Response:
    with db_session() as conn:
        rows = conn.execute(
            "SELECT * FROM conversations WHERE business_id = ? ORDER BY created_at DESC",
            (biz["id"],),
        ).fetchall()

    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow([
        "Ticket Code", "Created At", "Customer Name", "Email", "Order Ref", "Channel",
        "Status", "Assignee", "Effective Category", "AI Category", "Effective Sentiment",
        "AI Sentiment", "Sentiment Score", "Frustration Detected", "Effective Priority",
        "AI Priority", "Human Verified", "Verified By", "AI Summary", "Suggested Next Step",
        "Resolution Notes",
    ])
    for r in rows:
        writer.writerow([
            r["ticket_code"], r["created_at"], r["customer_name"], r["customer_email"],
            r["order_ref"], r["channel"], r["status"], r["assignee"],
            r["category"], r["ai_category"], r["sentiment"], r["ai_sentiment"],
            r["ai_sentiment_score"], "Yes" if r["ai_frustration_detected"] else "No",
            r["priority"], r["ai_priority"], "Yes" if r["human_verified"] else "No",
            r["verified_by"], r["ai_summary"], r["ai_next_step"], r["resolution_notes"],
        ])

    filename = f"echosense-{biz['slug']}-complaints.csv"
    return Response(
        content=buf.getvalue(),
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@app.get("/api/conversations/{conv_id}")
def get_conversation_detail(
    conv_id: int,
    biz: Dict[str, Any] = Depends(_get_current_business),
) -> Dict[str, Any]:
    with db_session() as conn:
        row = conn.execute(
            "SELECT * FROM conversations WHERE id = ? AND business_id = ?",
            (conv_id, biz["id"]),
        ).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Conversation not found.")
        msgs = [
            dict(m)
            for m in conn.execute(
                "SELECT id, sender, sender_name, content, created_at FROM messages WHERE conversation_id = ? ORDER BY id ASC",
                (conv_id,),
            ).fetchall()
        ]
        audits = [
            dict(a)
            for a in conn.execute(
                "SELECT * FROM audit_logs WHERE conversation_id = ? ORDER BY id DESC",
                (conv_id,),
            ).fetchall()
        ]
    return {
        "conversation": _row_to_conversation(row, msg_count=len(msgs)),
        "messages": msgs,
        "audit_logs": audits,
    }


@app.patch("/api/conversations/{conv_id}/review")
async def review_conversation(
    conv_id: int,
    req: ReviewUpdateRequest,
    biz: Dict[str, Any] = Depends(_get_current_business),
) -> Dict[str, Any]:
    """Human-in-the-loop review: verify or override AI suggestions with full audit logging."""
    now = _now_iso()
    actor = (req.actor_name or biz["owner_name"]).strip()
    reason = req.override_reason.strip()

    with db_session() as conn:
        row = conn.execute(
            "SELECT * FROM conversations WHERE id = ? AND business_id = ?",
            (conv_id, biz["id"]),
        ).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Conversation not found.")

        updates: Dict[str, Any] = {"updated_at": now}
        logs: List[tuple] = []

        for field in ("category", "sentiment", "priority"):
            new_val = getattr(req, field)
            if new_val is not None and new_val != row[field]:
                updates[field] = new_val
                logs.append((conv_id, biz["id"], actor, "human_override", field, row[field], new_val, reason, now))

        if req.status is not None and req.status != row["status"]:
            updates["status"] = req.status
            if req.status in {"Resolved", "Closed"} and not row["resolved_at"]:
                updates["resolved_at"] = now
            elif req.status not in {"Resolved", "Closed"}:
                updates["resolved_at"] = ""
            logs.append((conv_id, biz["id"], actor, "status_change", "status", row["status"], req.status, reason, now))

        if req.assignee is not None and req.assignee != row["assignee"]:
            updates["assignee"] = req.assignee.strip()
            logs.append((conv_id, biz["id"], actor, "status_change", "assignee", row["assignee"] or "Unassigned", req.assignee.strip() or "Unassigned", "", now))

        if req.internal_notes is not None and req.internal_notes != row["internal_notes"]:
            updates["internal_notes"] = req.internal_notes
            if req.internal_notes.strip():
                logs.append((conv_id, biz["id"], actor, "note_added", "internal_notes", "", "Updated internal notes", "", now))

        if req.resolution_notes is not None and req.resolution_notes != row["resolution_notes"]:
            updates["resolution_notes"] = req.resolution_notes
            if req.resolution_notes.strip():
                logs.append((conv_id, biz["id"], actor, "resolution_saved", "resolution_notes", "", req.resolution_notes.strip()[:140], "", now))

        mark_verified = req.human_verified
        if mark_verified is None and any(l[3] == "human_override" for l in logs):
            mark_verified = True

        if mark_verified is True and not row["human_verified"]:
            updates["human_verified"] = 1
            updates["verified_by"] = actor
            updates["verified_at"] = now
            logs.append((conv_id, biz["id"], actor, "human_verified", "verification", "AI Suggested", "Human Verified", reason or "Approved after staff review.", now))
        elif mark_verified is False and row["human_verified"]:
            updates["human_verified"] = 0
            updates["verified_by"] = ""
            updates["verified_at"] = ""

        set_clause = ", ".join(f"{k} = ?" for k in updates.keys())
        conn.execute(
            f"UPDATE conversations SET {set_clause} WHERE id = ? AND business_id = ?",
            list(updates.values()) + [conv_id, biz["id"]],
        )
        for lg in logs:
            conn.execute(
                """
                INSERT INTO audit_logs (conversation_id, business_id, actor, action, field_name, old_value, new_value, reason, created_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                lg,
            )

        updated = conn.execute("SELECT * FROM conversations WHERE id = ?", (conv_id,)).fetchone()
        msgs = [
            dict(m)
            for m in conn.execute(
                "SELECT id, sender, sender_name, content, created_at FROM messages WHERE conversation_id = ? ORDER BY id ASC",
                (conv_id,),
            ).fetchall()
        ]
        audits = [
            dict(a)
            for a in conn.execute(
                "SELECT * FROM audit_logs WHERE conversation_id = ? ORDER BY id DESC",
                (conv_id,),
            ).fetchall()
        ]
        conv_dict = _row_to_conversation(updated, msg_count=len(msgs))

    await broadcast_event(biz["id"], "conversation_reviewed", {"conversation": conv_dict})
    return {"conversation": conv_dict, "messages": msgs, "audit_logs": audits}


@app.post("/api/conversations/{conv_id}/reply")
async def send_staff_reply(
    conv_id: int,
    req: StaffReplyRequest,
    biz: Dict[str, Any] = Depends(_get_current_business),
) -> Dict[str, Any]:
    """Sends a human staff reply into the transcript (syncs live to the customer widget!)."""
    now = _now_iso()
    sender = (req.sender_name or biz["owner_name"]).strip()
    content = req.content.strip()

    with db_session() as conn:
        row = conn.execute(
            "SELECT * FROM conversations WHERE id = ? AND business_id = ?",
            (conv_id, biz["id"]),
        ).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Conversation not found.")

        conn.execute(
            "INSERT INTO messages (conversation_id, sender, sender_name, content, created_at) VALUES (?, 'staff', ?, ?, ?)",
            (conv_id, sender, content, now),
        )
        new_status = req.update_status or ("In Review" if row["status"] == "Open" else row["status"])
        resolved_at = now if new_status in {"Resolved", "Closed"} and not row["resolved_at"] else row["resolved_at"]

        conn.execute(
            "UPDATE conversations SET status = ?, assignee = CASE WHEN assignee = '' THEN ? ELSE assignee END, resolved_at = ?, updated_at = ? WHERE id = ?",
            (new_status, sender, resolved_at, now, conv_id),
        )
        conn.execute(
            """
            INSERT INTO audit_logs (conversation_id, business_id, actor, action, field_name, old_value, new_value, reason, created_at)
            VALUES (?, ?, ?, 'staff_reply', 'message', '', ?, '', ?)
            """,
            (conv_id, biz["id"], sender, content[:120], now),
        )

        updated = conn.execute("SELECT * FROM conversations WHERE id = ?", (conv_id,)).fetchone()
        msgs = [
            dict(m)
            for m in conn.execute(
                "SELECT id, sender, sender_name, content, created_at FROM messages WHERE conversation_id = ? ORDER BY id ASC",
                (conv_id,),
            ).fetchall()
        ]
        audits = [
            dict(a)
            for a in conn.execute(
                "SELECT * FROM audit_logs WHERE conversation_id = ? ORDER BY id DESC",
                (conv_id,),
            ).fetchall()
        ]
        conv_dict = _row_to_conversation(updated, msg_count=len(msgs))

    await broadcast_event(biz["id"], "staff_replied", {"conversation": conv_dict, "messages": msgs})
    return {"conversation": conv_dict, "messages": msgs, "audit_logs": audits}


@app.delete("/api/conversations/{conv_id}")
async def delete_conversation(
    conv_id: int,
    biz: Dict[str, Any] = Depends(_get_current_business),
) -> Dict[str, Any]:
    with db_session() as conn:
        cur = conn.execute(
            "DELETE FROM conversations WHERE id = ? AND business_id = ?",
            (conv_id, biz["id"]),
        )
        if cur.rowcount == 0:
            raise HTTPException(status_code=404, detail="Conversation not found.")
    await broadcast_event(biz["id"], "conversation_deleted", {"id": conv_id})
    return {"deleted": True, "id": conv_id}


# ------------------------- Analytics & Recurring Issues -------------------------

@app.get("/api/analytics/overview")
def analytics_overview(biz: Dict[str, Any] = Depends(_get_current_business)) -> Dict[str, Any]:
    with db_session() as conn:
        rows = conn.execute(
            "SELECT * FROM conversations WHERE business_id = ? ORDER BY created_at DESC",
            (biz["id"],),
        ).fetchall()
        override_logs = [
            dict(a)
            for a in conn.execute(
                """
                SELECT a.*, c.ticket_code
                FROM audit_logs a
                JOIN conversations c ON c.id = a.conversation_id
                WHERE a.business_id = ? AND a.action = 'human_override'
                ORDER BY a.id DESC
                LIMIT 15
                """,
                (biz["id"],),
            ).fetchall()
        ]

    total = len(rows)
    open_active = sum(1 for r in rows if r["status"] not in {"Resolved", "Closed"})
    urgent_open = sum(1 for r in rows if r["priority"] in {"High", "Critical"} and r["status"] not in {"Resolved", "Closed"})
    urgent_total = sum(1 for r in rows if r["priority"] in {"High", "Critical"})
    negative_total = sum(1 for r in rows if r["sentiment"] == "Negative")
    frustrated_total = sum(1 for r in rows if r["ai_frustration_detected"])
    verified_total = sum(1 for r in rows if r["human_verified"])
    complaints_total = sum(1 for r in rows if r["is_complaint"])
    resolved_total = sum(1 for r in rows if r["status"] in {"Resolved", "Closed"})

    # Average resolution time (hours)
    res_hours: List[float] = []
    for r in rows:
        if r["resolved_at"] and r["created_at"]:
            try:
                t1 = datetime.fromisoformat(r["created_at"].replace("Z", "+00:00"))
                t2 = datetime.fromisoformat(r["resolved_at"].replace("Z", "+00:00"))
                diff = max(0.1, (t2 - t1).total_seconds() / 3600.0)
                res_hours.append(diff)
            except Exception:
                pass
    avg_resolution_hours = round(sum(res_hours) / len(res_hours), 1) if res_hours else 0.0

    # AI vs Human Agreement on verified conversations
    agreed = 0
    for r in rows:
        if r["human_verified"]:
            if r["category"] == r["ai_category"] and r["sentiment"] == r["ai_sentiment"] and r["priority"] == r["ai_priority"]:
                agreed += 1
    ai_agreement_rate = round((agreed / verified_total) * 100, 1) if verified_total else 100.0

    # Breakdowns
    cat_counts = Counter(r["category"] for r in rows)
    cat_neg = Counter(r["category"] for r in rows if r["sentiment"] == "Negative")
    cat_high = Counter(r["category"] for r in rows if r["priority"] in {"High", "Critical"})
    category_breakdown = [
        {
            "category": cat,
            "count": cnt,
            "negative": cat_neg[cat],
            "urgent": cat_high[cat],
            "share": round((cnt / total) * 100, 1) if total else 0,
        }
        for cat, cnt in cat_counts.most_common()
    ]

    prio_counts = Counter(r["priority"] for r in rows)
    priority_breakdown = [
        {"priority": p, "count": prio_counts.get(p, 0)}
        for p in ["Critical", "High", "Medium", "Low"]
    ]

    sent_counts = Counter(r["sentiment"] for r in rows)
    sentiment_breakdown = [
        {"sentiment": s, "count": sent_counts.get(s, 0)}
        for s in ["Negative", "Neutral", "Positive"]
    ]

    status_counts = Counter(r["status"] for r in rows)
    status_breakdown = [
        {"status": s, "count": status_counts.get(s, 0)}
        for s in ["Open", "In Review", "Waiting on Customer", "Escalated", "Resolved", "Closed"]
    ]

    # 14-day daily trend series
    today = datetime.now(timezone.utc).date()
    day_buckets: Dict[str, Dict[str, Any]] = {}
    for i in range(13, -1, -1):
        d = today - timedelta(days=i)
        key = d.isoformat()
        day_buckets[key] = {
            "date": key,
            "label": d.strftime("%b %d").replace(" 0", " "),
            "total": 0,
            "negative": 0,
            "neutral": 0,
            "positive": 0,
            "urgent": 0,
        }
    for r in rows:
        dkey = r["created_at"][:10]
        if dkey in day_buckets:
            day_buckets[dkey]["total"] += 1
            s_key = r["sentiment"].lower()
            if s_key in {"negative", "neutral", "positive"}:
                day_buckets[dkey][s_key] += 1
            if r["priority"] in {"High", "Critical"}:
                day_buckets[dkey]["urgent"] += 1
    daily_trend = list(day_buckets.values())

    # Automatic recurring issue clustering (group complaints by normalized theme)
    theme_map: Dict[str, Dict[str, Any]] = {}
    theme_titles = {
        "Delivery delay": ("Delayed shipments & stalled carrier tracking", "Audit carrier hub SLAs and send proactive ETA notices past 48h."),
        "Defective / damaged product": ("Damaged items & transit packaging defects", "Review fragile SKU cushioning and packing SOP with warehouse QA."),
        "Billing / refund error": ("Duplicate card charges & billing discrepancies", "Check payment gateway capture idempotency and speed up reversal alerts."),
        "Service interruption / bug": ("API errors, webhooks & checkout interruptions", "Monitor 5xx alerts, add retries, and publish merchant status updates."),
        "Customer support": ("Unanswered prior contacts & slow follow-ups", "Tighten triage SLA on repeat outreach tickets and enable auto-routing."),
        "Account & access": ("Login lockouts & 2FA code delivery delays", "Audit OTP SMS delivery provider latency and offer backup recovery codes."),
        "Return / exchange request": ("Color/size exchanges & return label requests", "Offer self-serve exchange portal links right inside order confirmation."),
    }

    rule_hits = Counter()
    for r in rows:
        try:
            mrules = json.loads(r["ai_matched_rules_json"] or "[]")
            for mr in mrules:
                rule_hits[mr.get("name", "Rule")] += 1
        except Exception:
            pass

        if not r["is_complaint"]:
            continue
        raw_cat = r["category"]
        if raw_cat.startswith("Delivery delay"):
            bucket = "Delivery delay"
        elif raw_cat.startswith("Defective"):
            bucket = "Defective / damaged product"
        else:
            bucket = raw_cat

        if bucket not in theme_map:
            title, rec = theme_titles.get(bucket, (f"Recurring {bucket.lower()} complaints", "Review recent tickets for shared root cause."))
            theme_map[bucket] = {
                "category": bucket,
                "title": title,
                "recommendation": rec,
                "count": 0,
                "open_count": 0,
                "urgent_count": 0,
                "negative_count": 0,
                "keywords": Counter(),
                "tickets": [],
            }
        tm = theme_map[bucket]
        tm["count"] += 1
        if r["status"] not in {"Resolved", "Closed"}:
            tm["open_count"] += 1
        if r["priority"] in {"High", "Critical"}:
            tm["urgent_count"] += 1
        if r["sentiment"] == "Negative":
            tm["negative_count"] += 1
        try:
            for kw in json.loads(r["ai_keywords_json"] or "[]"):
                tm["keywords"][kw] += 1
        except Exception:
            pass
        if len(tm["tickets"]) < 4:
            tm["tickets"].append({"id": r["id"], "ticket_code": r["ticket_code"], "priority": r["priority"], "status": r["status"]})

    recurring_clusters = []
    for tm in sorted(theme_map.values(), key=lambda x: (x["count"], x["urgent_count"]), reverse=True):
        if tm["count"] >= 1:
            recurring_clusters.append({
                "category": tm["category"],
                "title": tm["title"],
                "recommendation": tm["recommendation"],
                "count": tm["count"],
                "open_count": tm["open_count"],
                "urgent_count": tm["urgent_count"],
                "negative_rate": round((tm["negative_count"] / tm["count"]) * 100),
                "top_keywords": [k for k, _ in tm["keywords"].most_common(4)],
                "tickets": tm["tickets"],
                "is_recurring": tm["count"] >= 2,
            })

    rule_trigger_stats = [{"rule": k, "hits": v} for k, v in rule_hits.most_common(8)]

    avg_sent = round(sum(r["ai_sentiment_score"] for r in rows) / total, 2) if total else 0.0

    # Priority attention queue (top 5 unresolved highest priority)
    prio_rank = {"Critical": 0, "High": 1, "Medium": 2, "Low": 3}
    active_rows = [r for r in rows if r["status"] not in {"Resolved", "Closed"}]
    active_rows.sort(key=lambda r: (prio_rank.get(r["priority"], 4), r["ai_sentiment_score"]))
    attention_queue = [_row_to_conversation(r) for r in active_rows[:5]]

    return {
        "kpis": {
            "total_conversations": total,
            "complaints_total": complaints_total,
            "open_active": open_active,
            "urgent_open": urgent_open,
            "urgent_total": urgent_total,
            "negative_rate": round((negative_total / total) * 100, 1) if total else 0.0,
            "frustrated_count": frustrated_total,
            "avg_sentiment_score": avg_sent,
            "verified_count": verified_total,
            "verified_rate": round((verified_total / total) * 100, 1) if total else 0.0,
            "resolved_total": resolved_total,
            "avg_resolution_hours": avg_resolution_hours,
            "ai_agreement_rate": ai_agreement_rate,
            "recurring_theme_count": sum(1 for c in recurring_clusters if c["is_recurring"]),
        },
        "daily_trend": daily_trend,
        "category_breakdown": category_breakdown,
        "priority_breakdown": priority_breakdown,
        "sentiment_breakdown": sentiment_breakdown,
        "status_breakdown": status_breakdown,
        "recurring_clusters": recurring_clusters,
        "rule_trigger_stats": rule_trigger_stats,
        "recent_overrides": override_logs,
        "attention_queue": attention_queue,
    }


# ------------------------- Serve Built React SPA -------------------------

if FRONTEND_DIST.exists():
    assets_dir = FRONTEND_DIST / "assets"
    if assets_dir.exists():
        app.mount("/assets", StaticFiles(directory=str(assets_dir)), name="assets")
    images_dir = FRONTEND_DIST / "images"
    if images_dir.exists():
        app.mount("/images", StaticFiles(directory=str(images_dir)), name="images")

    @app.get("/{full_path:path}")
    def serve_spa(full_path: str):
        if full_path.startswith("api/"):
            raise HTTPException(status_code=404, detail="API endpoint not found.")
        candidate = FRONTEND_DIST / full_path
        if full_path and candidate.is_file():
            return FileResponse(str(candidate))
        index_file = FRONTEND_DIST / "index.html"
        if index_file.exists():
            return FileResponse(str(index_file))
        raise HTTPException(status_code=404, detail="Frontend build not found.")

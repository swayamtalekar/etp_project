"""
ECHOSENSE Database Layer (SQLite prototype, PostgreSQL-ready schema).

In production deployment, swap sqlite3 connections for SQLAlchemy + PostgreSQL
using the same normalized relational schema.
"""

from __future__ import annotations

import os
import sqlite3
from contextlib import contextmanager
from pathlib import Path
from typing import Generator

DB_PATH = Path(os.environ.get("ECHOSENSE_DB_PATH", Path(__file__).parent / "echosense.db"))


def get_connection() -> sqlite3.Connection:
    conn = sqlite3.connect(str(DB_PATH), check_same_thread=False, timeout=15.0)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON;")
    conn.execute("PRAGMA journal_mode = WAL;")
    return conn


@contextmanager
def db_session() -> Generator[sqlite3.Connection, None, None]:
    conn = get_connection()
    try:
        yield conn
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


SCHEMA_SQL = """
CREATE TABLE IF NOT EXISTS businesses (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    slug TEXT NOT NULL UNIQUE,
    industry TEXT NOT NULL DEFAULT 'E-commerce',
    website_url TEXT NOT NULL DEFAULT '',
    api_key TEXT NOT NULL UNIQUE,
    owner_name TEXT NOT NULL,
    owner_email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    bot_name TEXT NOT NULL DEFAULT 'Support Assistant',
    bot_subtitle TEXT NOT NULL DEFAULT 'Usually replies in seconds',
    bot_greeting TEXT NOT NULL DEFAULT 'Hi there — how can we help with your order or experience today?',
    accent_color TEXT NOT NULL DEFAULT '#173B34',
    widget_position TEXT NOT NULL DEFAULT 'bottom-right',
    placeholder_text TEXT NOT NULL DEFAULT 'Describe your question or issue...',
    collect_order_id INTEGER NOT NULL DEFAULT 1,
    auto_followup INTEGER NOT NULL DEFAULT 1,
    is_demo INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS staff_members (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    business_id INTEGER NOT NULL,
    name TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'Support Specialist',
    email TEXT NOT NULL,
    initials TEXT NOT NULL,
    FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS urgency_rules (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    business_id INTEGER NOT NULL,
    name TEXT NOT NULL,
    description TEXT NOT NULL,
    rule_type TEXT NOT NULL, -- repeat_contact | delay_days | amount_threshold | keyword_match | negative_sentiment
    threshold_value REAL,
    keywords_json TEXT DEFAULT '[]',
    target_priority TEXT NOT NULL DEFAULT 'High', -- Medium | High | Critical
    enabled INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL,
    FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS conversations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    ticket_code TEXT NOT NULL UNIQUE,
    business_id INTEGER NOT NULL,
    session_id TEXT NOT NULL,
    customer_name TEXT NOT NULL DEFAULT 'Website Visitor',
    customer_email TEXT DEFAULT '',
    channel TEXT NOT NULL DEFAULT 'embed_widget', -- embed_widget | live_demo | standalone_html
    order_ref TEXT DEFAULT '',
    status TEXT NOT NULL DEFAULT 'Open', -- Open | In Review | Waiting on Customer | Escalated | Resolved | Closed
    assignee TEXT DEFAULT '',
    is_complaint INTEGER NOT NULL DEFAULT 1,
    intent TEXT NOT NULL DEFAULT 'report_complaint',

    -- Original AI suggestions (preserved for transparency & AI vs Human auditing)
    ai_category TEXT NOT NULL,
    ai_secondary_category TEXT DEFAULT '',
    ai_category_confidence REAL NOT NULL DEFAULT 0.85,
    ai_category_scores_json TEXT NOT NULL DEFAULT '[]',
    ai_sentiment TEXT NOT NULL, -- Positive | Neutral | Negative
    ai_sentiment_score REAL NOT NULL DEFAULT 0.0,
    ai_frustration_detected INTEGER NOT NULL DEFAULT 0,
    ai_sentiment_label TEXT NOT NULL,
    ai_priority TEXT NOT NULL, -- Low | Medium | High | Critical
    ai_priority_label TEXT NOT NULL,
    ai_summary TEXT NOT NULL,
    ai_next_step TEXT NOT NULL,
    ai_draft_reply TEXT NOT NULL DEFAULT '',
    ai_keywords_json TEXT NOT NULL DEFAULT '[]',
    ai_entities_json TEXT NOT NULL DEFAULT '{}',
    ai_matched_rules_json TEXT NOT NULL DEFAULT '[]',
    ai_tokens_json TEXT NOT NULL DEFAULT '[]',
    analysis_engine TEXT NOT NULL DEFAULT 'echosense-nlp-v2',
    analysis_ms REAL NOT NULL DEFAULT 4.2,

    -- Effective values (editable by authorized human staff)
    category TEXT NOT NULL,
    sentiment TEXT NOT NULL,
    priority TEXT NOT NULL,
    human_verified INTEGER NOT NULL DEFAULT 0,
    verified_by TEXT DEFAULT '',
    verified_at TEXT DEFAULT '',
    internal_notes TEXT DEFAULT '',
    resolution_notes TEXT DEFAULT '',
    resolved_at TEXT DEFAULT '',

    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_conv_business ON conversations(business_id);
CREATE INDEX IF NOT EXISTS idx_conv_session ON conversations(session_id);
CREATE INDEX IF NOT EXISTS idx_conv_created ON conversations(created_at);

CREATE TABLE IF NOT EXISTS messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    conversation_id INTEGER NOT NULL,
    sender TEXT NOT NULL, -- customer | bot | staff
    sender_name TEXT NOT NULL DEFAULT '',
    content TEXT NOT NULL,
    created_at TEXT NOT NULL,
    FOREIGN KEY (conversation_id) REFERENCES conversations(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_msg_conv ON messages(conversation_id);

CREATE TABLE IF NOT EXISTS audit_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    conversation_id INTEGER NOT NULL,
    business_id INTEGER NOT NULL,
    actor TEXT NOT NULL,
    action TEXT NOT NULL, -- ai_analyzed | human_override | status_change | human_verified | staff_reply | note_added | resolution_saved
    field_name TEXT DEFAULT '',
    old_value TEXT DEFAULT '',
    new_value TEXT DEFAULT '',
    reason TEXT DEFAULT '',
    created_at TEXT NOT NULL,
    FOREIGN KEY (conversation_id) REFERENCES conversations(id) ON DELETE CASCADE,
    FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_audit_conv ON audit_logs(conversation_id);
"""


def init_db() -> None:
    DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    with db_session() as conn:
        conn.executescript(SCHEMA_SQL)

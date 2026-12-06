"""
Seeds realistic multi-business demo accounts, staff members, configurable
urgency rules, conversations, transcripts, and human-in-the-loop audit trails.
Runs idempotently only when the businesses table is empty.
"""

from __future__ import annotations

import json
import sqlite3
from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List

from auth import hash_password
from nlp_engine import analyze_conversation, default_urgency_rules, generate_bot_reply


def _iso(dt: datetime) -> str:
    return dt.replace(microsecond=0).isoformat().replace("+00:00", "Z")


def seed_database(conn: sqlite3.Connection) -> None:
    count = conn.execute("SELECT COUNT(*) FROM businesses").fetchone()[0]
    if count > 0:
        return

    now = datetime.now(timezone.utc)

    businesses_spec = [
        {
            "name": "Kora Home Goods",
            "slug": "kora-home",
            "industry": "E-commerce & Homeware",
            "website_url": "https://korahome.example",
            "api_key": "es_live_korahome9284a7c1e3b0",
            "owner_name": "Priya Nair",
            "owner_email": "demo@korahome.co",
            "bot_name": "Kora Concierge",
            "bot_subtitle": "Order help · replies immediately",
            "bot_greeting": "Hello from Kora Home Goods. Tell us about your order, delivery, or product question and our team will look into it right away.",
            "accent_color": "#173B34",
            "widget_position": "bottom-right",
            "staff": [
                ("Priya Nair", "Support Lead", "priya@korahome.co", "PN"),
                ("Rohan Kulkarni", "Order Operations", "rohan@korahome.co", "RK"),
                ("Meera D'Souza", "QA & Returns", "meera@korahome.co", "MD"),
            ],
            "conversations": [
                {
                    "days_ago": 0, "hours_ago": 2, "customer_name": "Ananya Rao", "customer_email": "ananya.rao@mail.example",
                    "channel": "embed_widget", "status": "Open", "assignee": "Priya Nair",
                    "turns": [
                        "My stoneware dinnerware order #KR-4918 was supposed to arrive four days ago. I have contacted support twice and nobody has helped me.",
                    ],
                },
                {
                    "days_ago": 0, "hours_ago": 5, "customer_name": "Vikram Menon", "customer_email": "vikram.m@mail.example",
                    "channel": "embed_widget", "status": "In Review", "assignee": "Meera D'Souza",
                    "turns": [
                        "The oatmeal stoneware pitcher vase in order #KR-4892 arrived cracked straight out of the box. I paid $168 and there was almost no padding inside!",
                        "I'd prefer a free replacement with safer packaging if you have it in stock.",
                    ],
                    "staff_reply": "Hi Vikram — I'm really sorry about the cracked pitcher. We've queued a double-boxed replacement shipment from our fresh batch and logged this with our packing team.",
                    "human_verify": {"by": "Meera D'Souza", "notes": "Third transit crack this week on speckled pitcher SKU. Flagged warehouse to add corner honeycomb wraps."},
                },
                {
                    "days_ago": 1, "hours_ago": 3, "customer_name": "Claire Bennett", "customer_email": "claire.b@mail.example",
                    "channel": "standalone_html", "status": "Escalated", "assignee": "Priya Nair",
                    "turns": [
                        "I was charged twice on my Visa card for order #KR-4874 — $214.00 deducted two times yesterday. Please refund the duplicate charge immediately before I file a chargeback.",
                    ],
                    "human_verify": {
                        "by": "Priya Nair",
                        "override_priority": "Critical",
                        "reason": "Confirmed two settled captures in payment gateway; customer mentioned chargeback risk.",
                        "notes": "Escalated to finance for same-day reversal ref TXN-99210.",
                    },
                },
                {
                    "days_ago": 1, "hours_ago": 11, "customer_name": "Nikhil Joshi", "customer_email": "nikhil.j@mail.example",
                    "channel": "embed_widget", "status": "Open", "assignee": "Rohan Kulkarni",
                    "turns": [
                        "Order #KR-4861 tracking has been stuck at the regional hub for 5 days with no update. This is a housewarming gift needed this Friday.",
                    ],
                },
                {
                    "days_ago": 2, "hours_ago": 4, "customer_name": "Sana Iqbal", "customer_email": "sana.iqbal@mail.example",
                    "channel": "embed_widget", "status": "Resolved", "assignee": "Meera D'Souza",
                    "turns": [
                        "Just wanted to say my terracotta-base mug set #KR-4820 arrived early and looks gorgeous. Really thoughtful packaging!",
                    ],
                    "staff_reply": "Thank you so much, Sana! Glad the mugs arrived safely and early — enjoy your morning coffee.",
                    "human_verify": {"by": "Meera D'Souza", "resolution": "Sent thank-you reply and tagged for positive product feedback report."},
                },
                {
                    "days_ago": 3, "hours_ago": 6, "customer_name": "Daniel Park", "customer_email": "dpark@mail.example",
                    "channel": "embed_widget", "status": "Waiting on Customer", "assignee": "Meera D'Souza",
                    "turns": [
                        "One of the two espresso mugs in #KR-4799 arrived chipped along the rim. Packaging box was crushed on the side.",
                    ],
                    "staff_reply": "Sorry to see that, Daniel! Could you let us know whether you'd like a single replacement mug shipped tomorrow or a partial refund?",
                    "human_verify": {"by": "Meera D'Souza", "notes": "Requested customer preference between replacement vs 50% refund."},
                },
                {
                    "days_ago": 4, "hours_ago": 8, "customer_name": "Kavya Hegde", "customer_email": "kavya.h@mail.example",
                    "channel": "embed_widget", "status": "Resolved", "assignee": "Rohan Kulkarni",
                    "turns": [
                        "My linen napkin set #KR-4765 was delayed by 4 days and I emailed twice last week with no response. Very disappointed.",
                    ],
                    "staff_reply": "Hi Kavya, sincere apologies for missing your emails during our seasonal dispatch rush. Your parcel is out for delivery today and we refunded your $14 shipping fee.",
                    "human_verify": {
                        "by": "Rohan Kulkarni",
                        "override_category": "Delivery delay / customer support",
                        "reason": "Verified both courier hub delay and missed email auto-routing.",
                        "resolution": "Parcel confirmed delivered; shipping fee ($14) refunded as goodwill credit.",
                    },
                },
                {
                    "days_ago": 5, "hours_ago": 2, "customer_name": "Hannah Morris", "customer_email": "hannah.m@mail.example",
                    "channel": "embed_widget", "status": "Resolved", "assignee": "Priya Nair",
                    "turns": [
                        "Hi, are your matte moss serving bowls dishwasher and oven safe? Also do you ship to Toronto?",
                    ],
                    "staff_reply": "Hi Hannah! Yes, our stoneware bowls are dishwasher and microwave safe (not direct oven/broiler). We ship to Toronto via tracked express in 5–7 business days.",
                    "human_verify": {"by": "Priya Nair", "resolution": "Answered care instructions and international shipping options."},
                },
                {
                    "days_ago": 6, "hours_ago": 7, "customer_name": "Arjun Kamath", "customer_email": "arjun.k@mail.example",
                    "channel": "embed_widget", "status": "Resolved", "assignee": "Priya Nair",
                    "turns": [
                        "My promo code AUTUMN15 did not apply at checkout on order #KR-4712 and I got overcharged by $28.",
                    ],
                    "staff_reply": "Hi Arjun, I checked #KR-4712 and issued a $28 adjustment back to your original card. You'll see it within 2–3 business days.",
                    "human_verify": {"by": "Priya Nair", "override_priority": "Medium", "reason": "Routine promo adjustment under $50.", "resolution": "Issued $28 refund to card."},
                },
                {
                    "days_ago": 7, "hours_ago": 5, "customer_name": "Maya Subramanian", "customer_email": "maya.s@mail.example",
                    "channel": "embed_widget", "status": "In Review", "assignee": "Rohan Kulkarni",
                    "turns": [
                        "Package #KR-4688 shows no tracking update for 6 days now. Carrier link is stuck at label created.",
                    ],
                    "human_verify": {"by": "Rohan Kulkarni", "notes": "Opened carrier dock trace case #TR-551."},
                },
                {
                    "days_ago": 8, "hours_ago": 9, "customer_name": "Lucas Oliveira", "customer_email": "lucas.o@mail.example",
                    "channel": "embed_widget", "status": "Resolved", "assignee": "Meera D'Souza",
                    "turns": [
                        "Received the olive serving bowl #KR-4650 with a hairline crack near the base. Really poor packaging padding for fragile stoneware.",
                    ],
                    "staff_reply": "So sorry about that, Lucas. We've sent out a replacement bowl today using upgraded foam sleeves — no need to return the damaged piece.",
                    "human_verify": {"by": "Meera D'Souza", "resolution": "Replaced damaged bowl; logged packaging defect with fulfillment."},
                },
                {
                    "days_ago": 9, "hours_ago": 4, "customer_name": "Divya Shenoy", "customer_email": "divya.s@mail.example",
                    "channel": "embed_widget", "status": "Closed", "assignee": "Priya Nair",
                    "turns": [
                        "Can I exchange the oatmeal linen napkins in #KR-4619 for the sage green color instead? They are unopened.",
                    ],
                    "human_verify": {"by": "Priya Nair", "resolution": "Issued prepaid exchange label and dispatched sage set upon scan."},
                },
                {
                    "days_ago": 10, "hours_ago": 6, "customer_name": "Owen Gallagher", "customer_email": "owen.g@mail.example",
                    "channel": "embed_widget", "status": "Resolved", "assignee": "Priya Nair",
                    "turns": [
                        "Double charged $182 on my debit card for order #KR-4582. My bank shows two transactions and I've been waiting 3 days for a refund.",
                    ],
                    "human_verify": {"by": "Priya Nair", "resolution": "Confirmed duplicate authorization voided; customer acknowledged bank release."},
                },
                {
                    "days_ago": 12, "hours_ago": 3, "customer_name": "Neha Bhat", "customer_email": "neha.b@mail.example",
                    "channel": "embed_widget", "status": "Closed", "assignee": "Rohan Kulkarni",
                    "turns": [
                        "Love the ceramic teapot! Super smooth delivery and feels so sturdy in hand. Highly recommend Kora.",
                    ],
                    "human_verify": {"by": "Rohan Kulkarni", "resolution": "Logged positive review."},
                },
            ],
        },
        {
            "name": "Northline Express",
            "slug": "northline-express",
            "industry": "Logistics & Courier",
            "website_url": "https://northline.example",
            "api_key": "es_live_northline5412f9d2b8a",
            "owner_name": "Siddharth Alva",
            "owner_email": "ops@northline.io",
            "bot_name": "Northline Dispatch Bot",
            "bot_subtitle": "Parcel tracking & claims",
            "bot_greeting": "Welcome to Northline Express support. Share your tracking number or delivery concern and we'll route it to the right desk.",
            "accent_color": "#1E3A5F",
            "widget_position": "bottom-right",
            "staff": [
                ("Siddharth Alva", "Dispatch Manager", "siddharth@northline.io", "SA"),
                ("Tina Fernandes", "Claims Officer", "tina@northline.io", "TF"),
            ],
            "conversations": [
                {
                    "days_ago": 0, "hours_ago": 1, "customer_name": "Rajeshwari Pai", "customer_email": "rpai@mail.example",
                    "channel": "embed_widget", "status": "Open", "assignee": "Siddharth Alva",
                    "turns": [
                        "Priority parcel NL-77412 was supposed to arrive three days ago. I called support 3 times and nobody has given me a real update!",
                    ],
                },
                {
                    "days_ago": 1, "hours_ago": 5, "customer_name": "Ben Carter", "customer_email": "ben.c@mail.example",
                    "channel": "embed_widget", "status": "In Review", "assignee": "Tina Fernandes",
                    "turns": [
                        "Courier left box NL-77209 in the rain and the outer carton was completely torn and damaged. Contents worth $320 were ruined.",
                    ],
                    "human_verify": {"by": "Tina Fernandes", "notes": "Requested photo evidence for transit insurance claim."},
                },
                {
                    "days_ago": 2, "hours_ago": 8, "customer_name": "Shreya Naik", "customer_email": "shreya.n@mail.example",
                    "channel": "embed_widget", "status": "Open", "assignee": "Siddharth Alva",
                    "turns": [
                        "Tracking NL-77088 has been stuck in Bengaluru sorting hub for 4 days without moving.",
                    ],
                },
                {
                    "days_ago": 3, "hours_ago": 4, "customer_name": "Marco Rossi", "customer_email": "marco.r@mail.example",
                    "channel": "embed_widget", "status": "Resolved", "assignee": "Tina Fernandes",
                    "turns": [
                        "Invoice INV-3092 overcharged us by $95 for dimensional weight even though the shipment was under 2kg.",
                    ],
                    "human_verify": {"by": "Tina Fernandes", "resolution": "Re-weighed scan confirmed 1.7kg; issued $95 credit note."},
                },
                {
                    "days_ago": 5, "hours_ago": 6, "customer_name": "Aditi Kini", "customer_email": "aditi.k@mail.example",
                    "channel": "embed_widget", "status": "Resolved", "assignee": "Siddharth Alva",
                    "turns": [
                        "Super fast overnight courier pickup and friendly driver. Thank you Northline!",
                    ],
                    "human_verify": {"by": "Siddharth Alva", "resolution": "Shared praise with route supervisor."},
                },
                {
                    "days_ago": 7, "hours_ago": 3, "customer_name": "Karan Malhotra", "customer_email": "karan.m@mail.example",
                    "channel": "embed_widget", "status": "Resolved", "assignee": "Siddharth Alva",
                    "turns": [
                        "Shipment NL-76501 marked delivered yesterday but never arrived at our reception desk. Security cameras show no driver visited.",
                    ],
                    "human_verify": {"by": "Siddharth Alva", "override_priority": "High", "reason": "Misdelivery dispute with proof of non-arrival.", "resolution": "Retrieved from neighboring suite and redelivered."},
                },
            ],
        },
        {
            "name": "Verve Pay",
            "slug": "verve-pay",
            "industry": "SaaS & FinTech",
            "website_url": "https://vervepay.example",
            "api_key": "es_live_vervepay7731c4e0d2f9",
            "owner_name": "Deepak Shetty",
            "owner_email": "support@vervepay.app",
            "bot_name": "Verve Support",
            "bot_subtitle": "Merchant API & billing help",
            "bot_greeting": "Hi! Need help with a payout, checkout error, or account access? Describe what happened and we'll get the right engineer or specialist on it.",
            "accent_color": "#312E48",
            "widget_position": "bottom-right",
            "staff": [
                ("Deepak Shetty", "Merchant Support Lead", "deepak@vervepay.app", "DS"),
                ("Elena Vance", "API Engineer", "elena@vervepay.app", "EV"),
            ],
            "conversations": [
                {
                    "days_ago": 0, "hours_ago": 1, "customer_name": "Tanvi Deshmukh", "customer_email": "tanvi@merchant.example",
                    "channel": "embed_widget", "status": "Escalated", "assignee": "Elena Vance",
                    "turns": [
                        "Your checkout API has been throwing 500 error responses for the past 3 hours and none of our customers can complete payments! This is an outage for our store.",
                    ],
                },
                {
                    "days_ago": 1, "hours_ago": 4, "customer_name": "Samir Patel", "customer_email": "samir@studio.example",
                    "channel": "embed_widget", "status": "Open", "assignee": "Deepak Shetty",
                    "turns": [
                        "Notice an unauthorized charge of $480 on our merchant billing card INV-9041. Could this be fraud? Please check urgently.",
                    ],
                },
                {
                    "days_ago": 2, "hours_ago": 6, "customer_name": "Rachel Kim", "customer_email": "rachel@shop.example",
                    "channel": "embed_widget", "status": "In Review", "assignee": "Deepak Shetty",
                    "turns": [
                        "I'm locked out of our admin portal — 2FA OTP verification codes aren't arriving since this morning so I can't log in.",
                    ],
                    "human_verify": {"by": "Deepak Shetty", "notes": "SMS gateway latency spotted; verifying identity to reset 2FA."},
                },
                {
                    "days_ago": 4, "hours_ago": 5, "customer_name": "Gaurav Rao", "customer_email": "gaurav@labs.example",
                    "channel": "embed_widget", "status": "Resolved", "assignee": "Elena Vance",
                    "turns": [
                        "Webhook sync failed twice on invoice settlement events yesterday and timed out after 10 seconds.",
                    ],
                    "human_verify": {"by": "Elena Vance", "resolution": "Replayed queued webhooks and increased retry backoff."},
                },
                {
                    "days_ago": 6, "hours_ago": 3, "customer_name": "Nisha Mathew", "customer_email": "nisha@craft.example",
                    "channel": "embed_widget", "status": "Resolved", "assignee": "Deepak Shetty",
                    "turns": [
                        "How do we export GST tax invoices for Q3 reconciliation?",
                    ],
                    "human_verify": {"by": "Deepak Shetty", "resolution": "Shared billing report export walkthrough."},
                },
                {
                    "days_ago": 8, "hours_ago": 2, "customer_name": "Joel Thomas", "customer_email": "joel@retail.example",
                    "channel": "embed_widget", "status": "Closed", "assignee": "Elena Vance",
                    "turns": [
                        "We switched to your hosted checkout last week — seamless integration and really responsive team!",
                    ],
                    "human_verify": {"by": "Elena Vance", "resolution": "Logged positive feedback."},
                },
            ],
        },
    ]

    demo_pw_hash = hash_password("demo1234")
    ticket_counter = 1012

    for spec in businesses_spec:
        created_biz = _iso(now - timedelta(days=45))
        cur = conn.execute(
            """
            INSERT INTO businesses (
                name, slug, industry, website_url, api_key, owner_name, owner_email,
                password_hash, bot_name, bot_subtitle, bot_greeting, accent_color,
                widget_position, placeholder_text, collect_order_id, auto_followup, is_demo, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 1, 1, ?)
            """,
            (
                spec["name"], spec["slug"], spec["industry"], spec["website_url"],
                spec["api_key"], spec["owner_name"], spec["owner_email"], demo_pw_hash,
                spec["bot_name"], spec["bot_subtitle"], spec["bot_greeting"],
                spec["accent_color"], spec["widget_position"],
                "Describe your question or issue...", created_biz,
            ),
        )
        biz_id = cur.lastrowid

        for s_name, s_role, s_email, s_init in spec["staff"]:
            conn.execute(
                "INSERT INTO staff_members (business_id, name, role, email, initials) VALUES (?, ?, ?, ?, ?)",
                (biz_id, s_name, s_role, s_email, s_init),
            )

        rules_rows: List[Dict[str, Any]] = []
        for rule in default_urgency_rules():
            rcur = conn.execute(
                """
                INSERT INTO urgency_rules (
                    business_id, name, description, rule_type, threshold_value,
                    keywords_json, target_priority, enabled, created_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    biz_id, rule["name"], rule["description"], rule["rule_type"],
                    rule["threshold_value"], json.dumps(rule["keywords"]),
                    rule["target_priority"], 1 if rule["enabled"] else 0, created_biz,
                ),
            )
            r_copy = dict(rule)
            r_copy["id"] = rcur.lastrowid
            rules_rows.append(r_copy)

        for c in spec["conversations"]:
            ticket_counter += 1
            tcode = f"ES-{ticket_counter}"
            base_dt = now - timedelta(days=c["days_ago"], hours=c["hours_ago"])
            full_text = "\n".join(c["turns"])
            analysis = analyze_conversation(full_text, rules=rules_rows, business_name=spec["name"])
            order_ref = analysis["entities"]["order_refs"][0] if analysis["entities"]["order_refs"] else ""

            eff_category = analysis["category"]
            eff_sentiment = analysis["sentiment"]
            eff_priority = analysis["priority"]
            human_verified = 0
            verified_by = ""
            verified_at = ""
            internal_notes = ""
            resolution_notes = ""
            resolved_at = ""

            hv = c.get("human_verify")
            if hv:
                human_verified = 1
                verified_by = hv["by"]
                verified_at = _iso(base_dt + timedelta(minutes=42))
                if hv.get("override_category"):
                    eff_category = hv["override_category"]
                if hv.get("override_sentiment"):
                    eff_sentiment = hv["override_sentiment"]
                if hv.get("override_priority"):
                    eff_priority = hv["override_priority"]
                internal_notes = hv.get("notes", "")
                resolution_notes = hv.get("resolution", "")
                if c["status"] in {"Resolved", "Closed"}:
                    resolved_at = _iso(base_dt + timedelta(hours=3, minutes=18))

            session_id = f"seed_{spec['slug']}_{ticket_counter}"
            updated_dt = base_dt + timedelta(hours=2) if hv else base_dt + timedelta(minutes=2)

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
                    tcode, biz_id, session_id, c["customer_name"], c["customer_email"],
                    c["channel"], order_ref, c["status"], c.get("assignee", ""),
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
                    eff_category, eff_sentiment, eff_priority, human_verified, verified_by, verified_at,
                    internal_notes, resolution_notes, resolved_at, _iso(base_dt), _iso(updated_dt),
                ),
            )
            conv_id = ccur.lastrowid

            # Seed greeting + turn messages
            conn.execute(
                "INSERT INTO messages (conversation_id, sender, sender_name, content, created_at) VALUES (?, 'bot', ?, ?, ?)",
                (conv_id, spec["bot_name"], spec["bot_greeting"], _iso(base_dt - timedelta(seconds=20))),
            )

            acc_text = ""
            for t_idx, turn in enumerate(c["turns"], start=1):
                msg_dt = base_dt + timedelta(minutes=(t_idx - 1) * 2)
                conn.execute(
                    "INSERT INTO messages (conversation_id, sender, sender_name, content, created_at) VALUES (?, 'customer', ?, ?, ?)",
                    (conv_id, c["customer_name"], turn, _iso(msg_dt)),
                )
                acc_text = f"{acc_text}\n{turn}".strip()
                t_an = analyze_conversation(acc_text, rules=rules_rows, business_name=spec["name"])
                bot_msg = generate_bot_reply(
                    turn, acc_text, t_idx, tcode,
                    {"category": t_an["category"], "primary_category": t_an["primary_category"], "is_complaint": t_an["is_complaint"]},
                    {"sentiment": t_an["sentiment"]},
                    {"priority": t_an["priority"]},
                    t_an["entities"],
                    bot_name=spec["bot_name"],
                )
                conn.execute(
                    "INSERT INTO messages (conversation_id, sender, sender_name, content, created_at) VALUES (?, 'bot', ?, ?, ?)",
                    (conv_id, spec["bot_name"], bot_msg, _iso(msg_dt + timedelta(seconds=3))),
                )

            # Audit log: initial AI analysis
            conn.execute(
                """
                INSERT INTO audit_logs (conversation_id, business_id, actor, action, field_name, old_value, new_value, reason, created_at)
                VALUES (?, ?, 'ECHOSENSE NLP', 'ai_analyzed', 'classification', '', ?, ?, ?)
                """,
                (
                    conv_id, biz_id,
                    f"{analysis['category']} · {analysis['sentiment']} · {analysis['priority']}",
                    f"Analyzed in {analysis['analysis_ms']} ms ({len(analysis['matched_rules'])} rule(s) matched).",
                    _iso(base_dt + timedelta(seconds=1)),
                ),
            )

            if c.get("staff_reply"):
                conn.execute(
                    "INSERT INTO messages (conversation_id, sender, sender_name, content, created_at) VALUES (?, 'staff', ?, ?, ?)",
                    (conv_id, c.get("assignee") or spec["owner_name"], c["staff_reply"], _iso(base_dt + timedelta(minutes=38))),
                )
                conn.execute(
                    """
                    INSERT INTO audit_logs (conversation_id, business_id, actor, action, field_name, old_value, new_value, reason, created_at)
                    VALUES (?, ?, ?, 'staff_reply', 'message', '', 'Replied to customer', '', ?)
                    """,
                    (conv_id, biz_id, c.get("assignee") or spec["owner_name"], _iso(base_dt + timedelta(minutes=38))),
                )

            if hv:
                if hv.get("override_priority") and hv["override_priority"] != analysis["priority"]:
                    conn.execute(
                        """
                        INSERT INTO audit_logs (conversation_id, business_id, actor, action, field_name, old_value, new_value, reason, created_at)
                        VALUES (?, ?, ?, 'human_override', 'priority', ?, ?, ?, ?)
                        """,
                        (conv_id, biz_id, hv["by"], analysis["priority"], hv["override_priority"], hv.get("reason", ""), verified_at),
                    )
                if hv.get("override_category") and hv["override_category"] != analysis["category"]:
                    conn.execute(
                        """
                        INSERT INTO audit_logs (conversation_id, business_id, actor, action, field_name, old_value, new_value, reason, created_at)
                        VALUES (?, ?, ?, 'human_override', 'category', ?, ?, ?, ?)
                        """,
                        (conv_id, biz_id, hv["by"], analysis["category"], hv["override_category"], hv.get("reason", ""), verified_at),
                    )
                conn.execute(
                    """
                    INSERT INTO audit_logs (conversation_id, business_id, actor, action, field_name, old_value, new_value, reason, created_at)
                    VALUES (?, ?, ?, 'human_verified', 'verification', 'AI Suggested', 'Human Verified', ?, ?)
                    """,
                    (conv_id, biz_id, hv["by"], hv.get("resolution") or hv.get("reason") or "Reviewed classification and summary.", verified_at),
                )

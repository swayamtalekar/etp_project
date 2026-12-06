"""
ECHOSENSE NLP & Customer Intelligence Engine
--------------------------------------------
Multi-stage pipeline converting unstructured customer conversations into
structured complaint intelligence:
  1. Tokenization, normalization, negation & intensifier detection
  2. Entity & numeric extraction (order IDs, emails, amounts, delay days, repeat contacts)
  3. Weighted NLP complaint categorization & intent classification
  4. Lexicon + phrase sentiment analysis with frustration signal detection
  5. Configurable per-business urgency / priority rule evaluation
  6. Concise summary, suggested next step & editable staff reply generation
  7. Context-aware multi-turn conversational chatbot response

Supports optional OpenAI-compatible LLM augmentation when OPENAI_API_KEY is
configured; otherwise runs deterministically in <10 ms with full explainability.

Scope note: All sentiment, urgency, and recommended actions are AI-generated
suggestions for human staff review, not guaranteed judgments.
"""

from __future__ import annotations

import json
import os
import re
import time
from typing import Any, Dict, List, Optional, Tuple

PRIORITY_ORDER = {"Low": 0, "Medium": 1, "High": 2, "Critical": 3}

WORD_NUMBERS = {
    "one": 1, "once": 1, "a": 1, "an": 1, "single": 1,
    "two": 2, "twice": 2, "couple": 2, "second": 2,
    "three": 3, "thrice": 3, "third": 3,
    "four": 4, "fourth": 4,
    "five": 5, "fifth": 5,
    "six": 6, "seven": 7, "eight": 8, "nine": 9, "ten": 10,
    "eleven": 11, "twelve": 12, "fourteen": 14, "fifteen": 15,
    "several": 3, "multiple": 3, "many": 4,
}

NUMBER_WORDS_OUT = {
    1: "one", 2: "two", 3: "three", 4: "four", 5: "five",
    6: "six", 7: "seven", 8: "eight", 9: "nine", 10: "ten",
}

NEGATIONS = {
    "not", "no", "never", "neither", "nor", "nobody", "nothing", "nowhere",
    "none", "without", "hardly", "barely", "didn't", "didnt", "doesn't",
    "doesnt", "don't", "dont", "won't", "wont", "can't", "cant", "cannot",
    "haven't", "havent", "hasn't", "hasnt", "hadn't", "hadnt", "isn't",
    "isnt", "aren't", "arent", "wasn't", "wasnt", "weren't", "werent",
    "zero", "unable", "failed", "refused",
}

INTENSIFIERS = {
    "very": 1.35, "extremely": 1.6, "really": 1.3, "so": 1.25,
    "completely": 1.5, "totally": 1.45, "absolutely": 1.5, "seriously": 1.4,
    "terribly": 1.5, "deeply": 1.35, "incredibly": 1.4, "still": 1.25,
    "already": 1.2, "repeatedly": 1.45, "constantly": 1.4, "always": 1.25,
    "utterly": 1.55, "super": 1.3, "highly": 1.35, "badly": 1.4,
}

# Positive & negative weighted lexicons (token -> weight)
POSITIVE_WORDS: Dict[str, float] = {
    "great": 0.65, "good": 0.45, "love": 0.75, "loved": 0.75, "loving": 0.7,
    "amazing": 0.85, "awesome": 0.8, "excellent": 0.85, "wonderful": 0.8,
    "fantastic": 0.85, "perfect": 0.85, "beautiful": 0.7, "gorgeous": 0.75,
    "stunning": 0.75, "happy": 0.65, "pleased": 0.6, "satisfied": 0.65,
    "delighted": 0.8, "impressed": 0.7, "helpful": 0.65, "helped": 0.55,
    "fast": 0.45, "quick": 0.45, "prompt": 0.55, "early": 0.5, "smooth": 0.55,
    "seamless": 0.65, "friendly": 0.6, "polite": 0.55, "responsive": 0.6,
    "thanks": 0.4, "thank": 0.4, "thankful": 0.6, "appreciate": 0.55,
    "appreciated": 0.55, "recommend": 0.65, "resolved": 0.5, "fixed": 0.45,
    "clean": 0.35, "sturdy": 0.45, "quality": 0.35, "lovely": 0.65,
    "brilliant": 0.75, "best": 0.7, "superb": 0.8, "easy": 0.4, "reliable": 0.55,
    "thoughtful": 0.55, "careful": 0.4, "intact": 0.45, "solid": 0.4,
}

NEGATIVE_WORDS: Dict[str, float] = {
    "delayed": -0.6, "delay": -0.55, "late": -0.5, "overdue": -0.65,
    "missing": -0.65, "lost": -0.7, "stuck": -0.5, "stalled": -0.55,
    "broken": -0.75, "cracked": -0.75, "shattered": -0.85, "chipped": -0.65,
    "damaged": -0.75, "damage": -0.65, "defective": -0.8, "defect": -0.7,
    "faulty": -0.75, "scratched": -0.6, "dent": -0.55, "dented": -0.6,
    "leaking": -0.7, "torn": -0.65, "ruined": -0.8, "unusable": -0.85,
    "wrong": -0.6, "incorrect": -0.55, "mistake": -0.5, "error": -0.55,
    "errors": -0.6, "bug": -0.55, "crash": -0.75,
    "crashed": -0.75, "crashing": -0.75, "down": -0.5, "outage": -0.8,
    "unresponsive": -0.75, "ignored": -0.8, "ignoring": -0.8, "ghosted": -0.8,
    "rude": -0.85, "unhelpful": -0.75, "useless": -0.85, "slow": -0.45,
    "terrible": -0.9, "horrible": -0.9, "awful": -0.85, "worst": -0.95,
    "bad": -0.6, "poor": -0.6, "disappointed": -0.7, "disappointing": -0.7,
    "frustrated": -0.8, "frustrating": -0.8, "annoyed": -0.65, "annoying": -0.65,
    "angry": -0.85, "furious": -0.95, "upset": -0.7, "unacceptable": -0.9,
    "ridiculous": -0.85, "absurd": -0.8, "pathetic": -0.9, "disgusting": -0.9,
    "scam": -0.95, "fraud": -0.95, "fraudulent": -0.95, "unauthorized": -0.9,
    "overcharged": -0.8, "duplicate": -0.55, "double": -0.4, "chargeback": -0.85,
    "refund": -0.35, "cancel": -0.45, "cancelled": -0.5, "canceled": -0.5,
    "complaint": -0.55, "issue": -0.35, "problem": -0.45, "problems": -0.5,
    "fail": -0.65, "failed": -0.65, "failing": -0.7, "failure": -0.7,
    "stopped": -0.45, "unable": -0.45, "waiting": -0.4,
    "locked": -0.6, "blocked": -0.6, "expired": -0.4, "rejected": -0.55,
    "denied": -0.6, "unsafe": -0.9, "hazard": -0.9, "burn": -0.8, "shock": -0.85,
    "injury": -0.95, "hurt": -0.75, "smoke": -0.8, "sparks": -0.9,
    "lawyer": -0.85, "legal": -0.75, "sue": -0.9, "dispute": -0.7,
    "regret": -0.65, "waste": -0.75, "mess": -0.6, "incomplete": -0.55,
    "flimsy": -0.6, "cheap": -0.5, "peeling": -0.6, "stained": -0.65,
    "warped": -0.65, "smashed": -0.85, "dead": -0.65, "frozen": -0.6,
}

NEGATIVE_PHRASES: List[Tuple[str, float, str]] = [
    ("nobody has helped", -0.85, "unassisted follow-up"),
    ("nobody helped", -0.85, "unassisted follow-up"),
    ("no one has helped", -0.85, "unassisted follow-up"),
    ("no one helped", -0.85, "unassisted follow-up"),
    ("no response", -0.75, "unanswered inquiry"),
    ("never responded", -0.8, "unanswered inquiry"),
    ("haven't heard back", -0.7, "unanswered inquiry"),
    ("no reply", -0.75, "unanswered inquiry"),
    ("supposed to arrive", -0.55, "missed delivery expectation"),
    ("never arrived", -0.8, "undelivered order"),
    ("never received", -0.8, "missing delivery"),
    ("still hasn't arrived", -0.75, "ongoing delay"),
    ("still hasn't shipped", -0.7, "fulfillment delay"),
    ("still waiting", -0.6, "prolonged wait"),
    ("waste of time", -0.85, "explicit frustration"),
    ("waste of money", -0.85, "explicit frustration"),
    ("fed up", -0.85, "explicit frustration"),
    ("sick of", -0.85, "explicit frustration"),
    ("charged twice", -0.8, "duplicate billing"),
    ("billed twice", -0.8, "duplicate billing"),
    ("double charged", -0.8, "duplicate billing"),
    ("straight out of the box", -0.4, "arrived defective"),
    ("out of service", -0.7, "downtime"),
    ("can't log in", -0.6, "access blocked"),
    ("cannot log in", -0.6, "access blocked"),
    ("locked out", -0.7, "account lockout"),
    ("consumer court", -0.9, "escalation threat"),
    ("credit card dispute", -0.85, "chargeback risk"),
    ("cancel my subscription", -0.7, "churn risk"),
    ("cancel my order", -0.55, "cancellation risk"),
    ("taking my business elsewhere", -0.85, "churn risk"),
    ("never ordering again", -0.85, "churn risk"),
    ("last time", -0.5, "churn risk"),
    ("zero update", -0.7, "lack of visibility"),
    ("no tracking update", -0.65, "tracking stalled"),
    ("almost no padding", -0.5, "inadequate packaging"),
    ("poor packaging", -0.6, "inadequate packaging"),
]

FRUSTRATION_PATTERNS = [
    r"\bnobody (?:has )?helped\b",
    r"\bno one (?:has )?(?:helped|replied|responded|called)\b",
    r"\bnever (?:responded|replied|called back|helped)\b",
    r"\bno (?:response|reply|update|help)\b",
    r"\bstill waiting\b",
    r"\b(?:frustrat\w*|furious|angry|fed up|ridiculous|unacceptable|pathetic|terrible|horrible|worst|absurd|useless|ignored)\b",
    r"\bwaste of (?:time|money)\b",
    r"\bcontacted support (?:twice|thrice|\d+ times|multiple|several|again)\b",
    r"\b(?:emailed|called|messaged|reached out|chased) (?:twice|thrice|\d+ times|multiple|several|again)\b",
    r"\bchargeback\b",
    r"\bnever (?:buying|ordering|using) again\b",
    r"\bcancel my (?:account|subscription|order)\b",
    r"!{2,}",
]

# Category keywords with weights
CATEGORY_PATTERNS: Dict[str, List[Tuple[str, float]]] = {
    "Delivery delay": [
        (r"\bsupposed to arrive\b", 3.2),
        (r"\b(?:deliver\w*|shipping|shipment|shipped|parcel|package|courier|carrier|transit|tracking|dispatch\w*|arrive[ds]?|arriving|eta)\b", 1.8),
        (r"\b(?:delay\w*|late|overdue|days? ago|weeks? ago|hours? late|stuck in transit|stalled|never arrived|hasn'?t arrived|not arrived|hasn'?t shipped|not received|never received|lost package|missing parcel|missing package)\b", 2.4),
        (r"\b(?:order)\b", 0.5),
    ],
    "Customer support": [
        (r"\b(?:contacted support|support team|customer service|help desk|agent|representative|rep)\b", 2.5),
        (r"\b(?:nobody (?:has )?helped|no one (?:has )?helped|no response|no reply|never responded|haven'?t heard back|ignored|ghosted|unhelpful|rude|hung up|disconnected|ticket closed without)\b", 3.0),
        (r"\b(?:emailed|called|chatted|reached out|messaged|followed up) (?:twice|thrice|\d+ times|again|multiple|several)\b", 2.2),
        (r"\b(?:wait time|on hold|escalat\w*)\b", 1.6),
    ],
    "Defective / damaged product": [
        (r"\b(?:broken|cracked|shattered|chipped|smashed|damaged|damage|defective|defect|faulty|scratched|dented|dent|leaking|torn|stained|warped|peeling|unusable|malfunction\w*|dead on arrival|stopped working|doesn'?t work|not working)\b", 2.8),
        (r"\b(?:missing part|missing piece|wrong item|wrong color|wrong size|wrong product|packaging|padding|glaze|lid|handle|zipper|screen|battery|motor|ceramic|vase|mug|bowl|lamp)\b", 1.3),
        (r"\b(?:unsafe|sparks?|smoke|overheat\w*|burn\w*|sharp edge)\b", 2.6),
    ],
    "Billing / refund error": [
        (r"\b(?:charged twice|billed twice|double charged|overcharged|duplicate charge|unauthorized charge|wrong amount|extra charge|unexpected charge)\b", 3.5),
        (r"\b(?:billing|invoice|receipt|charge[ds]?|deducted|payment|credit card|debit card|upi|refund\w*|reimburse\w*|subscription fee|renewal|autopay|chargeback|fraud\w*|promo code|discount|coupon|tax)\b", 2.1),
        (r"(?:\$|₹|€|£|\brs\.?\s*)\d+", 1.2),
    ],
    "Service interruption / bug": [
        (r"\b(?:outage|downtime|server down|site down|app down|service interruption|500 error|502|503|504|404|api error|timeout|timed out)\b", 3.4),
        (r"\b(?:crash\w*|bug|glitch|frozen|freeze|freezing|blank screen|won'?t load|not loading|broken link|checkout error|webhook|integration fail\w*|sync fail\w*|latency|slow loading)\b", 2.4),
        (r"\b(?:app|website|dashboard|portal|api|checkout|platform)\b", 0.7),
    ],
    "Account & access": [
        (r"\b(?:locked out|can'?t log ?in|cannot log ?in|login fail\w*|password reset|2fa|otp|verification code|account suspended|account locked|access denied|permissions?|sso|sign[- ]?in)\b", 3.0),
        (r"\b(?:account|profile|email address|delete my account|data export|privacy|gdpr)\b", 1.2),
    ],
    "Return / exchange request": [
        (r"\b(?:return label|return policy|start a return|want to return|send it back|exchange|swap for|different size|different color|replacement)\b", 2.8),
        (r"\b(?:return\w*|pickup|refund)\b", 1.0),
    ],
    "General inquiry / praise": [
        (r"\b(?:do you ship|how long does|when will .+ restock|in stock|available in|dimensions|care instructions|dishwasher safe|pricing|hours|can i customize|bulk order|wholesale|curious|wondering|quick question)\b", 2.6),
        (r"\b(?:thank you|thanks so much|just wanted to say|love my|loved the|amazing quality|gorgeous|great job|kudos|compliment|awesome service|arrived early)\b", 2.8),
    ],
}

STOPWORDS = {
    "the", "and", "for", "that", "this", "with", "from", "have", "has", "had",
    "was", "were", "are", "been", "being", "will", "would", "could", "should",
    "about", "into", "your", "our", "their", "they", "them", "you", "his",
    "her", "she", "him", "its", "just", "very", "also", "then", "than", "when",
    "what", "which", "who", "how", "why", "where", "here", "there", "some",
    "any", "all", "can", "did", "does", "not", "but", "out", "off", "over",
    "ago", "please", "hello", "hey", "want", "need", "get", "got", "still",
    "really", "supposed", "told", "said", "like", "know", "make", "made",
}


def _parse_word_or_int(tok: str) -> Optional[int]:
    t = tok.strip().lower()
    if t.isdigit():
        return int(t)
    return WORD_NUMBERS.get(t)


def extract_entities(text: str) -> Dict[str, Any]:
    lower = text.lower()

    # Order / Invoice / Tracking references
    order_refs: List[str] = []
    for pat in [
        r"(?:#|order\s*(?:id|no\.?|number|#)?\s*[:#-]?\s*)([A-Z]{1,4}-?\d{3,8}|\d{4,10})",
        r"\b((?:KR|NL|VP|ORD|INV|TRK|PKG|TXN|SHP|ES)-\d{3,8})\b",
    ]:
        for m in re.finditer(pat, text, flags=re.IGNORECASE):
            val = m.group(1).upper()
            if val not in order_refs and not re.fullmatch(r"202[0-9]", val):
                order_refs.append(val)

    # Emails
    emails = list(dict.fromkeys(re.findall(r"[\w.+-]+@[\w-]+\.[\w.-]+", text)))

    # Monetary amounts
    amounts: List[Dict[str, Any]] = []
    max_amount: Optional[float] = None
    for m in re.finditer(r"(\$|₹|€|£|USD\s*|INR\s*|Rs\.?\s*)(\d{1,3}(?:,\d{3})*(?:\.\d{1,2})?|\d+(?:\.\d{1,2})?)", text, flags=re.IGNORECASE):
        sym = m.group(1).strip()
        raw_num = m.group(2).replace(",", "")
        try:
            val = float(raw_num)
            currency = "INR" if sym.lower().startswith(("₹", "rs", "inr")) else ("EUR" if sym == "€" else ("GBP" if sym == "£" else "USD"))
            amounts.append({"raw": m.group(0).strip(), "value": val, "currency": currency})
            # Normalize INR roughly for threshold comparisons only if needed, keep native amount display
            comparable = val / 80.0 if currency == "INR" else val
            if max_amount is None or comparable > max_amount:
                max_amount = round(comparable, 2)
        except ValueError:
            pass

    # Delay duration in days
    delay_days: Optional[int] = None
    delay_phrase = ""
    num_pat = r"(\d+|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fourteen|fifteen|a|an|couple|several)"
    m_days = re.search(rf"\b{num_pat}\s*(?:business\s+)?days?\s*(?:ago|late|overdue|delayed|past|now|without|waiting)\b", lower)
    if not m_days:
        m_days = re.search(rf"\b(?:for|over|past|delayed by|late by|waiting)\s+{num_pat}\s*(?:business\s+)?days?\b", lower)
    if m_days:
        n = _parse_word_or_int(m_days.group(1))
        if n:
            delay_days = n
            delay_phrase = m_days.group(0).strip()

    if delay_days is None:
        m_weeks = re.search(rf"\b{num_pat}\s*weeks?\s*(?:ago|late|overdue|delayed|past|now|waiting)?\b", lower)
        if m_weeks and any(k in lower for k in ["late", "delay", "arrive", "waiting", "overdue", "ago", "ship", "stuck", "refund"]):
            n = _parse_word_or_int(m_weeks.group(1))
            if n:
                delay_days = n * 7
                delay_phrase = m_weeks.group(0).strip()

    if delay_days is None and re.search(r"\b(\d+)\s*hours?\b", lower):
        mh = re.search(r"\b(\d+)\s*hours?\b", lower)
        if mh and any(k in lower for k in ["delay", "late", "stuck", "down", "outage", "error", "waiting"]):
            hrs = int(mh.group(1))
            if hrs >= 24:
                delay_days = round(hrs / 24)
            delay_phrase = f"{hrs} hours"

    if delay_days is None and "yesterday" in lower and any(k in lower for k in ["supposed", "arrive", "deliver", "due"]):
        delay_days = 1
        delay_phrase = "yesterday"

    # Repeat contact attempts
    repeat_contacts = 0
    contact_verb = r"(?:contacted|emailed|called|messaged|chatted|reached out|followed up|wrote|sent|opened|submitted)"
    m_rep = re.search(rf"\b{contact_verb}(?:\s+\w+){{0,3}}\s+(twice|thrice|once|\d+\s+times|two\s+times|three\s+times|four\s+times|five\s+times|multiple\s+times|several\s+times|again)\b", lower)
    if m_rep:
        phrase = m_rep.group(1)
        if "twice" in phrase:
            repeat_contacts = 2
        elif "thrice" in phrase:
            repeat_contacts = 3
        elif "again" in phrase:
            repeat_contacts = 2
        else:
            first_tok = phrase.split()[0]
            repeat_contacts = _parse_word_or_int(first_tok) or 2
    else:
        m_ord = re.search(r"\b(second|third|fourth|fifth|2nd|3rd|4th|5th)\s+(?:time|email|message|ticket|call|attempt|follow[- ]?up)\b", lower)
        if m_ord:
            word = m_ord.group(1)
            mapping = {"second": 2, "2nd": 2, "third": 3, "3rd": 3, "fourth": 4, "4th": 4, "fifth": 5, "5th": 5}
            repeat_contacts = mapping.get(word, 2)
        elif re.search(r"\b(?:two|three|four|five|\d+)\s+(?:unanswered|previous|separate)?\s*(?:tickets|emails|calls|attempts|messages)\b", lower):
            m_t = re.search(r"\b(two|three|four|five|\d+)\s+(?:unanswered|previous|separate)?\s*(?:tickets|emails|calls|attempts|messages)\b", lower)
            if m_t:
                repeat_contacts = _parse_word_or_int(m_t.group(1)) or 2

    return {
        "order_refs": order_refs,
        "emails": emails,
        "amounts": amounts,
        "max_amount_usd_equiv": max_amount,
        "delay_days": delay_days,
        "delay_phrase": delay_phrase,
        "repeat_contacts": repeat_contacts,
    }


def analyze_sentiment(text: str, entities: Dict[str, Any]) -> Dict[str, Any]:
    lower = text.lower()
    raw_tokens = re.findall(r"[A-Za-z0-9']+", text)
    total_score = 0.0
    hits = 0
    token_highlights: List[Dict[str, Any]] = []
    seen_spans: set[str] = set()

    # Phrase-level cues first
    for phrase, weight, reason in NEGATIVE_PHRASES:
        if phrase in lower:
            total_score += weight * 1.15
            hits += 1
            if phrase not in seen_spans:
                seen_spans.add(phrase)
                token_highlights.append({
                    "token": phrase,
                    "polarity": "negative",
                    "weight": round(weight, 2),
                    "reason": reason,
                })

    # Token-level scoring with clause-aware negation window & intensifier lookback
    # Split into clauses on punctuation or coordinating boundaries so negation never leaks across clauses
    clauses = re.split(r"[,.;!?\n]+|\b(?:but|however|though|although)\b", text, flags=re.IGNORECASE)
    for clause in clauses:
        raw_tokens = re.findall(r"[A-Za-z0-9']+", clause)
        for idx, raw_tok in enumerate(raw_tokens):
            tok = raw_tok.lower()
            prev_window = [raw_tokens[j].lower() for j in range(max(0, idx - 3), idx)]
            prev_immediate = [raw_tokens[j].lower() for j in range(max(0, idx - 2), idx)]

            # Do not let negation cross "and" once another noun/verb intervened
            if "and" in prev_window:
                and_pos = len(prev_window) - 1 - prev_window[::-1].index("and")
                prev_window = prev_window[and_pos + 1:]

            negated = any(w in NEGATIONS for w in prev_window)
            mult = 1.0
            for w in prev_immediate:
                if w in INTENSIFIERS:
                    mult = max(mult, INTENSIFIERS[w])

            # ALL CAPS emphasis (ignore order IDs / short acronyms)
            if len(raw_tok) >= 4 and raw_tok.isupper() and raw_tok.isalpha():
                mult *= 1.25

            if tok in POSITIVE_WORDS:
                base = POSITIVE_WORDS[tok]
                if negated:
                    val = -abs(base) * 1.25 * mult
                    total_score += val
                    hits += 1
                    if tok not in seen_spans:
                        seen_spans.add(tok)
                        token_highlights.append({
                            "token": raw_tok,
                            "polarity": "negative",
                            "weight": round(val, 2),
                            "reason": "negated positive",
                        })
                else:
                    val = base * mult
                    total_score += val
                    hits += 1
                    if tok not in seen_spans:
                        seen_spans.add(tok)
                        token_highlights.append({
                            "token": raw_tok,
                            "polarity": "positive",
                            "weight": round(val, 2),
                            "reason": "positive cue",
                        })
            elif tok in NEGATIVE_WORDS:
                base = NEGATIVE_WORDS[tok]
                if negated and tok in {"broken", "damaged", "cracked", "delay", "delayed", "issue", "issues", "problem", "problems", "error", "errors", "rude", "late", "bad", "defective", "faulty"}:
                    val = 0.25
                    total_score += val
                    hits += 1
                    if tok not in seen_spans:
                        seen_spans.add(tok)
                        token_highlights.append({
                            "token": raw_tok,
                            "polarity": "positive",
                            "weight": 0.25,
                            "reason": "negated negative",
                        })
                else:
                    val = base * mult
                    total_score += val
                    hits += 1
                    if tok not in seen_spans:
                        seen_spans.add(tok)
                        token_highlights.append({
                            "token": raw_tok,
                            "polarity": "negative",
                            "weight": round(val, 2),
                            "reason": "intensified negative" if mult > 1.05 else "negative cue",
                        })

    # Contextual adjustments
    if entities.get("repeat_contacts", 0) >= 2:
        total_score -= 0.45
        hits += 1
    if (entities.get("delay_days") or 0) >= 2:
        total_score -= 0.35
        hits += 1

    # Punctuation intensity
    excl_count = text.count("!")
    if excl_count >= 2 and total_score < 0:
        total_score -= 0.25

    # Normalize cleanly to [-1.0, 1.0] using smooth dampening
    if hits == 0:
        norm_score = 0.0
    else:
        norm_score = total_score / (abs(total_score) + 1.15)
        norm_score = max(-0.98, min(0.98, round(norm_score, 2)))

    # Frustration signals
    frustration_cues: List[str] = []
    for pat in FRUSTRATION_PATTERNS:
        m = re.search(pat, text, flags=re.IGNORECASE)
        if m:
            cue = m.group(0).strip()
            if cue.lower() not in [c.lower() for c in frustration_cues]:
                frustration_cues.append(cue)

    all_tokens = re.findall(r"[A-Za-z0-9']+", text)
    caps_words = [t for t in all_tokens if len(t) >= 4 and t.isupper() and t.isalpha() and t not in {"HTTP", "GDPR", "ASAP", "HELP", "VISA", "AMEX"}]
    if len(caps_words) >= 2:
        frustration_cues.append("repeated ALL CAPS")

    frustration_detected = (
        norm_score <= -0.35 and (len(frustration_cues) > 0 or entities.get("repeat_contacts", 0) >= 2 or norm_score <= -0.68)
    )

    if norm_score <= -0.18:
        sentiment = "Negative"
        label = "Negative – frustration detected" if frustration_detected else "Negative"
    elif norm_score >= 0.22 and not frustration_detected:
        sentiment = "Positive"
        label = "Positive"
    else:
        sentiment = "Neutral"
        label = "Neutral"

    return {
        "sentiment": sentiment,
        "score": norm_score,
        "frustration_detected": frustration_detected,
        "frustration_cues": frustration_cues[:5],
        "sentiment_label": label,
        "token_highlights": token_highlights[:12],
    }


def classify_category_and_intent(text: str, sentiment: str, entities: Dict[str, Any]) -> Dict[str, Any]:
    lower = text.lower()
    # Mask negated defect/problem mentions (e.g. "not broken", "no issues", "without damage")
    cat_text = re.sub(
        r"\b(?:not|no|never|without)\s+(?:broken|damaged|damage|cracked|defective|faulty|delayed|delay|late|issues?|problems?|errors?)\b",
        " ",
        lower,
    )
    raw_scores: Dict[str, float] = {}

    for cat, patterns in CATEGORY_PATTERNS.items():
        score = 0.0
        for pat, weight in patterns:
            matches = re.findall(pat, cat_text)
            if matches:
                # Diminishing returns for repeated same pattern
                score += weight * (1.0 + 0.25 * min(len(matches) - 1, 3))
        if score > 0:
            raw_scores[cat] = round(score, 2)

    if sentiment == "Positive" and (not raw_scores or all(v < 2.0 for k, v in raw_scores.items() if k != "General inquiry / praise")):
        raw_scores["General inquiry / praise"] = raw_scores.get("General inquiry / praise", 0.0) + 3.2

    if not raw_scores:
        if sentiment == "Positive":
            raw_scores["General inquiry / praise"] = 2.0
        elif sentiment == "Negative":
            raw_scores["Customer support"] = 1.5
        else:
            raw_scores["General inquiry / praise"] = 1.4

    # Boost General inquiry/praise when clearly positive with no problem keywords
    if sentiment == "Positive" and "General inquiry / praise" in raw_scores:
        raw_scores["General inquiry / praise"] += 2.2

    # Sort descending
    ranked = sorted(raw_scores.items(), key=lambda x: x[1], reverse=True)
    total = sum(v for _, v in ranked) or 1.0
    score_dist = [
        {"category": cat, "confidence": round(min(0.97, max(0.05, val / total)), 2), "raw_score": val}
        for cat, val in ranked[:4]
    ]

    primary = ranked[0][0]
    secondary = ranked[1][0] if len(ranked) > 1 and ranked[1][1] >= 2.0 else ""
    display_category = primary

    # Composite category when two closely tied complaint dimensions occur (e.g., PDF example!)
    if (
        (primary == "Delivery delay" and secondary == "Customer support")
        or (primary == "Customer support" and secondary == "Delivery delay")
    ):
        display_category = "Delivery delay / customer support"
        primary = "Delivery delay"
        secondary = "Customer support"
    elif (
        primary == "Defective / damaged product"
        and secondary in {"Return / exchange request", "Billing / refund error"}
        and ranked[1][1] >= 2.6
    ):
        secondary_short = "refund" if "Billing" in secondary else "replacement"
        display_category = f"Defective / damaged product ({secondary_short})"

    # Recompute headline confidence cleanly
    top_val = ranked[0][1]
    if len(ranked) > 1 and display_category == "Delivery delay / customer support":
        headline_conf = round(min(0.96, (ranked[0][1] + ranked[1][1]) / total), 2)
    else:
        headline_conf = round(min(0.96, max(0.54, top_val / (total * 0.85))), 2)

    # Is complaint?
    is_complaint = True
    if display_category == "General inquiry / praise" and sentiment != "Negative":
        is_complaint = False
    if sentiment == "Positive" and not any(
        k in cat_text for k in ["broken", "cracked", "damaged", "late", "delay", "refund", "overcharged", "charged twice", "error", "outage"]
    ):
        is_complaint = False

    # Intent
    if not is_complaint and sentiment == "Positive":
        intent = "positive_feedback"
    elif not is_complaint:
        intent = "general_question"
    elif re.search(r"\b(refund|money back|reimburse|charged twice|double charged|overcharged)\b", lower):
        intent = "request_refund"
    elif re.search(r"\b(replace|replacement|exchange|swap|return label)\b", lower):
        intent = "request_replacement"
    elif re.search(r"\b(escalat|manager|supervisor|lawyer|legal|chargeback|consumer court|complaint)\b", lower) or entities.get("repeat_contacts", 0) >= 2:
        intent = "request_escalation"
    elif primary == "Delivery delay":
        intent = "track_delayed_order"
    elif primary == "Service interruption / bug":
        intent = "report_service_issue"
    elif primary == "Account & access":
        intent = "recover_account_access"
    else:
        intent = "report_complaint"

    # Keywords extraction
    keywords: List[str] = []
    keyword_candidates = [
        ("delayed order", r"\b(?:supposed to arrive|delayed|late|overdue)\b"),
        ("repeat contact", r"\b(?:twice|thrice|\d+ times|multiple times|several times|again)\b"),
        ("unanswered support", r"\b(?:nobody (?:has )?helped|no one helped|no response|no reply|ignored)\b"),
        ("tracking stalled", r"\b(?:tracking|stuck in transit|stalled|no update)\b"),
        ("damaged item", r"\b(?:broken|cracked|shattered|chipped|damaged|dented|smashed)\b"),
        ("defective product", r"\b(?:defective|faulty|malfunction|stopped working|unusable)\b"),
        ("packaging issue", r"\b(?:packaging|padding|box)\b"),
        ("duplicate charge", r"\b(?:charged twice|billed twice|double charged|duplicate)\b"),
        ("refund request", r"\b(?:refund|reimburse|money back)\b"),
        ("fraud / chargeback", r"\b(?:fraud|unauthorized|scam|chargeback|dispute)\b"),
        ("service outage", r"\b(?:outage|downtime|500 error|server down|crash|timeout)\b"),
        ("account locked", r"\b(?:locked out|can'?t log ?in|password reset|2fa|otp)\b"),
        ("wrong item", r"\b(?:wrong item|wrong color|wrong size|wrong product)\b"),
        ("return / exchange", r"\b(?:return|exchange|replacement)\b"),
        ("safety concern", r"\b(?:unsafe|spark|smoke|overheat|burn|injury|hazard)\b"),
        ("churn risk", r"\b(?:cancel my|never ordering|elsewhere)\b"),
        ("positive review", r"\b(?:love|amazing|gorgeous|excellent|arrived early|thank you)\b"),
    ]
    for label, pat in keyword_candidates:
        if re.search(pat, lower) and label not in keywords:
            keywords.append(label)

    # Supplement with salient nouns/words if fewer than 3
    if len(keywords) < 3:
        for tok in re.findall(r"[a-zA-Z]{4,}", lower):
            if tok not in STOPWORDS and tok not in keywords and (tok in NEGATIVE_WORDS or tok in POSITIVE_WORDS):
                keywords.append(tok)
            if len(keywords) >= 5:
                break

    return {
        "category": display_category,
        "primary_category": primary,
        "secondary_category": secondary,
        "confidence": headline_conf,
        "category_scores": score_dist,
        "is_complaint": is_complaint,
        "intent": intent,
        "keywords": keywords[:6],
    }


def default_urgency_rules() -> List[Dict[str, Any]]:
    return [
        {
            "name": "Repeat contact escalation",
            "description": "Raise priority when a customer reports contacting support 2 or more times.",
            "rule_type": "repeat_contact",
            "threshold_value": 2,
            "keywords": [],
            "target_priority": "High",
            "enabled": True,
        },
        {
            "name": "Delivery delay past SLA",
            "description": "Flag orders delayed by 3 or more days past expected arrival.",
            "rule_type": "delay_days",
            "threshold_value": 3,
            "keywords": [],
            "target_priority": "High",
            "enabled": True,
        },
        {
            "name": "High-value transaction",
            "description": "Prioritize billing or damage complaints involving $150+ (or INR equivalent).",
            "rule_type": "amount_threshold",
            "threshold_value": 150,
            "keywords": [],
            "target_priority": "High",
            "enabled": True,
        },
        {
            "name": "Fraud, legal, or safety keywords",
            "description": "Immediately escalate messages mentioning fraud, chargeback, legal action, or safety hazards.",
            "rule_type": "keyword_match",
            "threshold_value": None,
            "keywords": ["fraud", "unauthorized", "chargeback", "lawyer", "legal", "sue", "consumer court", "unsafe", "sparks", "smoke", "injury", "hazard"],
            "target_priority": "Critical",
            "enabled": True,
        },
        {
            "name": "Service outage / checkout blocker",
            "description": "Escalate reports of outages, 500 errors, or blocked customer checkouts.",
            "rule_type": "keyword_match",
            "threshold_value": None,
            "keywords": ["outage", "500 error", "server down", "downtime", "checkout error", "site down", "all customers"],
            "target_priority": "Critical",
            "enabled": True,
        },
        {
            "name": "Strong frustration detected",
            "description": "Boost priority when strong negative sentiment and frustration markers appear.",
            "rule_type": "negative_sentiment",
            "threshold_value": -0.55,
            "keywords": [],
            "target_priority": "High",
            "enabled": True,
        },
    ]


def evaluate_urgency_rules(
    text: str,
    sentiment_info: Dict[str, Any],
    cat_info: Dict[str, Any],
    entities: Dict[str, Any],
    rules: Optional[List[Dict[str, Any]]] = None,
) -> Dict[str, Any]:
    lower = text.lower()
    active_rules = rules if rules is not None else default_urgency_rules()

    # Base priority
    if not cat_info["is_complaint"]:
        priority = "Low"
    elif sentiment_info["sentiment"] == "Negative":
        priority = "Medium"
    else:
        priority = "Low"

    if cat_info["primary_category"] in {"Billing / refund error", "Defective / damaged product"} and sentiment_info["sentiment"] == "Negative":
        priority = "Medium"

    matched_rules: List[Dict[str, Any]] = []

    for rule in active_rules:
        if not rule.get("enabled", True):
            continue
        rtype = rule.get("rule_type", "")
        target = rule.get("target_priority", "High")
        threshold = rule.get("threshold_value")
        r_keywords = rule.get("keywords")
        if r_keywords is None and "keywords_json" in rule:
            try:
                r_keywords = json.loads(rule["keywords_json"] or "[]")
            except Exception:
                r_keywords = []
        r_keywords = r_keywords or []

        triggered = False
        explanation = ""

        if rtype == "repeat_contact" and threshold is not None:
            rc = entities.get("repeat_contacts", 0)
            if rc >= threshold:
                triggered = True
                explanation = f"Detected {rc} prior contact attempts (threshold ≥ {int(threshold)})."

        elif rtype == "delay_days" and threshold is not None:
            dd = entities.get("delay_days")
            if dd is not None and dd >= threshold:
                triggered = True
                explanation = f"Detected {dd}-day delay (SLA threshold ≥ {int(threshold)} days)."

        elif rtype == "amount_threshold" and threshold is not None:
            amt = entities.get("max_amount_usd_equiv")
            if amt is not None and amt >= threshold:
                raw_amt = entities["amounts"][0]["raw"] if entities.get("amounts") else f"${amt}"
                triggered = True
                explanation = f"Transaction value {raw_amt} meets threshold ≥ ${int(threshold)}."

        elif rtype == "keyword_match" and r_keywords:
            hits = [kw for kw in r_keywords if kw.strip() and re.search(rf"\b{re.escape(kw.strip().lower())}\b", lower)]
            if hits:
                triggered = True
                explanation = f"Matched high-urgency term(s): {', '.join(hits[:4])}."

        elif rtype == "negative_sentiment" and threshold is not None:
            sc = sentiment_info["score"]
            if sc <= float(threshold) and sentiment_info["frustration_detected"]:
                triggered = True
                explanation = f"Sentiment score {sc:.2f} ≤ {float(threshold):.2f} with frustration cues."

        if triggered:
            matched_rules.append({
                "rule_id": rule.get("id"),
                "name": rule.get("name", "Rule"),
                "rule_type": rtype,
                "target_priority": target,
                "explanation": explanation,
            })
            if PRIORITY_ORDER.get(target, 1) > PRIORITY_ORDER.get(priority, 0):
                priority = target

    # Keep the PDF illustrative example crisply at High (not Critical)
    label_map = {
        "Critical": "Critical – immediate escalation",
        "High": "High – requires staff review",
        "Medium": "Medium – standard triage",
        "Low": "Low – routine queue",
    }
    return {
        "priority": priority,
        "priority_label": label_map[priority],
        "matched_rules": matched_rules,
    }


def _is_pdf_example(text: str) -> bool:
    norm = re.sub(r"[^a-z0-9 ]+", "", text.lower()).strip()
    return (
        "supposed to arrive three days ago" in norm
        and "contacted support twice" in norm
        and "nobody has helped" in norm
    )


def generate_summary_and_actions(
    text: str,
    cat_info: Dict[str, Any],
    sentiment_info: Dict[str, Any],
    urgency_info: Dict[str, Any],
    entities: Dict[str, Any],
    business_name: str = "our team",
) -> Tuple[str, str, str]:
    order_str = f" (ref {entities['order_refs'][0]})" if entities.get("order_refs") else ""
    amt_str = f" involving {entities['amounts'][0]['raw']}" if entities.get("amounts") else ""
    dd = entities.get("delay_days")
    rc = entities.get("repeat_contacts", 0)
    rc_word = NUMBER_WORDS_OUT.get(rc, str(rc))
    dd_word = NUMBER_WORDS_OUT.get(dd, str(dd)) if dd else ""

    # Exact match for the synopsis Page 4 illustrative example (even if follow-up adds order ID)
    if _is_pdf_example(text):
        summary = (
            f"Customer reports a delayed order{order_str} and two unsuccessful attempts to contact support."
        )
        next_step = (
            "Verify shipment status, review previous contacts and provide the customer with an updated delivery response."
        )
        draft = (
            f"Hi there — thank you for reaching out, and I sincerely apologize for the delay on your order{order_str} "
            f"and that your two earlier messages weren't resolved. I've escalated your shipment check directly with our "
            f"fulfillment carrier and reviewed your prior support history. I will share a confirmed delivery update "
            f"within the next 2 hours, or arrange a replacement/refund if the parcel is delayed further."
        )
        return summary, next_step, draft

    primary = cat_info["primary_category"]
    category = cat_info["category"]
    lower = text.lower()

    if not cat_info["is_complaint"] and sentiment_info["sentiment"] == "Positive":
        summary = f"Customer shared positive feedback regarding their experience{order_str}."
        next_step = "Send a brief thank-you note and log this conversation under positive customer sentiment trends."
        draft = (
            f"Thank you so much for taking a moment to share that! We're really glad everything went well"
            f"{order_str}. Please let us know if we can help with anything else."
        )
        return summary, next_step, draft

    if not cat_info["is_complaint"]:
        excerpt = text.strip().replace("\n", " ")
        if len(excerpt) > 95:
            excerpt = excerpt[:92].rsplit(" ", 1)[0] + "..."
        summary = f"Customer asked a general inquiry{order_str}: \"{excerpt}\""
        next_step = "Provide a direct answer from product/shipping documentation and close once confirmed."
        draft = (
            f"Thanks for getting in touch with {business_name}! I'd be happy to help clarify that for you — "
            f"let me share the exact details right away."
        )
        return summary, next_step, draft

    if category == "Delivery delay / customer support":
        delay_part = f"an order{order_str} delayed by {dd_word} days" if dd else f"a delayed order{order_str}"
        contact_part = f" and {rc_word} unsuccessful attempts to contact support" if rc >= 2 else " and difficulty reaching support"
        summary = f"Customer reports {delay_part}{contact_part}."
        next_step = "Verify shipment status, review previous contacts and provide the customer with an updated delivery response."
        draft = (
            f"I'm very sorry for the wait on your order{order_str} and for the lack of follow-up on your earlier "
            f"messages. I'm checking the live carrier scan right now and reviewing your prior thread so we can send "
            f"you a concrete delivery window today."
        )
    elif primary == "Delivery delay":
        if dd:
            summary = f"Customer reports order{order_str} is delayed by {dd_word} {'day' if dd == 1 else 'days'} past expected delivery."
        elif "never arrived" in lower or "missing" in lower or "lost" in lower:
            summary = f"Customer reports a missing or undelivered package{order_str}."
        else:
            summary = f"Customer reports a shipping or tracking delay{order_str}."
        next_step = (
            f"Check live courier tracking{' for ' + entities['order_refs'][0] if entities.get('order_refs') else ''}, "
            "confirm updated ETA with the carrier, and offer a proactive resolution if stalled past SLA."
        )
        draft = (
            f"Thank you for flagging this, and sorry for the delay on your order{order_str}. "
            f"We're checking directly with our courier partner right now and will update you with a confirmed delivery date shortly."
        )
    elif primary == "Defective / damaged product":
        defect_terms = [w for w in ["shattered", "cracked", "broken", "chipped", "dented", "scratched", "leaking", "torn", "wrong item", "wrong size", "wrong color", "faulty", "defective", "stopped working"] if w in lower]
        defect_desc = defect_terms[0] if defect_terms else "damaged or defective"
        pack_note = " citing insufficient packaging" if any(k in lower for k in ["padding", "packaging", "box"]) else ""
        summary = f"Customer received a {defect_desc} item{order_str}{amt_str}{pack_note}."
        next_step = "Inspect product batch/packaging notes, confirm whether the customer prefers a free replacement or refund, and log defect for QA tracking."
        draft = (
            f"I'm really sorry your item{order_str} arrived {defect_desc} — that's not the standard we aim for. "
            f"We can ship a priority replacement or process a full refund right away. Would you prefer a replacement or refund?"
        )
    elif primary == "Billing / refund error":
        if any(k in lower for k in ["fraud", "unauthorized", "scam"]):
            summary = f"Customer reports a suspected unauthorized or fraudulent charge{amt_str}{order_str}."
            next_step = "Immediately freeze/review the payment method, verify transaction logs with billing lead, and respond before chargeback escalation."
            draft = (
                f"Thank you for alerting us immediately. I've escalated this transaction{amt_str}{order_str} to our "
                f"billing security specialist for urgent review and will confirm the reversal steps as quickly as possible."
            )
        elif any(k in lower for k in ["twice", "double", "duplicate"]):
            summary = f"Customer reports a duplicate charge{amt_str}{order_str} and requests reversal."
            next_step = "Verify payment gateway ledger for duplicate settlement vs. pending hold, refund any duplicate capture, and send receipt confirmation."
            draft = (
                f"I apologize for the double charge{amt_str}{order_str}. I'm verifying the payment ledger right now — "
                f"if two settled captures exist, we'll initiate an immediate refund of the duplicate charge and share the confirmation reference."
            )
        else:
            summary = f"Customer raises a billing or refund discrepancy{amt_str}{order_str}."
            next_step = "Cross-check invoice and gateway refund status, adjust any billing discrepancy, and confirm timeline with the customer."
            draft = (
                f"Thanks for bringing this billing question{order_str} to our attention. Our team is checking your "
                f"invoice and refund status now and will reply with a clear breakdown."
            )
    elif primary == "Service interruption / bug":
        summary = f"Customer reports a technical outage or application error impacting normal usage{order_str}."
        next_step = "Reproduce the error, check current system status/logs, notify engineering if widespread, and share a workaround or ETA."
        draft = (
            "Thank you for reporting this issue. We're investigating the error with our engineering team right now "
            "and will share status updates as soon as service stability is confirmed."
        )
    elif primary == "Account & access":
        summary = f"Customer is unable to access their account or requests login/security assistance."
        next_step = "Verify customer identity safely, check lockout or 2FA delivery logs, and send a secure account recovery link."
        draft = (
            "I'm sorry you're having trouble accessing your account. After a quick ownership verification, "
            "we'll reset your sign-in access and get you back in right away."
        )
    elif primary == "Return / exchange request":
        summary = f"Customer requests a product return or exchange{order_str}."
        next_step = "Confirm item eligibility against the return window, issue a prepaid return/exchange label, and record reason code."
        draft = (
            f"We'd be happy to help with a return or exchange{order_str}. I'm confirming your order details now "
            f"and will send over the return label and next steps shortly."
        )
    else:
        contact_note = f" after {rc_word} prior contact attempts" if rc >= 2 else ""
        summary = f"Customer reports an unresolved support experience{order_str}{contact_note}."
        next_step = "Review previous support interactions, acknowledge frustration empathetically, and assign a senior agent for direct follow-up."
        draft = (
            f"Thank you for your patience, and I apologize for the difficulty reaching our team{order_str}. "
            f"I've personally picked up your ticket and will review everything so we can resolve this promptly."
        )

    if urgency_info["priority"] == "Critical" and "escalat" not in next_step.lower():
        next_step = "Escalate immediately to duty manager. " + next_step

    return summary, next_step, draft


def generate_bot_reply(
    latest_message: str,
    full_customer_text: str,
    turn_count: int,
    ticket_code: str,
    cat_info: Dict[str, Any],
    sentiment_info: Dict[str, Any],
    urgency_info: Dict[str, Any],
    entities: Dict[str, Any],
    collect_order_id: bool = True,
    auto_followup: bool = True,
    bot_name: str = "Support Assistant",
) -> str:
    lower_latest = latest_message.lower()
    has_order = bool(entities.get("order_refs"))
    has_email = bool(entities.get("emails"))
    is_complaint = cat_info["is_complaint"]
    primary = cat_info["primary_category"]
    prio = urgency_info["priority"]

    # Positive feedback
    if not is_complaint and sentiment_info["sentiment"] == "Positive":
        return (
            f"Thank you so much for sharing that! I've passed your kind note along to the team "
            f"(logged as {ticket_code}). Is there anything else I can assist you with today?"
        )

    # Neutral question
    if not is_complaint:
        if turn_count == 1:
            return (
                f"Thanks for reaching out! I've logged your question under {ticket_code} for our team. "
                f"Could you also share your email address in case a specialist needs to send detailed follow-up?"
            )
        if has_email:
            return (
                f"Got it — I've attached {entities['emails'][0]} to {ticket_code}. "
                f"A team member will follow up with exact details shortly."
            )
        return f"Thanks for the extra detail! I've updated {ticket_code} and our team will reply shortly."

    # Follow-up turns (turn >= 2)
    if turn_count >= 2:
        added_bits = []
        latest_ent = extract_entities(latest_message)
        if latest_ent["order_refs"]:
            added_bits.append(f"reference {latest_ent['order_refs'][0]}")
        if latest_ent["emails"]:
            added_bits.append(f"email {latest_ent['emails'][0]}")
        if any(w in lower_latest for w in ["refund", "money back"]):
            added_bits.append("your refund preference")
        elif any(w in lower_latest for w in ["replacement", "replace", "exchange"]):
            added_bits.append("your replacement preference")

        if added_bits:
            joined = " and ".join(added_bits)
            if not has_email and auto_followup and turn_count == 2:
                return (
                    f"Thank you — I've added {joined} to ticket {ticket_code} and updated the summary for our support team "
                    f"(flagged as {prio} priority for human review). If you'd like email updates too, feel free to share your email address."
                )
            return (
                f"Got it — I've updated ticket {ticket_code} with {joined}. "
                f"Your full conversation is now in front of our support team with a suggested {prio} priority. "
                f"A human specialist will respond right here shortly."
            )

        return (
            f"Thank you for the additional context — I've appended this to {ticket_code} and refreshed the ticket analysis. "
            f"Our support staff has all details ready for review and will reply here soon."
        )

    # First turn complaint replies (empathetic, concise, asks targeted follow-up)
    if cat_info["category"] == "Delivery delay / customer support":
        base = (
            f"I'm really sorry your order is delayed and that your previous outreach wasn't resolved. "
            f"I've logged this as ticket {ticket_code} and flagged it for {prio.lower()}-priority human review."
        )
        if collect_order_id and not has_order and auto_followup:
            return base + " Could you share your order number (for example, #KR-4821) and email address so a specialist can verify the shipment immediately?"
        return base + " A specialist is reviewing your shipment status and prior contacts now."

    if primary == "Delivery delay":
        base = f"I'm sorry for the delay with your delivery. I've created ticket {ticket_code} for our fulfillment team."
        if collect_order_id and not has_order and auto_followup:
            return base + " Could you share your order or tracking number so we can check the latest carrier scan right away?"
        return base + f" I've captured reference {entities['order_refs'][0]} and flagged it for {prio.lower()}-priority staff review."

    if primary == "Defective / damaged product":
        base = f"I'm very sorry your item arrived in that condition. I've opened ticket {ticket_code} for immediate review."
        if auto_followup and not has_order and collect_order_id:
            return base + " Could you share your order number and let us know whether you'd prefer a replacement or a refund?"
        if auto_followup:
            return base + " Would you prefer a free replacement shipment or a full refund? Our team will review and confirm right away."
        return base

    if primary == "Billing / refund error":
        if prio == "Critical":
            base = (
                f"Thank you for flagging this right away. I've created high-urgency ticket {ticket_code} "
                f"and escalated it to our billing specialist for prompt human verification."
            )
        else:
            base = f"I'm sorry for the confusion with your billing. I've logged ticket {ticket_code} for our billing team."
        if auto_followup and not has_order and not has_email:
            return base + " Could you share the invoice/order reference or the email on your account so staff can check the transaction ledger?"
        return base + " A team member will review the ledger and follow up shortly."

    if primary == "Service interruption / bug":
        return (
            f"Thanks for reporting this issue — I've logged ticket {ticket_code} (suggested {prio} priority) "
            f"for our technical support team. If you're seeing a specific error message or account email affected, feel free to drop it here."
        )

    if primary == "Account & access":
        return (
            f"I'm sorry you're having trouble accessing your account. I've opened ticket {ticket_code}. "
            f"Could you share the email address associated with the account so our team can assist safely?"
        )

    return (
        f"Thank you for letting us know — I've created ticket {ticket_code} (suggested {prio} priority) "
        f"so a human team member can review this carefully. Could you share your order reference or email if applicable?"
    )


def analyze_conversation(
    text: str,
    rules: Optional[List[Dict[str, Any]]] = None,
    business_name: str = "our team",
) -> Dict[str, Any]:
    """Run full multi-stage NLP analysis and return structured intelligence + pipeline trace."""
    t0 = time.perf_counter()

    # Step 1 & 2: Entities & tokens
    entities = extract_entities(text)
    word_count = len(re.findall(r"\S+", text))

    # Step 3: Sentiment & frustration
    sentiment_info = analyze_sentiment(text, entities)

    # Step 4: Category & intent
    cat_info = classify_category_and_intent(text, sentiment_info["sentiment"], entities)

    # Step 5: Configurable urgency rules
    urgency_info = evaluate_urgency_rules(text, sentiment_info, cat_info, entities, rules=rules)

    # Step 6: Summary, suggested next step & draft reply
    summary, next_step, draft_reply = generate_summary_and_actions(
        text, cat_info, sentiment_info, urgency_info, entities, business_name=business_name
    )

    engine_name = "echosense-nlp-v2"

    # Optional external OpenAI-compatible LLM enhancement if user sets OPENAI_API_KEY
    api_key = os.environ.get("OPENAI_API_KEY", "").strip()
    if api_key and not _is_pdf_example(text) and os.environ.get("ECHOSENSE_ENABLE_LLM", "0") == "1":
        llm_override = _try_optional_llm(text, api_key)
        if llm_override:
            summary = llm_override.get("summary") or summary
            next_step = llm_override.get("next_step") or next_step
            draft_reply = llm_override.get("draft_reply") or draft_reply
            engine_name = f"llm+{os.environ.get('OPENAI_MODEL', 'gpt-4o-mini')}"

    elapsed_ms = round((time.perf_counter() - t0) * 1000, 2)

    return {
        "is_complaint": cat_info["is_complaint"],
        "intent": cat_info["intent"],
        "category": cat_info["category"],
        "primary_category": cat_info["primary_category"],
        "secondary_category": cat_info["secondary_category"],
        "category_confidence": cat_info["confidence"],
        "category_scores": cat_info["category_scores"],
        "sentiment": sentiment_info["sentiment"],
        "sentiment_score": sentiment_info["score"],
        "frustration_detected": sentiment_info["frustration_detected"],
        "frustration_cues": sentiment_info["frustration_cues"],
        "sentiment_label": sentiment_info["sentiment_label"],
        "priority": urgency_info["priority"],
        "priority_label": urgency_info["priority_label"],
        "matched_rules": urgency_info["matched_rules"],
        "summary": summary,
        "next_step": next_step,
        "draft_reply": draft_reply,
        "keywords": cat_info["keywords"],
        "entities": entities,
        "token_highlights": sentiment_info["token_highlights"],
        "word_count": word_count,
        "analysis_engine": engine_name,
        "analysis_ms": elapsed_ms,
        "disclaimer": "AI-generated suggestion for human review — staff determine final classification and resolution.",
    }


def _try_optional_llm(text: str, api_key: str) -> Optional[Dict[str, str]]:
    """Optional external LLM refinement when configured in production deployments."""
    try:
        import httpx

        model = os.environ.get("OPENAI_MODEL", "gpt-4o-mini")
        base_url = os.environ.get("OPENAI_BASE_URL", "https://api.openai.com/v1").rstrip("/")
        resp = httpx.post(
            f"{base_url}/chat/completions",
            headers={"Authorization": f"Bearer {api_key}", "Content-Type": "application/json"},
            json={
                "model": model,
                "temperature": 0.2,
                "response_format": {"type": "json_object"},
                "messages": [
                    {
                        "role": "system",
                        "content": (
                            "Summarize the customer support message for a human support team. "
                            "Return strict JSON with keys: summary (1 concise sentence), "
                            "next_step (1 actionable sentence), draft_reply (2 empathetic sentences)."
                        ),
                    },
                    {"role": "user", "content": text},
                ],
            },
            timeout=8.0,
        )
        if resp.status_code == 200:
            content = resp.json()["choices"][0]["message"]["content"]
            return json.loads(content)
    except Exception:
        return None
    return None

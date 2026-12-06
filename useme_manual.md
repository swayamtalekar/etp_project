# ECHOSENSE — Complete User & Live Demonstration Manual

**Project Title:** ECHOSENSE – AI-Powered Customer Intelligence and Complaint Management Platform  
**Tagline:** *Beyond Conversations. Understanding Customers.*

This manual covers everything you need to **run, use, explain, and confidently demonstrate** ECHOSENSE in front of faculty evaluators, viva panels, or prospective users—including exact clicking steps, word-for-word spoken explanations, a 6-member team presentation split, and answers to common viva questions.

---

## Table of Contents

1. [Project Snapshot & Team](#1-project-snapshot--team)
2. [How to Run the Website](#2-how-to-run-the-website)
3. [Pre-Seeded Demo Workspaces & Credentials](#3-pre-seeded-demo-workspaces--credentials)
4. [Complete Page-by-Page User Guide](#4-complete-page-by-page-user-guide)
5. [Live Demonstration Script — Quick 3-Minute Pitch](#5-live-demonstration-script--quick-3-minute-pitch)
6. [Live Demonstration Script — Full 7-Minute Walkthrough (All 7 Workflow Steps)](#6-live-demonstration-script--full-7-minute-walkthrough-all-7-workflow-steps)
7. [Suggested 6-Person Team Presentation Split](#7-suggested-6-person-team-presentation-split)
8. [Explaining the Technology Clearly](#8-explaining-the-technology-clearly)
9. [Common Viva / Evaluator Questions & Best Answers](#9-common-viva--evaluator-questions--best-answers)
10. [Backend API Quick Reference (plus Swagger `/docs`)](#10-backend-api-quick-reference-plus-swagger-docs)
11. [Pre-Demo Checklist & Troubleshooting](#11-pre-demo-checklist--troubleshooting)

---

## 1. Project Snapshot & Team

**Core idea:** ECHOSENSE is a multi-business SaaS platform that companies connect to their existing websites using a **single JavaScript embed tag**. When a visitor opens the chat widget and writes a complaint in natural language, ECHOSENSE analyzes it on the backend (NLP categorization, entity extraction, clause-aware sentiment & frustration detection, and configurable per-business urgency rules), drafts a concise summary and next step, saves it under that business's isolated workspace, and streams it live into a **human-in-the-loop review dashboard**.

> **Important Scope Note (from Synopsis Page 5):** Always emphasize that ECHOSENSE is designed to **support human support teams, not replace them**. Sentiment, urgency, and recommended actions are AI-generated suggestions—human staff review, reply, override when needed, and decide final resolutions.

### Team Members

| No. | Team Member | USN |
| :-: | :--- | :--- |
| 1 | Swayam Talekar | `4SO25CB402` |
| 2 | Satyam Manjrekar | `4SO25CB401` |
| 3 | Geoffrey Antony | `4SO25CB400` |
| 4 | Yaschita MS | `4SO24CB062` |
| 5 | Yashaswi Shetty | `4SO24CB063` |
| 6 | Rhea Rodrigues | `4SO22CB036` |

---

## 2. How to Run the Website

### Requirements
- **Node.js** 18+ (tested on Node 22) and `npm`
- **Python** 3.10+ (tested on Python 3.11) with `venv` / `pip`

### Option A — Single-Server Mode (Recommended for Demos)
FastAPI serves the REST API, real-time SSE stream, `widget.js`, standalone HTML sample sites, **and** the compiled React frontend all from **one port (`8000`)**.

```bash
# 1. Install frontend dependencies & build the React app
cd frontend
npm install
npm run build
cd ..

# 2. Set up the Python virtual environment & install backend dependencies
python3 -m venv backend/.venv
source backend/.venv/bin/activate        # On Windows PowerShell: backend\.venv\Scripts\Activate.ps1
pip install -r backend/requirements.txt

# 3. Start the server
cd backend
uvicorn main:app --host 0.0.0.0 --port 8000
```

Open **`http://localhost:8000`** in your browser.  
FastAPI interactive Swagger documentation is also available automatically at **`http://localhost:8000/docs`**.

### Option B — Separate Dev Servers (When Actively Editing Code)
```bash
# Terminal 1 — Backend API (port 8000)
cd backend
.venv/bin/uvicorn main:app --reload --host 0.0.0.0 --port 8000

# Terminal 2 — React Vite Dev Server (port 5173, proxies /api -> 127.0.0.1:8000)
cd frontend
npm run dev
```

Open **`http://localhost:5173`**.

### Optional: External LLM Augmentation
Out of the box, ECHOSENSE runs its built-in deterministic Python NLP engine (`echosense-nlp-v2`) with **zero API key required** and sub-10 ms latency—ideal for reliable offline/college Wi-Fi presentations. If you also want live OpenAI-compatible LLM summarization refinement in production:

```bash
export OPENAI_API_KEY="sk-..."
export ECHOSENSE_ENABLE_LLM="1"
export OPENAI_MODEL="gpt-4o-mini"   # optional
```

### Resetting the Demo Database
On first startup, the backend automatically creates `backend/echosense.db` and seeds 3 realistic businesses (26 tickets spanning 14 days). To wipe test tickets you created during rehearsals and return to a crisp baseline:

```bash
# Stop the server first, then run:
rm -f backend/echosense.db backend/echosense.db-wal backend/echosense.db-shm
# Restart uvicorn — it automatically re-seeds cleanly!
```

---

## 3. Pre-Seeded Demo Workspaces & Credentials

All 3 sample companies share password **`demo1234`** (or use the **1-click quick switcher** in `/auth`, `/demo`, and the dashboard sidebar):

| Business Name | Slug | Industry | Login Email | Password | Seeded Tickets | Widget Embed Key | Best Used To Demonstrate |
| :--- | :--- | :--- | :--- | :--- | :-: | :--- | :--- |
| **Kora Home Goods** | `kora-home` | E-commerce & Homeware | `demo@korahome.co` | `demo1234` | 14 | `es_live_korahome9284a7c1e3b0` | Main demo: delivery delays, cracked ceramic packaging, duplicate Visa charges, positive reviews |
| **Northline Express** | `northline-express` | Logistics & Courier | `ops@northline.io` | `demo1234` | 6 | `es_live_northline5412f9d2b8a` | Multi-tenancy: parcel tracking stalls, rain-damaged boxes, dimensional-weight billing |
| **Verve Pay** | `verve-pay` | SaaS & FinTech | `support@vervepay.app` | `demo1234` | 6 | `es_live_vervepay7731c4e0d2f9` | Tech/B2B: 500 API outages, webhook failures, suspected fraud, 2FA OTP lockouts |

---

## 4. Complete Page-by-Page User Guide

### A. Landing Page (`/`)
- **What it is:** The public SaaS home page introducing ECHOSENSE's value proposition, outcomes, 7-step workflow, multi-business accounts, and human-in-the-loop commitment.
- **Interactive Hero Analyzer (top right):** Calls `POST /api/analyze/preview` live.
  - Pre-loaded with the **exact illustrative customer message from Page 4 of the synopsis**.
  - Click preset pills (`Synopsis example`, `Damaged ceramic`, `Duplicate charge`, `Fraud / Chargeback`) or type/edit any text and click **Analyze** to see real-time Category, Sentiment, Suggested Priority, Summary, Suggested Next Step, triggered rules, and backend response time in milliseconds.
- **Multi-Business Cards:** Shows the 3 seeded workspaces with live ticket counts and buttons to jump directly into each dashboard or sample storefront.

### B. Interactive Split-Screen Walkthrough (`/demo`) — *Best Screen for Presentations*
- **What it is:** Places the **customer-facing website chat widget** on the left and the **live business staff dashboard inbox** on the right inside one screen—plus the **NLP Pipeline Inspector** below.
- **Top Controls:**
  - **Workspace dropdown:** Switch between seeded companies (or any new business you registered).
  - **Real-time SSE indicator:** Shows green dot when the browser is subscribed to live server push events (`/api/stream/{id}`).
  - **Plain HTML site button:** Opens `/api/sample-site/{slug}` in a new tab.
  - **7-Step Guided Progress Bar:** Dynamically checks off steps **1 (Setup)** through **7 (Review)** as you perform actions during the demo.
- **Left Pane (Customer Side):**
  - **Embed button:** Toggles a dark panel displaying the exact `<script>` tag for that business with a working **Copy** button.
  - **New chat button:** Resets the browser visitor session so you can demo a brand-new ticket without reloading the page.
  - **Visitor name input:** Change the simulated customer name before sending.
  - **5 Quick Scenario Buttons:** One-click sends a realistic customer complaint (`Synopsis example`, `Damaged ceramic`, `Duplicate charge`, `Fraud / Chargeback`, `Positive review`).
  - **Turn 2 Follow-Up Helper:** After Turn 1, a slim bar appears above the input (`Send follow-up`) that supplies an order ID (e.g. `#KR-5210`) and email address so you can effortlessly demo **multi-turn entity extraction and live re-analysis**.
- **Right Pane (Business Staff Side):**
  - Displays the isolated complaint inbox for the selected business. New messages slide in automatically with a `NEW` tag.
  - Clicking any ticket (or auto-focusing the newly created one) opens the full **Complaint Detail Workspace** inline so you can read the brief, reply live back to the left chat, override AI tags, and inspect the audit trail.
- **Bottom Panel (Live Backend Pipeline Inspector):**
  - Visualizes **Category Classification** (confidence bars for top 4 categories), **Sentiment Polarity** (gauge from `-1.0` to `+1.0` + colored token chips including `flip+`/`flip-` for negations), **Extracted Entities & Keywords** (order refs, delay days, prior contacts, monetary amounts, emails), and **Triggered Urgency Rules**.
  - Click **Raw JSON** to show the exact JSON payload returned by FastAPI.

### C. Sample Host Storefront (`/storefront`)
- **What it is:** A realistic indie stoneware e-commerce storefront (*Kora Home Goods*, also adapts copy for *Northline Express*, *Verve Pay*, or custom registered businesses) with an embedded floating chat launcher in the bottom corner.
- **Useful Controls:**
  - **Top dark demo bar:** Switch which business's widget is embedded, open the **View embed code** modal, open the **Standalone HTML** proof page, or jump directly into that business's Complaints Inbox.
  - **Product cards → `Report issue`:** Pre-fills a realistic item-specific complaint inside the floating chat widget.
  - **Sample Customer Order History table:** Gives realistic reference numbers (`#KR-5210`, `#KR-5104`, `#INV-8842`) with `Ask support` triggers.
  - **Live staff reply polling:** Leave this tab open, reply from `/dashboard/complaints` in another tab, and watch the green **Human Agent** reply appear inside the floating widget automatically within ~3 seconds.

### D. Standalone Plain HTML Proof Page (`/api/sample-site/{slug}`)
- **What it is:** A pure static HTML document served straight from FastAPI with **zero React code**—it loads the real `/api/widget.js` via:
  ```html
  <script src="/api/widget.js" data-business-key="es_live_..." data-channel="standalone_html" data-auto-open="true"></script>
  ```
- **Why it matters:** Right-click → **View Page Source** during a demo to prove to examiners that the embed code genuinely works on any external website and renders inside an isolated Shadow DOM container (`#echosense-widget-root`).

### E. Business Sign In & Registration (`/auth`)
- **Sign in tab:** Standard email + password login (`demo@korahome.co` / `demo1234`).
- **Register business tab (`/auth?mode=register`):** Live **Step 1 onboarding**. Enter business name, industry, your name, website URL, email, password, plus optional chatbot name, accent color swatch, and greeting. Submitting creates:
  - A fresh isolated business row in SQLite
  - A unique `es_live_...` API key
  - 6 default urgency rules
  - An Account Owner staff profile
  - Redirects straight to **Chatbot & Embed Studio** (`/dashboard/embed`).
- **Right column:** 1-click quick login cards for all seeded and newly created workspaces.

### F. Business Dashboard (`/dashboard/*`)
*Note: Visiting `/dashboard` directly automatically signs into the `Kora Home Goods` demo workspace so evaluators never get blocked by a login wall. Use the top-left **Business workspace** dropdown in the sidebar at any time to switch tenants or register a new company.*

1. **Overview (`/dashboard`):**
   - 6 KPI cards: *Total conversations*, *Active queue*, *Urgent unresolved*, *Negative sentiment %*, *Human verified % (with AI agreement %)*, and *Recurring themes (with avg resolution time)*.
   - **14-day Area Chart:** Daily total conversations vs. negative interactions.
   - **Priority Breakdown & Sentiment Share** horizontal bars.
   - **Priority Attention Queue:** Top 5 unresolved highest-urgency tickets (click any row to open it in the inbox).
   - **Detected Recurring Issues:** Snapshot of grouped complaint themes.
   - **Export CSV** button to download a spreadsheet of all business complaints.

2. **Complaints Inbox (`/dashboard/complaints`):**
   - **Filter bar:** Full-text search (ticket code, customer, order ID, summary, keywords) + Status, Priority, Sentiment, Category, Review state (`Needs review` vs. `Human verified`), and Sort (`Highest urgency`, `Newest first`, `Most negative`).
   - **Ticket Workspace (3 sub-tabs):**
     - **Conversation & AI Brief:** Category/Sentiment/Priority cards (shows strikethrough original AI value whenever staff overrode it!), concise summary, suggested next step, keywords, expandable **NLP pipeline trace**, scope disclaimer, full chronological transcript, and **Reply to customer** composer (with one-click **Insert suggested draft** + optional status change on send).
     - **Human Review & Override:** Edit Category, Sentiment, Priority, Workflow Status (`Open`, `In Review`, `Waiting on Customer`, `Escalated`, `Resolved`, `Closed`), Assignee, Internal Staff Notes, and Final Resolution Summary. Changing Category/Sentiment/Priority highlights `(overrides AI)` and reveals an **Override Reason** box saved directly to the audit log. Click **Save & Mark Human Verified**.
     - **Audit Log:** Immutable timeline of initial AI analysis, re-analyses on follow-up turns, staff replies, status/assignee updates, overrides (old → new + reason), and human verifications.
   - **Quick Actions in Header:** **Resolve** button (1-click mark resolved + verified) and inline two-click **Delete** confirmation (`🗑` → `Confirm?`).

3. **Recurring Issues & Trends (`/dashboard/analytics`):**
   - **Automatic Recurring Complaint Themes:** Dynamically clusters complaints by root-cause category, displays ticket count, `Recurring` badge (≥ 2 tickets), actionable operational recommendation, top hashtags, open/urgent/negative percentages, and clickable ticket chips (`ES-1013`, `ES-1016`, etc.).
   - **14-Day Stacked Sentiment Bar Chart:** Daily negative / neutral / positive breakdown.
   - **Urgency Rule Trigger Frequency:** Which configured rules escalated complaints most often.
   - **Category Breakdown Table:** Count, share %, negative count, urgent count.
   - **Human-in-the-Loop Override Log:** Shows recent staff edits vs. original AI values plus the workspace's **AI Agreement Rate %**.

4. **Chatbot & Embed Studio (`/dashboard/embed`):**
   - Copyable `<script>` tag and `es_live_...` API key display.
   - **Rotate key:** Inline two-click confirmation to immediately invalidate the old key and issue a new one.
   - **Appearance & Behavior form:** Edit bot display name, header subtitle, welcome greeting, input placeholder, brand accent color (presets + custom color picker), corner position (`bottom-left` / `bottom-right`), `Prompt for order/reference number`, and `Adaptive follow-up questions`.
   - **Live Preview panel:** Updates instantaneously as you type or pick colors. Click **Save widget settings** to persist to SQLite (embedded widgets reflect changes right away).

5. **Urgency & Priority Rules (`/dashboard/rules`):**
   - Manage 5 rule types:
     - `repeat_contact`: Prior contact count ≥ threshold (default: `2` → `High`)
     - `delay_days`: Delivery delay days ≥ threshold (default: `3` → `High`)
     - `amount_threshold`: Transaction value in USD equiv. ≥ threshold (default: `$150` → `High`)
     - `keyword_match`: Comma-separated keywords/phrases (e.g., `fraud, chargeback, lawyer, unsafe, sparks` → `Critical`)
     - `negative_sentiment`: Sentiment polarity ≤ threshold with frustration cues (default: `-0.55` → `High`)
   - Toggle checkboxes on/off, adjust thresholds inline, change target priority (`Medium` / `High` / `Critical`), delete rules, or click **+ Add rule** to add your own live during the demo.
   - **Live Rule Simulator (bottom):** Automatically re-tests your message against the saved rules every time you edit or toggle a rule.

6. **NLP & Sentiment Sandbox (`/dashboard/nlp-lab`):**
   - Stateless test bench—run any sentence **without creating a ticket** in the inbox.
   - Includes 6 preset test buttons:
     1. *PDF Synopsis Example*
     2. *Negation Test (`"not broken and had no issues"`)*
     3. *Indian Rupee Billing (`₹14,500`)*
     4. *Safety Hazard (`smoke and sparks`)*
     5. *API Outage (`500 error`)*
     6. *Neutral Inquiry*

7. **Synopsis & Team Reference (`/synopsis`):**
   - Mirrors the ETP Project Synopsis PDF: architecture block diagram, Section 4 technology table mapped to live implementation, Page 4 illustrative example table, 3-minute presenter checklist, scope disclaimer, and team member USNs.

---

## 5. Live Demonstration Script — Quick 3-Minute Pitch

Use this tight script when evaluators only give you **3–4 minutes**:

| Time | Route | Action to Take | What to Say |
| :-: | :--- | :--- | :--- |
| **0:00** | `/` | Stay on the Hero section; show the pre-loaded message in the live analyzer. | *"ECHOSENSE is a multi-business AI customer intelligence platform. Businesses add one JavaScript snippet to their website so incoming customer chats are automatically categorized, scored for sentiment and urgency, summarized, and routed to a human support dashboard. Right here on the homepage, this is a live API call—not a static mockup—running the exact delayed-order example from our synopsis."* |
| **0:35** | `/demo` | Click **“Synopsis example”** in the left customer widget. Wait 1 second for the ticket to appear on the right. | *"Here is our split-screen demo: customer website on the left, staff inbox on the right. The moment the visitor writes about a 3-day delay and two unanswered support attempts, our FastAPI backend classifies it as `Delivery delay / customer support`, detects frustration, triggers three business rules for `High` priority, and pushes it live to the dashboard via Server-Sent Events."* |
| **1:15** | `/demo` | Click **“Send follow-up”** on the left (adds `#KR-5210` and email). Point to the ticket updating + scroll briefly to **Pipeline Inspector**. | *"It handles multi-turn conversations too. The bot politely asks for an order reference; when the customer replies with `#KR-5210` and an email, the backend extracts both entities and updates the summary. Below, staff can inspect exact sentiment tokens, confidence bars, matched rules, and raw JSON."* |
| **1:45** | `/demo` | On the right pane, click **Insert suggested draft** → **Send reply** (watch it land on the left!). Switch sub-tab to **Human Review & Override**, change Priority to `Critical`, add a short reason, click **Save & Mark Human Verified**. | *"Crucially, ECHOSENSE assists humans rather than replacing them. Staff can insert and edit a suggested reply that streams straight back into the customer's chat widget, and override any AI tag with a logged reason in the audit trail."* |
| **2:20** | `/dashboard/analytics` | Show the recurring clusters card grid & CSV export button. | *"Over time, repeated issues cluster automatically—for example, delayed shipments or cracked stoneware from thin packaging—so businesses fix root causes instead of just closing tickets."* |
| **2:40** | `/dashboard/embed` → Plain HTML | Show `<script>` snippet and click **Open plain HTML test site**. Right-click → **View Page Source** if asked. | *"Finally, integration takes one line of JavaScript. This standalone plain HTML site has zero React code and loads our Shadow DOM widget cleanly without affecting host site styles."* |

---

## 6. Live Demonstration Script — Full 7-Minute Walkthrough (All 7 Workflow Steps)

Follow this when doing a full evaluation directly against the **7-step workflow from Page 4 of the synopsis**:

### Introduction (30 seconds) — Landing Page `/`
- **What to show:** Point to the headline *"Beyond conversations. Understanding customers."* and the ruled **Problem** section below.
- **What to say:**
  > *"Growing e-commerce stores, couriers, and SaaS teams receive hundreds of unstructured website messages about late deliveries, defective items, and billing errors. Sorting them manually leads to missed urgent complaints and hides recurring service flaws. ECHOSENSE solves this in seven clear steps while keeping human agents firmly in control."*

### Step 1: Business Registration & Setup (45 seconds) — `/auth?mode=register`
- **What to do:**
  1. Click **Sign in** → **Register business** (or navigate to `/auth?mode=register`).
  2. Fill in a fresh company live (e.g., *Cedar Roast Coffee*, *E-commerce & Retail*, your name, `demo@cedarroast.example`, password `password123`).
  3. Pick an accent color (e.g., Walnut `#5C3A21`) and click **Create workspace & get embed code**.
- **What to say:**
  > *"Step 1 is Business Registration and Setup. ECHOSENSE is truly multi-tenant: registering creates an isolated tenant workspace in the database with hashed credentials, an HS256 JWT token, six default urgency rules, and a unique `es_live_` API key. Notice we can also switch seamlessly to our three pre-seeded demo companies—Kora Home Goods, Northline Express, and Verve Pay—and no business can ever read another business's tickets."*

### Step 2: Website Integration (45 seconds) — `/dashboard/embed` → `/api/sample-site/...`
- **What to do:**
  1. On `/dashboard/embed`, tweak the **Welcome greeting** or **Bot display name** and show the **Live preview** updating immediately on the right. Click **Save widget settings**.
  2. Click **Copy snippet** to highlight the single `<script>` tag.
  3. Click **Open plain HTML test site** (opens `/api/sample-site/cedar-roast-coffee` in a new tab).
  4. *(Optional flex)* Right-click the page → **View Page Source** and scroll to the bottom line showing the literal `<script src="/api/widget.js" data-business-key="..."></script>`.
- **What to say:**
  > *"Step 2 is Website Integration. ECHOSENSE generates a business-specific embed snippet. We built `/api/widget.js` using a Shadow DOM container so its CSS never clashes with an existing website's design. This external page is pure HTML with zero React—just one script tag at the bottom."*

### Step 3: Customer Starts a Chat (45 seconds) — `/demo` (or back to `Kora Home Goods`)
- **What to do:**
  1. Open `/demo`. Keep your new business *or* switch the workspace selector to **Kora Home Goods** (which also has rich 14-day history).
  2. Point out the 7-step progress bar across the top.
  3. Click **“Synopsis example”** (or type: *"My order was supposed to arrive three days ago. I have contacted support twice and nobody has helped me."*).
  4. Point to the empathetic bot reply showing a ticket code (e.g., `ES-1041`) and asking for the order number & email.
  5. Click **“Send follow-up”** to submit Turn 2 (`#KR-5210` + `kavita.rao@example.com`).
- **What to say:**
  > *"Step 3 is the customer conversation. Visitors describe issues in everyday language—no rigid dropdown forms. Notice the chatbot acknowledges both the delay and the prior missed contacts, creates ticket `ES-XXXX`, and asks a targeted follow-up question to capture the order number and email."*

### Step 4 & Step 5: AI Conversation Analysis, Summary & Action Suggestion (60 seconds) — Pipeline Inspector on `/demo` + `/dashboard/nlp-lab`
- **What to do:**
  1. Scroll down to the **Live Backend Pipeline Inspector** on `/demo`.
  2. Point to the 4 visual boxes:
     - **Category Classification:** `Delivery delay / customer support` (composite label because *both* delivery delay and unresponsive support cues scored high!).
     - **Sentiment Polarity:** `-0.73`, badge `Negative – frustration detected`, red phrase chips (`supposed to arrive`, `nobody has helped`).
     - **Extracted Entities:** `Order / Ref: KR-5210`, `Delay: 3 day(s)`, `Prior contacts: 2x`, `Email: kavita.rao@example.com`.
     - **Business Urgency Rules:** Lists all 3 triggered rules explaining *why* it suggested `High` priority.
  3. Click **Raw JSON** for 3 seconds to show clean API output.
  4. *(Optional evaluator test)* Open **`/dashboard/nlp-lab`** and click **Negation Test (`"not broken and had no issues"`)**. Point out how `broken` displays `flip+` and sentiment is **Positive** (`is_complaint: false`). Invite a professor to suggest *any* sentence and run it live!
- **What to say:**
  > *"Steps 4 and 5 happen on the FastAPI backend in just a few milliseconds. Rather than acting like a black box, ECHOSENSE shows exactly which phrases drove sentiment, converts natural language like 'three days ago' and 'twice' into structured numeric entities, evaluates the business's own priority rules, and outputs a concise summary with a recommended next step. Even tricky negations like 'my bowl was not broken, no issues' are handled at the clause level so they aren't misflagged as complaints."*

### Step 6: Database & Live Business Dashboard (60 seconds) — `/dashboard` & `/dashboard/analytics`
- **What to do:**
  1. Show **Overview (`/dashboard`)**: KPI cards, 14-day trend area chart, priority distribution, and attention queue.
  2. Switch to **Recurring & Trends (`/dashboard/analytics`)**: highlight the automatically detected recurring clusters (*Delayed shipments & stalled carrier tracking*, *Damaged items & transit packaging defects*, *Duplicate card charges*), clickable ticket badges, stacked 14-day sentiment chart, and **Download CSV report**.
  3. Briefly switch the top-left sidebar workspace dropdown to **Verve Pay** to prove completely different tickets, categories (500 API outages, 2FA lockouts), and metrics load instantly. Switch back to **Kora Home Goods**.
- **What to say:**
  > *"Step 6 stores every conversation, message, score, and entity in a normalized relational database under the correct `business_id` and streams live updates via Server-Sent Events. Beyond single tickets, the Analytics view automatically clusters recurring issues and pairs each cluster with an operational action insight—so teams notice when fragile pitchers keep cracking from weak packaging, or when courier tracking stalls past 72 hours."*

### Step 7: Human Review, Configurable Rules & Resolution (75 seconds) — `/dashboard/complaints` & `/dashboard/rules`
- **What to do:**
  1. On `/demo` (or `/dashboard/complaints`), open the ticket created earlier.
  2. Click **Insert suggested draft**, customize a few words, and click **Send reply**. *(If on `/demo`, point to the green Human Agent bubble appearing instantly in the customer's chat on the left!)*
  3. Open the **Human Review & Override** sub-tab. Change Priority from `High` → `Critical` (or change Category), type a reason (e.g., *"VIP repeat customer with housewarming deadline"*), add a resolution note, set status to `Resolved`, and click **Save & Mark Human Verified**.
  4. Point to the **AI Intelligence Summary** card—notice the old AI priority shown with a strikethrough alongside the verified badge (`Staff edited`).
  5. Open the **Audit Log** sub-tab to show the full timestamped trail.
  6. Finally, visit **`/dashboard/rules`**, click **+ Add rule**, add a keyword rule (`wedding` → `Critical`), type *"My parcel is 1 day late for a wedding"* in the **Live rule simulator**, and click **Test rules** to show it immediately escalates to **Critical**.
- **What to say:**
  > *"Step 7 closes the loop with human judgment. Staff can send live replies right back to the embedded widget, override any AI classification with a documented reason, and mark tickets Human Verified. Every edit is saved in the Audit Log and tracked in our AI Agreement Rate metric—ensuring transparency and accountability. And in Urgency Rules, each business controls its own escalation thresholds without touching a line of code."*

### Closing (20 seconds) — `/synopsis`
- **What to do:** Open `/synopsis` to show the Architecture Diagram, Section 4 implementation mapping table, and Team table while inviting questions.

---

## 7. Suggested 6-Person Team Presentation Split

Because ECHOSENSE has 6 team members, here is a clean handoff structure (~1 minute each):

| Presenter | Focus Area | Screens to Use |
| :--- | :--- | :--- |
| **Member 1** | Problem statement, product vision, tagline & live hero analyzer | `/` (Landing Page) |
| **Member 2** | Multi-tenant business registration, authentication & tenant isolation | `/auth?mode=register` + sidebar switcher |
| **Member 3** | Embeddable Shadow DOM widget customization & plain HTML integration | `/dashboard/embed` + `/storefront` + `/api/sample-site/kora-home` |
| **Member 4** | Live split-screen chat, multi-turn follow-ups & real-time SSE streaming | `/demo` (Left + Right panes) |
| **Member 5** | NLP & Sentiment engine, negation handling, entity extraction & configurable rules | `/demo` Pipeline Inspector + `/dashboard/nlp-lab` + `/dashboard/rules` |
| **Member 6** | Human-in-the-loop review, overrides, audit trail, recurring analytics, CSV & scope note | `/dashboard/complaints` + `/dashboard/analytics` + `/synopsis` |

---

## 8. Explaining the Technology Clearly

Keep these clear, jargon-balanced explanations handy:

- **Multi-Stage NLP Pipeline (`backend/nlp_engine.py`):**
  1. *Clause Splitting & Tokenization:* Splits text at punctuation and conjunctions (`but`, `however`, `,`, `.`) so a negation word in one clause doesn't accidentally invert sentiment in another clause.
  2. *Entity Extraction:* Uses compiled regular expressions + word-to-number parsing (`"three days ago"` → `3`, `"twice"` → `2`, `"two weeks"` → `14`, `"#KR-5210"` → order ref, `"$168"` / `"₹14,500"` → normalized transaction value).
  3. *Sentiment & Frustration Scoring:* Combines a weighted phrase dictionary (e.g., `"nobody has helped"`, `"charged twice"`) and token lexicon with intensifier multipliers (`very`, `extremely`, ALL CAPS) and negation flipping, normalized smoothly into `[-1.0, +1.0]`.
  4. *Category & Intent Classification:* Weighted multi-label scoring across 8 business complaint categories; merges closely tied pairs into composite categories (such as `Delivery delay / customer support`). Masks negated defect terms (`"not broken"`) before classification.
  5. *Configurable Rules Engine:* Loads the specific business's enabled rules from SQLite (`urgency_rules`) and promotes priority to `Medium`, `High`, or `Critical` with human-readable explanations.
  6. *Summarization & Actions:* Produces a crisp 1-sentence factual summary, actionable next step, and empathetic draft reply—with an optional hook for OpenAI-compatible LLM models when `OPENAI_API_KEY` is provided.
- **Shadow DOM Embed Widget (`backend/widget.js`):** Attaches a shadow root (`host.attachShadow({ mode: 'open' })`) with `all: initial`, guaranteeing that Bootstrap, Tailwind, or custom styles on a client's website never distort the chat widget—and vice versa.
- **Real-Time Updates (SSE):** Instead of hammering the backend with aggressive dashboard polling, FastAPI maintains lightweight per-tenant `asyncio.Queue` channels and pushes JSON events (`conversation_created`, `conversation_updated`, `conversation_reviewed`, `staff_replied`, `conversation_deleted`) over standard HTTP `text/event-stream`.
- **Database Schema (`backend/database.py`):** Uses SQLite in WAL mode for zero-configuration local/academic portability, structured with strict foreign keys, composite indexes, and normalized tables (`businesses`, `staff_members`, `urgency_rules`, `conversations`, `messages`, `audit_logs`) ready for straightforward migration to PostgreSQL.

---

## 9. Common Viva / Evaluator Questions & Best Answers

1. **Q: How is ECHOSENSE different from a regular FAQ chatbot?**  
   *A:* A regular chatbot only answers scripted customer questions. ECHOSENSE is a **customer intelligence and complaint management platform**—the widget collects natural-language issues with adaptive follow-up questions, converts unstructured text into structured metadata (category, sentiment, frustration, entities, priority), highlights recurring operational root causes, and powers a live human review and resolution workflow.

2. **Q: Why use a built-in NLP + rules engine instead of only calling ChatGPT/Gemini APIs?**  
   *A:* Three reasons: **(1) Reliability & zero API cost** during offline/live academic evaluation, **(2) Full explainability**—we can show exact sentiment tokens, flipped negations, confidence distributions, and which business rule triggered escalation, and **(3) Low latency** (< 10 ms). For production teams wanting generative nuance, the backend also supports optional OpenAI-compatible LLM augmentation via environment variables (`OPENAI_API_KEY` + `ECHOSENSE_ENABLE_LLM=1`).

3. **Q: What happens if the AI misclassifies sentiment, sarcasm, or urgency?**  
   *A:* Every AI output carries a visible **AI suggested** badge and scope disclaimer. In the **Human Review & Override** tab, authorized staff can change category, sentiment, or priority and record a reason. The original AI suggestion is **never erased**—it stays visible alongside the staff edit and is recorded in `audit_logs`, which feeds our **AI Agreement Rate** metric.

4. **Q: Can your sentiment analyzer handle negations like "not broken" or "nobody helped"?**  
   *A:* Yes—demo it right inside `/dashboard/nlp-lab`! `"nobody has helped"` flips the positive word `helped` into strong negative polarity (`-0.85`), while `"my bowl was not broken and had no issues, very happy"` masks the negated defect and flips `broken` into positive polarity (`flip+`), avoiding a false complaint.

5. **Q: How do you ensure one business cannot see another business's customer complaints?**  
   *A:* Every authenticated API route extracts `business_id` from a cryptographically signed **HS256 JWT token** (`backend/auth.py`), never from a user-editable query parameter. Every SQL query scopes strictly by `WHERE business_id = ?`. Attempting to open another business's ticket ID returns `404 Not Found`.

6. **Q: How does the widget route a customer chat to the right company?**  
   *A:* Each `<script>` snippet embeds the business's unique `data-business-key="es_live_..."`. When a visitor messages, `widget.js` sends that key to `POST /api/widget/message`, which resolves the target business, loads *that* business's urgency rules and bot settings, and stores the ticket under its `business_id`. Keys can be rotated anytime in Embed Studio.

7. **Q: Will adding `widget.js` break our client website's CSS or layout?**  
   *A:* No. The widget mounts inside an isolated **Shadow DOM** root with `:host { all: initial; }`, preventing both incoming and outgoing CSS leaks.

8. **Q: Your synopsis mentions PostgreSQL—why does the prototype run on SQLite?**  
   *A:* As noted in Section 4 of the synopsis (*"The final tools may be selected based on availability and project constraints"*), SQLite gives zero-config, single-file portability for reliable demo execution. The schema uses standard relational tables, foreign keys, and indexes so moving to PostgreSQL in production only requires swapping the connection driver / SQLAlchemy URL.

9. **Q: What happens when a customer sends multiple messages in one chat?**  
   *A:* The widget retains a `session_id`. Subsequent messages append to the same `conversation_id`, re-run NLP across the full customer transcript so newly provided order IDs, emails, or refund preferences update the ticket automatically—**while preserving any field already verified/overridden by human staff**.

10. **Q: How are staff replies delivered back to the customer?**  
    *A:* When staff send a reply in `/dashboard/complaints` or `/demo`, it saves to `messages` (`sender = 'staff'`), broadcasts immediately over SSE to open dashboard/demo panes, and is picked up automatically by the embedded widget's session endpoint (`/api/widget/session/{session_id}`).

11. **Q: How are recurring issues detected?**  
    *A:* On `/api/analytics/overview`, complaints are grouped into normalized root-cause clusters, counting total/open/urgent/negative tickets and top shared keywords. Themes with `count ≥ 2` are flagged as **Recurring** and paired with an operational recommendation plus direct links to the underlying tickets.

12. **Q: What security improvements would you add for full production deployment?**  
    *A:* Rate-limiting on public widget endpoints, HTTPS + domain allowlisting (`Origin` verification per `api_key`), role-based access control (Admin vs. Agent roles), password reset emails, managed PostgreSQL with backups, secret rotation via vault, and PII redaction before optional external LLM calls.

---

## 10. Backend API Quick Reference (plus Swagger `/docs`)

You can also show **`/docs`** in the browser to demonstrate clean FastAPI OpenAPI documentation!

| Method | Endpoint | Auth | Purpose |
| :--- | :--- | :---: | :--- |
| `GET` | `/api/health` | Public | Health check & business/ticket counts |
| `GET` | `/api/businesses/public` | Public | Lists demo/registered workspaces for selector |
| `POST` | `/api/analyze/preview` | Public | Stateless NLP analysis (supports optional `business_id` for rule lookup) |
| `GET` | `/api/widget.js` | Public | Serves standalone Shadow DOM embeddable JavaScript widget |
| `GET` | `/api/widget/config?key=...` | API Key | Returns bot branding, greeting, color, position |
| `POST` | `/api/widget/message` | API Key | Submits customer turn, runs NLP & rules, generates bot reply, broadcasts SSE |
| `GET` | `/api/widget/session/{sid}?key=...` | API Key | Restores transcript & polls live human staff replies |
| `GET` | `/api/sample-site/{slug}` | Public | Standalone plain HTML host site embedding `/api/widget.js` |
| `POST` | `/api/auth/register` | Public | Registers a new multi-tenant business account & generates API key |
| `POST` | `/api/auth/login` | Public | Email + password login (PBKDF2-SHA256) → JWT + HttpOnly cookie |
| `POST` | `/api/auth/demo-login` | Public | 1-click demo workspace login by slug |
| `POST` | `/api/auth/logout` | Public | Clears auth session cookie |
| `GET` | `/api/auth/me` | Token | Returns authenticated business profile & staff roster |
| `GET` | `/api/stream/{business_id}` | Token/Demo | Server-Sent Events real-time update stream |
| `GET/PATCH` | `/api/business/settings` | Token | Read or update chatbot name, greeting, accent color, position, toggles |
| `POST` | `/api/business/regenerate-key` | Token | Rotates the business's `es_live_...` widget key |
| `GET/POST` | `/api/rules` | Token | List or create custom urgency/priority rules |
| `PATCH/DELETE` | `/api/rules/{id}` | Token | Toggle, edit threshold/priority, or remove a rule |
| `GET` | `/api/conversations` | Token | Filterable, searchable, sortable tenant complaint list |
| `GET` | `/api/conversations/export/csv` | Token | Downloads full complaints dataset as `.csv` |
| `GET` | `/api/conversations/{id}` | Token | Ticket detail + full message transcript + audit logs |
| `PATCH` | `/api/conversations/{id}/review` | Token | Human-in-the-loop override, verification, status, notes, resolution |
| `POST` | `/api/conversations/{id}/reply` | Token | Sends live human agent reply into customer conversation |
| `DELETE` | `/api/conversations/{id}` | Token | Deletes a test/spam ticket |
| `GET` | `/api/analytics/overview` | Token | KPIs, 14-day trend, breakdowns, recurring clusters, rule hits, override log |

*Note on Authentication Headers:* Protected endpoints accept tokens via `X-EchoSense-Token`, `Authorization: Bearer <token>`, the `echosense_token` HttpOnly cookie, or `?token=<token>` fallback—so the app works smoothly both directly on `localhost` and behind reverse proxies that strip `Authorization` headers.

---

## 11. Pre-Demo Checklist & Troubleshooting

### 60-Second Pre-Demo Checklist
- [ ] Server running cleanly (`http://localhost:8000/api/health` returns `{"status": "ok", ...}`).
- [ ] *(Optional)* Reset `backend/echosense.db` before presenting so rehearsal tickets aren't cluttering the top of the queue.
- [ ] Open `/` at `100%` browser zoom (works well on 1280×720 projectors and 1440×900 laptops).
- [ ] Keep `/demo` ready as your primary showcase tab.
- [ ] Verify the green **`Real-time SSE connected`** dot is visible in `/demo`.

### Troubleshooting
- **Blank/old frontend after editing React files:** Run `cd frontend && npm run build` and refresh the browser (hard refresh `Ctrl+Shift+R` / `Cmd+Shift+R`).
- **Port 8000 already in use:** Start on another port with `uvicorn main:app --host 0.0.0.0 --port 8080` (all frontend API URLs and `widget.js` URLs are relative, so any port works automatically).
- **Widget shows "Invalid business embed key" after rotating key:** Re-open `/api/sample-site/{slug}` (refresh the page) or copy the updated `<script>` tag from `/dashboard/embed`.
- **Dashboard shows loading error / 401 after database reset:** Click **Sign in** (`/auth`) or click any 1-click demo workspace card to issue a fresh session token matching the rebuilt database.
- **Want to copy the `<script>` tag inside an embedded iframe where clipboard API is restricted:** The copy button includes an automatic fallback (`execCommand('copy')`), or you can highlight and press `Ctrl+C` / `Cmd+C` directly inside the dark code block.

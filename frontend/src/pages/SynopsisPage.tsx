import { Link } from 'react-router-dom';
import { ArrowRight, ArrowUpRight, CheckCircle2 } from 'lucide-react';
import { Navbar } from '../components/Navbar';
import { ScopeDisclaimer } from '../components/Badges';
import { TEAM_MEMBERS } from '../types';

const TECH_STACK = [
  {
    tech: 'AI / Large Language Model (LLM)',
    purpose: 'Interprets customer messages, understands context, generates summaries and proposes suitable next steps.',
    impl: 'Hybrid contextual summarizer + action/draft engine with optional OpenAI-compatible API toggle (OPENAI_API_KEY).',
  },
  {
    tech: 'Natural Language Processing (NLP)',
    purpose: 'Processes natural-language text and supports complaint categorization, keyword and intent identification.',
    impl: 'Clause-aware tokenization, regex entity extraction (order IDs, emails, amounts, delay days, repeat contacts) & weighted multi-label scoring.',
  },
  {
    tech: 'Sentiment Analysis',
    purpose: 'Estimates whether a message expresses positive, neutral or negative sentiment, including signs of frustration.',
    impl: 'Lexicon + phrase polarity scorer with clause-bounded negation flipping, intensifiers, and frustration cue detection.',
  },
  {
    tech: 'Urgency / Priority Classification',
    purpose: 'Assigns a suggested priority level based on message content and configurable business rules.',
    impl: 'Per-tenant SQLite urgency_rules engine editable live in the dashboard with instant rule simulation.',
  },
  {
    tech: 'Conversational Chatbot',
    purpose: 'Provides the customer-facing interface for collecting details, asking follow-up questions and sharing responses.',
    impl: 'Multi-turn follow-up bot embedded via isolated Shadow DOM widget (/api/widget.js) with live staff reply polling.',
  },
  {
    tech: 'Web Application & API Integration',
    purpose: 'Connects the chatbot widget to the backend and routes business-specific conversations to the correct account.',
    impl: 'React 18 + TypeScript frontend, Python FastAPI REST API + real-time Server-Sent Events (SSE), HS256 JWT auth.',
  },
  {
    tech: 'Database & Analytics',
    purpose: 'Stores conversations, complaint records, categories, statuses and aggregated business metrics.',
    impl: 'Normalized relational SQLite database (PostgreSQL-ready schema), recurring issue clustering, audit logs & CSV export.',
  },
];

const EXAMPLE_ROWS = [
  { field: 'Category', value: 'Delivery delay / customer support' },
  { field: 'Sentiment', value: 'Negative – frustration detected' },
  { field: 'Suggested priority', value: 'High – requires staff review' },
  { field: 'Summary', value: 'Customer reports a delayed order and two unsuccessful attempts to contact support.' },
  { field: 'Suggested next step', value: 'Verify shipment status, review previous contacts and provide the customer with an updated delivery response.' },
];

export function SynopsisPage() {
  return (
    <div className="min-h-screen bg-[#F7F6F2] text-[#15171A] flex flex-col">
      <Navbar />

      <main className="flex-1 max-w-5xl w-full mx-auto px-5 sm:px-8 py-12 lg:py-16 space-y-12">
        {/* Document header */}
        <header className="pb-8 border-b border-[#DCD8CF]">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <span className="font-mono text-[11.5px] uppercase tracking-[0.08em] text-[#173B34] font-semibold">
              ETP Project Synopsis · Reference &amp; Implementation Map
            </span>
            <Link
              to="/demo"
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-[12.5px] font-semibold bg-[#173B34] text-white hover:bg-[#0F2A24]"
            >
              Run live walkthrough
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <h1 className="mt-4 text-[34px] sm:text-[42px] font-semibold tracking-[-0.03em] leading-[1.08]">
            ECHOSENSE — AI-Powered Customer Intelligence and Complaint Management Platform
          </h1>
          <p className="mt-3 font-editorial italic text-[24px] text-[#173B34]">
            Beyond Conversations. Understanding Customers.
          </p>
          <p className="mt-4 text-[15px] leading-relaxed text-[#4E5359] max-w-3xl">
            ECHOSENSE is a business-integrated SaaS platform that helps organizations understand customer conversations, identify complaints, assess sentiment and urgency, and convert unstructured customer feedback into clear, reviewable actions for human support teams.
          </p>
        </header>

        {/* System Architecture visual */}
        <section className="space-y-4">
          <h2 className="text-[19px] font-semibold tracking-[-0.015em]">
            Prototype System Architecture
          </h2>
          <div className="card-paper rounded-2xl p-6">
            <div className="grid grid-cols-1 md:grid-cols-5 gap-3 items-stretch text-center">
              {[
                {
                  step: 'Host Website',
                  sub: 'Standalone HTML / Storefront',
                  detail: '<script src="/api/widget.js" data-business-key="...">',
                  tone: 'bg-[#FAF9F5] border-[#DCD8CF]',
                },
                {
                  step: 'FastAPI Gateway',
                  sub: 'REST + SSE Stream',
                  detail: 'Tenant routing via api_key & HS256 JWT auth',
                  tone: 'bg-[#FAF9F5] border-[#DCD8CF]',
                },
                {
                  step: 'NLP & Rules Engine',
                  sub: 'backend/nlp_engine.py',
                  detail: 'Entities · Negation-aware sentiment · Category · Business rules',
                  tone: 'bg-[#EBF2EF] border-[#BDD7CC]',
                },
                {
                  step: 'Relational DB',
                  sub: 'SQLite (PG-ready)',
                  detail: 'businesses · rules · conversations · messages · audit_logs',
                  tone: 'bg-[#FAF9F5] border-[#DCD8CF]',
                },
                {
                  step: 'Staff Dashboard',
                  sub: 'React + TypeScript',
                  detail: 'Live inbox · Human override · Replies · Recurring analytics',
                  tone: 'bg-[#173B34] border-[#173B34] text-white',
                },
              ].map((node, idx) => (
                <div key={node.step} className="relative flex flex-col">
                  <div
                    className={`flex-1 rounded-xl border p-4 flex flex-col justify-between ${node.tone}`}
                  >
                    <div>
                      <div
                        className={`font-mono text-[10px] uppercase tracking-wider ${
                          idx === 4 ? 'text-[#B9D5C9]' : 'text-[#757A80]'
                        }`}
                      >
                        Layer 0{idx + 1}
                      </div>
                      <div className="text-[14px] font-semibold mt-1">{node.step}</div>
                      <div
                        className={`text-[11.5px] mt-0.5 ${
                          idx === 4 ? 'text-[#DCECE5]' : 'text-[#5C6166]'
                        }`}
                      >
                        {node.sub}
                      </div>
                    </div>
                    <div
                      className={`mt-3 pt-2.5 border-t text-[11px] font-mono leading-snug break-words ${
                        idx === 4
                          ? 'border-white/15 text-[#E8F3EE]'
                          : 'border-[#E6E3DB] text-[#454A50]'
                      }`}
                    >
                      {node.detail}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Technology Table (matching Page 3 of synopsis) */}
        <section className="space-y-4">
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="text-[19px] font-semibold tracking-[-0.015em]">
              Technology &amp; Techniques Used (Implemented)
            </h2>
            <span className="text-[12px] text-[#6B7076]">Synopsis Section 4</span>
          </div>
          <div className="card-paper rounded-2xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-[13px]">
                <thead>
                  <tr className="bg-[#FAF9F5] border-b border-[#E2DFD7] text-[11px] uppercase tracking-[0.05em] text-[#5D6268]">
                    <th className="py-3 px-4 font-semibold w-[24%]">Technology / Technique</th>
                    <th className="py-3 px-4 font-semibold w-[36%]">Purpose in ECHOSENSE</th>
                    <th className="py-3 px-4 font-semibold w-[40%]">Live Demo Implementation</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#ECE9E1]">
                  {TECH_STACK.map((row) => (
                    <tr key={row.tech} className="align-top">
                      <td className="py-3.5 px-4 font-semibold text-[#15171A]">{row.tech}</td>
                      <td className="py-3.5 px-4 text-[#4B5056] leading-relaxed">{row.purpose}</td>
                      <td className="py-3.5 px-4 text-[#254A3E] leading-relaxed">
                        <span className="inline-flex items-start gap-1.5">
                          <CheckCircle2 className="w-3.5 h-3.5 text-[#256448] shrink-0 mt-1" />
                          <span>{row.impl}</span>
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        {/* Illustrative example from Page 4 */}
        <section className="space-y-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-[19px] font-semibold tracking-[-0.015em]">
              Illustrative Example Verification
            </h2>
            <Link
              to="/demo"
              className="inline-flex items-center gap-1 text-[12.5px] font-semibold text-[#173B34] hover:underline"
            >
              Test this exact message live
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          <div className="card-paper rounded-2xl p-6 space-y-4">
            <div className="rounded-xl bg-[#FAF9F5] border border-[#E2DFD7] p-4">
              <div className="text-[10.5px] font-semibold uppercase tracking-[0.06em] text-[#70757B]">
                Customer message (Synopsis Page 4)
              </div>
              <p className="mt-1 text-[15px] text-[#15171A] font-medium">
                “My order was supposed to arrive three days ago. I have contacted support twice and nobody has helped me.”
              </p>
            </div>
            <div className="divide-y divide-[#ECE9E1] border-t border-b border-[#ECE9E1]">
              {EXAMPLE_ROWS.map((r) => (
                <div key={r.field} className="py-3 grid grid-cols-1 sm:grid-cols-12 gap-2 text-[13.5px]">
                  <div className="sm:col-span-4 font-semibold text-[#3C4146]">{r.field}</div>
                  <div className="sm:col-span-8 text-[#15171A]">{r.value}</div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Presenter Demo Checklist */}
        <section className="space-y-4">
          <h2 className="text-[19px] font-semibold tracking-[-0.015em]">
            Recommended Live Presentation Script (3 Minutes)
          </h2>
          <div className="card-paper rounded-2xl p-6 grid grid-cols-1 md:grid-cols-2 gap-4 text-[13.5px]">
            {[
              ['1. Register or Switch Tenant', 'Open Auth → Register a fresh business (or switch between Kora Home, Northline Express, and Verve Pay) to show isolated multi-tenant data.', '/auth?mode=register'],
              ['2. Show Standalone JS Embed', 'Open Dashboard → Embed Studio, customize bot color/greeting, copy the <script> tag, and open the plain HTML sample site (View Page Source).', '/dashboard/embed'],
              ['3. Split-Screen End-to-End Chat', 'Open Live Demo, click "Synopsis example" on the left widget, watch it arrive live via SSE on the right inbox, then send Turn 2 with an order ID.', '/demo'],
              ['4. Human Review & Live Reply', 'In the right pane, inspect the NLP token trace, send a human staff reply (watch it appear in the customer chat!), override priority with an audit reason, and resolve.', '/dashboard/complaints'],
              ['5. Recurring Issue Insights', 'Open Dashboard → Analytics to view automatically clustered recurring themes (e.g. packaging cracks, stalled courier tracking), 14-day trends, and CSV export.', '/dashboard/analytics'],
              ['6. Live Configurable Rules', 'Open Dashboard → Urgency Rules, toggle or add a keyword rule (e.g. "refund urgently" → Critical), and test it right below in real time.', '/dashboard/rules'],
            ].map(([title, body, href]) => (
              <Link
                key={title}
                to={href}
                className="rounded-xl border border-[#E5E2DA] bg-[#FAF9F5] p-4 hover:border-[#173B34] transition-colors flex flex-col justify-between gap-2"
              >
                <div>
                  <div className="font-semibold text-[#15171A]">{title}</div>
                  <p className="text-[12.5px] text-[#52575D] mt-1 leading-relaxed">{body}</p>
                </div>
                <span className="text-[12px] font-medium text-[#173B34]">Open view →</span>
              </Link>
            ))}
          </div>
        </section>

        {/* Team Members Table (exact USNs from PDF Page 1) */}
        <section className="space-y-4">
          <h2 className="text-[19px] font-semibold tracking-[-0.015em]">Team Members</h2>
          <div className="card-paper rounded-2xl overflow-hidden">
            <table className="w-full text-left border-collapse text-[13.5px]">
              <thead>
                <tr className="bg-[#FAF9F5] border-b border-[#E2DFD7] text-[11px] uppercase tracking-[0.05em] text-[#5D6268]">
                  <th className="py-3 px-5 w-16 font-semibold">No.</th>
                  <th className="py-3 px-5 font-semibold">Team member</th>
                  <th className="py-3 px-5 font-semibold text-right">USN</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ECE9E1]">
                {TEAM_MEMBERS.map((m) => (
                  <tr key={m.usn}>
                    <td className="py-3 px-5 font-mono text-[12px] text-[#787D83] tabular">
                      0{m.no}
                    </td>
                    <td className="py-3 px-5 font-medium text-[#15171A]">{m.name}</td>
                    <td className="py-3 px-5 font-mono text-[12.5px] text-[#3E4348] text-right tabular">
                      {m.usn}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <ScopeDisclaimer />
      </main>
    </div>
  );
}

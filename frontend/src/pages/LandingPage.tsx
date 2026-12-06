import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  Code2,
  CornerDownRight,
  ExternalLink,
  RefreshCw,
} from 'lucide-react';
import { Navbar } from '../components/Navbar';
import { BrandLogo } from '../components/BrandLogo';
import { PriorityBadge, ScopeDisclaimer, SentimentBadge } from '../components/Badges';
import { api } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import type { AnalysisResult } from '../types';
import { DEMO_SCENARIOS, TEAM_MEMBERS } from '../types';
import { cn } from '../lib/format';

const OUTCOMES = [
  {
    no: '01',
    title: 'Centralized visibility',
    detail:
      'Every customer conversation from your embedded website widget lands inside one structured, searchable complaint queue scoped to your business.',
  },
  {
    no: '02',
    title: 'Prioritized attention',
    detail:
      'Urgent complaints, frustration cues, repeat contact attempts, and SLA delays rise to the top using transparent, configurable business rules.',
  },
  {
    no: '03',
    title: 'Faster human triage',
    detail:
      'Staff read a single factual summary, suggested category, and recommended next step instead of sifting through raw transcripts from scratch.',
  },
  {
    no: '04',
    title: 'Recurring issue detection',
    detail:
      'Repeated themes—like stalled courier hubs, fragile packaging defects, or duplicate card charges—cluster automatically so teams can fix root causes.',
  },
  {
    no: '05',
    title: 'Better service decisions',
    detail:
      'Track sentiment trends, category share, resolution times, and AI-versus-human override rates to guide operational improvements.',
  },
];

const WORKFLOW_STEPS = [
  {
    step: '01',
    title: 'Business registration & setup',
    desc: 'Create a workspace, add company details, customize chatbot greeting and urgency rules.',
  },
  {
    step: '02',
    title: 'Website integration',
    desc: 'Paste the generated business-specific JavaScript embed tag onto your existing site.',
  },
  {
    step: '03',
    title: 'Customer starts a chat',
    desc: 'Visitors open the floating widget and describe issues in plain, natural language.',
  },
  {
    step: '04',
    title: 'AI conversation analysis',
    desc: 'FastAPI runs NLP & sentiment analysis to extract intent, category, entities, and urgency.',
  },
  {
    step: '05',
    title: 'Summary & next steps',
    desc: 'Generates a concise complaint summary, suggested priority, and recommended action.',
  },
  {
    step: '06',
    title: 'Database & dashboard',
    desc: 'Conversations and scores persist under the right business account and stream live.',
  },
  {
    step: '07',
    title: 'Human review & resolution',
    desc: 'Staff review, reply live, override any AI tag if needed, update status, and log closure.',
  },
];

export function LandingPage() {
  const navigate = useNavigate();
  const { publicBusinesses, switchDemoBusiness } = useAuth();

  const [input, setInput] = useState(DEMO_SCENARIOS[0].text);
  const [activePreset, setActivePreset] = useState(DEMO_SCENARIOS[0].id);
  const [analysis, setAnalysis] = useState<AnalysisResult | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [switchingSlug, setSwitchingSlug] = useState<string | null>(null);

  const runPreview = async (text: string) => {
    const trimmed = text.trim();
    if (trimmed.length < 2) return;
    setAnalyzing(true);
    try {
      const res = await api.analyzePreview(trimmed);
      setAnalysis(res);
    } catch {
      // handled silently on landing preview
    } finally {
      setAnalyzing(false);
    }
  };

  useEffect(() => {
    runPreview(DEMO_SCENARIOS[0].text);
  }, []);

  const handleOpenWorkspace = async (slug: string) => {
    setSwitchingSlug(slug);
    try {
      await switchDemoBusiness(slug);
      navigate('/dashboard');
    } finally {
      setSwitchingSlug(null);
    }
  };

  const snippetPreview = `<script src="${
    typeof window !== 'undefined' ? window.location.origin : 'https://echosense.app'
  }/api/widget.js" data-business-key="es_live_korahome9284a7c1e3b0" async></script>`;

  return (
    <div className="min-h-screen bg-[#F7F6F2] text-[#15171A] flex flex-col">
      <Navbar />

      <main className="flex-1">
        {/* HERO SECTION */}
        <section className="max-w-7xl mx-auto px-5 sm:px-8 pt-14 pb-20 lg:pt-20 lg:pb-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-10 items-start">
            {/* Left column */}
            <div className="lg:col-span-6 lg:pr-4 pt-1">
              <div className="flex items-center gap-3 text-[12px] font-medium tracking-[0.06em] uppercase text-[#565B61]">
                <span className="w-6 h-px bg-[#173B34]" />
                <span>Customer Intelligence &amp; Complaint Management</span>
              </div>

              <h1 className="mt-6 text-[42px] sm:text-[52px] lg:text-[56px] leading-[1.05] tracking-[-0.03em] font-semibold text-[#15171A]">
                Beyond conversations.{' '}
                <span className="block mt-1">
                  <span className="font-editorial italic font-normal text-[48px] sm:text-[58px] lg:text-[62px] text-[#173B34] tracking-[-0.01em]">
                    Understanding
                  </span>{' '}
                  customers.
                </span>
              </h1>

              <p className="mt-6 text-[16.5px] leading-[1.65] text-[#4E5359] max-w-xl">
                ECHOSENSE connects to any business website through a lightweight embeddable chatbot. It reads incoming customer messages, identifies complaints, estimates sentiment and urgency, and hands your support team clear, reviewable summaries.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3">
                <Link
                  to="/demo"
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-lg text-[14px] font-semibold bg-[#173B34] text-[#F7F6F2] hover:bg-[#0F2A24] transition-colors"
                >
                  Open split-screen demo
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <Link
                  to="/dashboard"
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-lg text-[14px] font-semibold bg-white border border-[#D4D0C6] text-[#15171A] hover:border-[#173B34] transition-colors"
                >
                  Explore dashboard
                </Link>
                <Link
                  to="/storefront"
                  className="inline-flex items-center gap-1.5 px-3 py-3 text-[13.5px] font-medium text-[#4A4F55] hover:text-[#15171A] transition-colors"
                >
                  View sample storefront
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </Link>
              </div>

              <div className="mt-10 pt-6 border-t border-[#E2DFD7] grid grid-cols-3 gap-4 max-w-lg">
                <div>
                  <div className="text-[11px] uppercase tracking-[0.06em] text-[#757A80]">Integration</div>
                  <div className="text-[13.5px] font-semibold text-[#15171A] mt-1">1-line JS embed</div>
                </div>
                <div>
                  <div className="text-[11px] uppercase tracking-[0.06em] text-[#757A80]">Architecture</div>
                  <div className="text-[13.5px] font-semibold text-[#15171A] mt-1">Multi-business</div>
                </div>
                <div>
                  <div className="text-[11px] uppercase tracking-[0.06em] text-[#757A80]">Control</div>
                  <div className="text-[13.5px] font-semibold text-[#15171A] mt-1">Human-in-the-loop</div>
                </div>
              </div>
            </div>

            {/* Right column: REAL LIVE ANALYZER CARD */}
            <div className="lg:col-span-6">
              <div className="card-paper rounded-2xl overflow-hidden">
                <div className="px-5 py-3.5 border-b border-[#E6E3DB] bg-[#FAF9F5] flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-[#256448] live-dot" />
                    <span className="text-[12.5px] font-semibold text-[#15171A]">
                      Live message analyzer
                    </span>
                  </div>
                  <span className="font-mono text-[11px] text-[#6B7076] tabular">
                    {analysis ? `POST /api/analyze · ${analysis.analysis_ms} ms` : 'Connecting...'}
                  </span>
                </div>

                <div className="p-5 space-y-4">
                  {/* Preset selector */}
                  <div className="flex flex-wrap gap-1.5">
                    {DEMO_SCENARIOS.slice(0, 4).map((sc) => (
                      <button
                        key={sc.id}
                        type="button"
                        onClick={() => {
                          setActivePreset(sc.id);
                          setInput(sc.text);
                          runPreview(sc.text);
                        }}
                        className={cn(
                          'px-2.5 py-1 rounded-md text-[11.5px] font-medium border transition-colors',
                          activePreset === sc.id
                            ? 'bg-[#173B34] text-white border-[#173B34]'
                            : 'bg-[#FAF9F5] text-[#454A50] border-[#DCD8CF] hover:border-[#173B34]'
                        )}
                      >
                        {sc.label}
                      </button>
                    ))}
                  </div>

                  {/* Customer input */}
                  <div>
                    <label
                      htmlFor="hero-msg"
                      className="block text-[11px] font-semibold uppercase tracking-[0.06em] text-[#6A6F75] mb-1.5"
                    >
                      Incoming customer message
                    </label>
                    <textarea
                      id="hero-msg"
                      rows={3}
                      value={input}
                      onChange={(e) => {
                        setInput(e.target.value);
                        setActivePreset('custom');
                      }}
                      className="w-full rounded-xl border border-[#D8D4CA] bg-white px-3.5 py-2.5 text-[13.5px] leading-relaxed text-[#15171A] focus:outline-none focus:border-[#173B34] resize-none"
                    />
                    <div className="mt-2 flex items-center justify-between gap-2">
                      <span className="text-[11.5px] text-[#767B81]">
                        Edit the text above to test with your own complaint.
                      </span>
                      <button
                        type="button"
                        onClick={() => runPreview(input)}
                        disabled={analyzing || input.trim().length < 2}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[12px] font-semibold bg-[#15171A] text-white hover:bg-[#2A2E33] disabled:opacity-50 transition-colors"
                      >
                        <RefreshCw className={cn('w-3 h-3', analyzing && 'animate-spin')} />
                        {analyzing ? 'Analyzing' : 'Analyze'}
                      </button>
                    </div>
                  </div>

                  {/* Structured Output */}
                  {analysis && (
                    <div className="rounded-xl border border-[#E4E1D9] bg-[#FAF9F5] p-4 space-y-3 animate-in-soft">
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                        <div className="rounded-lg bg-white border border-[#E8E5DD] px-3 py-2">
                          <div className="text-[10px] font-semibold uppercase tracking-[0.06em] text-[#7A7F85]">
                            Category
                          </div>
                          <div className="text-[12.5px] font-semibold text-[#15171A] mt-0.5 leading-snug">
                            {analysis.category}
                          </div>
                        </div>
                        <div className="rounded-lg bg-white border border-[#E8E5DD] px-3 py-2">
                          <div className="text-[10px] font-semibold uppercase tracking-[0.06em] text-[#7A7F85]">
                            Sentiment
                          </div>
                          <div className="mt-1">
                            <SentimentBadge
                              sentiment={analysis.sentiment}
                              frustrated={analysis.frustration_detected}
                              label={analysis.sentiment_label}
                              size="xs"
                            />
                          </div>
                        </div>
                        <div className="rounded-lg bg-white border border-[#E8E5DD] px-3 py-2">
                          <div className="text-[10px] font-semibold uppercase tracking-[0.06em] text-[#7A7F85]">
                            Suggested priority
                          </div>
                          <div className="mt-1">
                            <PriorityBadge priority={analysis.priority} size="xs" />
                          </div>
                        </div>
                      </div>

                      <div className="pt-1 space-y-2 border-t border-[#EAE7DF]">
                        <div>
                          <div className="text-[10.5px] font-semibold uppercase tracking-[0.05em] text-[#6E7379]">
                            Summary
                          </div>
                          <p className="text-[13px] text-[#15171A] leading-relaxed mt-0.5">
                            {analysis.summary}
                          </p>
                        </div>
                        <div className="flex items-start gap-2 rounded-lg bg-white border border-[#E4E1D9] px-3 py-2">
                          <CornerDownRight className="w-3.5 h-3.5 text-[#173B34] shrink-0 mt-1" />
                          <div>
                            <div className="text-[10.5px] font-semibold uppercase tracking-[0.05em] text-[#173B34]">
                              Suggested next step
                            </div>
                            <p className="text-[12.5px] text-[#2F3439] leading-relaxed mt-0.5">
                              {analysis.next_step}
                            </p>
                          </div>
                        </div>
                      </div>

                      {analysis.matched_rules.length > 0 && (
                        <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[#5D6268]">
                          <span className="font-medium">Rules triggered:</span>
                          {analysis.matched_rules.map((r, i) => (
                            <span
                              key={i}
                              className="px-2 py-0.5 rounded bg-[#EFECE5] text-[#2A2F34] font-mono text-[10.5px]"
                            >
                              {r.name}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  <ScopeDisclaimer compact />
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 2: WHY ECHOSENSE (EDITORIAL RULED LAYOUT) */}
        <section className="border-t border-[#E2DFD7] bg-white">
          <div className="max-w-7xl mx-auto px-5 sm:px-8 py-20 lg:py-24">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
              <div className="lg:col-span-4">
                <div className="text-[11.5px] font-semibold uppercase tracking-[0.07em] text-[#173B34]">
                  The problem
                </div>
                <h2 className="mt-3 text-[30px] sm:text-[34px] leading-[1.15] tracking-[-0.025em] font-semibold text-[#15171A]">
                  Manual ticket sorting hides urgent issues in plain sight.
                </h2>
                <p className="mt-4 text-[15px] leading-relaxed text-[#565B61]">
                  Growing teams field daily messages about delayed deliveries, damaged goods, billing discrepancies, and service interruptions. Reading every thread from scratch delays critical replies and masks recurring operational problems.
                </p>
              </div>

              <div className="lg:col-span-8 divide-y divide-[#E6E3DB] border-t border-b border-[#E6E3DB]">
                {OUTCOMES.map((item) => (
                  <div
                    key={item.no}
                    className="py-5 grid grid-cols-1 sm:grid-cols-12 gap-2 sm:gap-6 items-baseline"
                  >
                    <span className="sm:col-span-1 font-mono text-[12px] text-[#7D8288] tabular">
                      {item.no}
                    </span>
                    <h3 className="sm:col-span-4 text-[16px] font-semibold text-[#15171A] tracking-[-0.01em]">
                      {item.title}
                    </h3>
                    <p className="sm:col-span-7 text-[14.5px] leading-relaxed text-[#52575D]">
                      {item.detail}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 3: 7-STEP WORKFLOW + REAL EMBED SNIPPET */}
        <section className="border-t border-[#E2DFD7] bg-[#F7F6F2]">
          <div className="max-w-7xl mx-auto px-5 sm:px-8 py-20 lg:py-24">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
              <div className="max-w-2xl">
                <div className="text-[11.5px] font-semibold uppercase tracking-[0.07em] text-[#173B34]">
                  End-to-end workflow
                </div>
                <h2 className="mt-3 text-[30px] sm:text-[36px] leading-[1.12] tracking-[-0.025em] font-semibold text-[#15171A]">
                  Seven steps from website chat to verified resolution.
                </h2>
              </div>
              <Link
                to="/demo"
                className="inline-flex items-center gap-2 text-[13.5px] font-semibold text-[#173B34] hover:underline shrink-0"
              >
                Walk through all 7 steps live
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {WORKFLOW_STEPS.map((ws) => (
                <div
                  key={ws.step}
                  className="card-paper rounded-xl p-5 flex flex-col justify-between min-h-[156px]"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[11.5px] font-semibold text-[#173B34] bg-[#EBF2EF] px-2 py-0.5 rounded">
                      Step {ws.step}
                    </span>
                  </div>
                  <div className="mt-5">
                    <h3 className="text-[15px] font-semibold text-[#15171A] leading-snug">
                      {ws.title}
                    </h3>
                    <p className="mt-1.5 text-[13px] leading-relaxed text-[#585D63]">{ws.desc}</p>
                  </div>
                </div>
              ))}

              {/* 8th slot: Actionable embed snippet tile */}
              <div className="rounded-xl bg-[#173B34] text-[#F7F6F2] p-5 flex flex-col justify-between min-h-[156px]">
                <div className="flex items-center justify-between text-[11px] font-mono uppercase tracking-[0.06em] text-[#B9D3C8]">
                  <span className="inline-flex items-center gap-1.5">
                    <Code2 className="w-3.5 h-3.5" />
                    Real embed tag
                  </span>
                  <span>Shadow DOM</span>
                </div>
                <div className="mt-3">
                  <pre className="text-[10.5px] font-mono bg-[#0E2621] text-[#D7ECE3] rounded-lg p-2.5 overflow-x-auto leading-relaxed">
                    {snippetPreview}
                  </pre>
                  <a
                    href="/api/sample-site/kora-home"
                    target="_blank"
                    rel="noreferrer"
                    className="mt-3 inline-flex items-center gap-1.5 text-[12px] font-medium text-[#F7F6F2] hover:underline"
                  >
                    Open plain HTML test site
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 4: MULTI-BUSINESS SAAS SHOWCASE */}
        <section className="border-t border-[#E2DFD7] bg-white">
          <div className="max-w-7xl mx-auto px-5 sm:px-8 py-20 lg:py-24">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
              <div className="lg:col-span-4">
                <div className="text-[11.5px] font-semibold uppercase tracking-[0.07em] text-[#173B34]">
                  Multi-business prototype
                </div>
                <h2 className="mt-3 text-[30px] sm:text-[34px] leading-[1.15] tracking-[-0.025em] font-semibold text-[#15171A]">
                  Isolated workspaces for every business account.
                </h2>
                <p className="mt-4 text-[14.5px] leading-relaxed text-[#565B61]">
                  Switch between three pre-seeded companies below to verify strict tenant isolation—or register your own business account live to generate a fresh API key and embed snippet.
                </p>
                <Link
                  to="/auth?mode=register"
                  className="mt-6 inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-[13.5px] font-semibold border border-[#173B34] text-[#173B34] hover:bg-[#173B34] hover:text-white transition-colors"
                >
                  Register a new business
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>

              <div className="lg:col-span-8 grid grid-cols-1 md:grid-cols-3 gap-4">
                {publicBusinesses.slice(0, 3).map((b) => (
                  <div
                    key={b.id}
                    className="rounded-xl border border-[#E2DFD7] bg-[#FAF9F6] p-5 flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className="w-3 h-3 rounded-full"
                          style={{ backgroundColor: b.accent_color }}
                        />
                        <span className="font-mono text-[11px] text-[#6A6F75] tabular">
                          {b.ticket_count ?? 0} tickets
                        </span>
                      </div>
                      <h3 className="mt-3.5 text-[16px] font-semibold text-[#15171A]">{b.name}</h3>
                      <p className="text-[12.5px] text-[#666B70] mt-0.5">{b.industry}</p>
                      <div className="mt-3 pt-3 border-t border-[#E8E5DD] text-[12px] text-[#52575D] space-y-1">
                        <div className="flex justify-between">
                          <span>Open queue</span>
                          <span className="font-mono font-medium text-[#15171A] tabular">
                            {b.open_count ?? 0}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span>Widget bot</span>
                          <span className="font-medium text-[#15171A] truncate max-w-[115px]">
                            {b.bot_name}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="mt-5 flex flex-col gap-2">
                      <button
                        type="button"
                        onClick={() => handleOpenWorkspace(b.slug)}
                        disabled={switchingSlug === b.slug}
                        className="w-full px-3 py-2 rounded-lg text-[12.5px] font-semibold bg-white border border-[#D4D0C6] text-[#15171A] hover:border-[#173B34] hover:bg-[#173B34] hover:text-white transition-colors"
                      >
                        {switchingSlug === b.slug ? 'Opening...' : 'Open dashboard'}
                      </button>
                      <Link
                        to={`/storefront?business=${b.slug}`}
                        className="w-full text-center px-3 py-1.5 text-[12px] font-medium text-[#52575D] hover:text-[#15171A]"
                      >
                        Test on sample site →
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 5: HUMAN-IN-THE-LOOP ETHICS */}
        <section className="border-t border-[#E2DFD7] bg-[#F7F6F2]">
          <div className="max-w-7xl mx-auto px-5 sm:px-8 py-16 lg:py-20">
            <div className="rounded-2xl border border-[#DFDCD3] bg-white p-7 sm:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
              <div className="lg:col-span-7">
                <div className="text-[11.5px] font-semibold uppercase tracking-[0.07em] text-[#173B34]">
                  Built to support teams, not replace them
                </div>
                <h2 className="mt-2.5 text-[26px] sm:text-[30px] leading-[1.18] tracking-[-0.02em] font-semibold text-[#15171A]">
                  Every AI classification stays reviewable, editable, and audited.
                </h2>
                <p className="mt-3 text-[14.5px] leading-relaxed text-[#52575D] max-w-2xl">
                  Sensitive, ambiguous, or high-priority complaints require human judgment. Staff can approve suggestions with one click or override category, sentiment, and urgency with a documented reason logged to the ticket timeline.
                </p>
              </div>
              <div className="lg:col-span-5">
                <div className="rounded-xl border border-[#E2DFD7] bg-[#FAF9F5] p-4 space-y-2.5 text-[12.5px]">
                  <div className="flex items-center justify-between text-[11px] font-mono text-[#6D7278]">
                    <span>AUDIT · ES-1015</span>
                    <span className="inline-flex items-center gap-1 text-[#1E563D] font-sans font-medium">
                      <Check className="w-3 h-3" /> Human verified
                    </span>
                  </div>
                  <div className="flex items-center justify-between py-1.5 border-y border-[#EAE7DF]">
                    <span className="text-[#5C6166]">Priority override</span>
                    <span className="font-medium">
                      <span className="line-through text-[#8D9298] mr-1.5">High</span>
                      <span className="text-[#8F1D1D] bg-[#FEECEB] border border-[#F3C5C2] px-1.5 py-0.5 rounded text-[11px]">
                        Critical
                      </span>
                    </span>
                  </div>
                  <p className="text-[12px] text-[#454A50] italic">
                    “Confirmed two settled captures in payment gateway; customer mentioned chargeback risk.”
                  </p>
                  <div className="text-[11px] text-[#7A7F85]">Reviewed by Priya Nair · Support Lead</div>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* FOOTER */}
      <footer className="border-t border-[#E2DFD7] bg-[#EFECE6]">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 py-12">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-8 pb-8 border-b border-[#DCD8CF]">
            <div className="md:col-span-4">
              <BrandLogo showTagline />
              <p className="mt-3 text-[13px] leading-relaxed text-[#565B61] max-w-xs">
                AI-Powered Customer Intelligence and Complaint Management Platform. ETP academic SaaS prototype.
              </p>
            </div>
            <div className="md:col-span-3 space-y-2 text-[13px]">
              <div className="font-semibold text-[#15171A] text-[12px] uppercase tracking-[0.05em]">
                Explore
              </div>
              <div className="flex flex-col gap-1.5 text-[#52575D]">
                <Link to="/demo" className="hover:text-[#15171A]">Split-screen live demo</Link>
                <Link to="/storefront" className="hover:text-[#15171A]">Sample business storefront</Link>
                <Link to="/dashboard" className="hover:text-[#15171A]">Business dashboard</Link>
                <Link to="/synopsis" className="hover:text-[#15171A]">Project synopsis &amp; stack</Link>
              </div>
            </div>
            <div className="md:col-span-5">
              <div className="font-semibold text-[#15171A] text-[12px] uppercase tracking-[0.05em] mb-2">
                ETP Project Team
              </div>
              <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-[12.5px] text-[#4F545A]">
                {TEAM_MEMBERS.map((m) => (
                  <div key={m.usn} className="flex items-baseline justify-between gap-2">
                    <span className="truncate">{m.name}</span>
                    <span className="font-mono text-[10.5px] text-[#7A7F85] shrink-0">{m.usn}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
          <div className="pt-5 flex flex-wrap items-center justify-between gap-3 text-[12px] text-[#6B7076]">
            <span>ECHOSENSE · React + FastAPI + NLP Pipeline + Shadow DOM Embed Widget</span>
            <span>AI outputs are reviewable suggestions; human staff decide final resolutions.</span>
          </div>
        </div>
      </footer>
    </div>
  );
}

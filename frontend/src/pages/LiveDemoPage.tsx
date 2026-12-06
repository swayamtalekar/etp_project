import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowUpRight,
  Check,
  Code2,
  Copy,
  ExternalLink,
  MessageSquare,
  RotateCcw,
  Send,
  SlidersHorizontal,
} from 'lucide-react';
import { Navbar } from '../components/Navbar';
import {
  PriorityBadge,
  SentimentBadge,
  StatusBadge,
  VerificationBadge,
} from '../components/Badges';
import { ComplaintDetail } from '../components/ComplaintDetail';
import { PipelineTrace } from '../components/PipelineTrace';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import { buildEmbedSnippet, cn, copyToClipboard, formatClock, formatRelativeTime } from '../lib/format';
import type { AnalysisResult, ChatMessage, Conversation } from '../types';
import { DEMO_SCENARIOS } from '../types';

const SEVEN_STEPS = [
  { num: 1, short: 'Setup', detail: 'Business account & rules active' },
  { num: 2, short: 'Embed', detail: 'JS snippet loaded on site' },
  { num: 3, short: 'Chat', detail: 'Visitor describes issue' },
  { num: 4, short: 'NLP', detail: 'Intent, sentiment & rules' },
  { num: 5, short: 'Summary', detail: 'Brief & suggested next step' },
  { num: 6, short: 'Dashboard', detail: 'Saved & streamed live' },
  { num: 7, short: 'Review', detail: 'Staff reply / override' },
];

function newSessionId() {
  return `demo_${Math.random().toString(36).slice(2, 9)}_${Date.now().toString(36)}`;
}

export function LiveDemoPage() {
  const {
    business,
    staff,
    publicBusinesses,
    token,
    ensureAuthenticated,
    switchDemoBusiness,
  } = useAuth();

  const [ready, setReady] = useState(false);
  const [showEmbedCode, setShowEmbedCode] = useState(false);
  const [copiedEmbed, setCopiedEmbed] = useState(false);

  // Customer chat pane state
  const [sessionId, setSessionId] = useState<string>(() => newSessionId());
  const [customerName, setCustomerName] = useState(DEMO_SCENARIOS[0].customerName);
  const [selectedScenarioId, setSelectedScenarioId] = useState(DEMO_SCENARIOS[0].id);
  const [draftMsg, setDraftMsg] = useState('');
  const [sending, setSending] = useState(false);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [activeTicketCode, setActiveTicketCode] = useState('');
  const [activeConvIdFromChat, setActiveConvIdFromChat] = useState<number | null>(null);
  const activeConvIdRef = useRef<number | null>(null);
  const [latestAnalysis, setLatestAnalysis] = useState<AnalysisResult | null>(null);
  const [latestRawText, setLatestRawText] = useState('');
  const [turnCount, setTurnCount] = useState(0);
  const [queueError, setQueueError] = useState('');
  const chatEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    activeConvIdRef.current = activeConvIdFromChat;
  }, [activeConvIdFromChat]);

  // Business queue pane state
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [selectedConvId, setSelectedConvId] = useState<number | null>(null);
  const [justArrivedId, setJustArrivedId] = useState<number | null>(null);
  const [sseLive, setSseLive] = useState(false);
  const [detailRev, setDetailRev] = useState(0);

  // 7-step walkthrough tracker
  const [completedStep, setCompletedStep] = useState(2);

  // Ensure a workspace is active
  useEffect(() => {
    let active = true;
    ensureAuthenticated('kora-home').then(() => {
      if (active) setReady(true);
    });
    return () => {
      active = false;
    };
  }, [ensureAuthenticated]);

  const loadConversations = useCallback(async () => {
    if (!business) return;
    setQueueError('');
    try {
      const res = await api.listConversations({ sort: 'newest', limit: '30' });
      setConversations(res.items);
    } catch (e: unknown) {
      setQueueError(e instanceof Error ? e.message : 'Could not load complaint queue.');
    }
  }, [business]);

  // Reset customer chat when switching business
  useEffect(() => {
    if (!business) return;
    setSessionId(newSessionId());
    setActiveTicketCode('');
    setActiveConvIdFromChat(null);
    setSelectedConvId(null);
    setLatestAnalysis(null);
    setLatestRawText('');
    setTurnCount(0);
    setCompletedStep(2);
    setChatMessages([
      {
        sender: 'bot',
        sender_name: business.bot_name,
        content: business.bot_greeting,
        created_at: new Date().toISOString(),
      },
    ]);
    loadConversations();
  }, [business?.id, loadConversations]);

  // Subscribe to real-time SSE stream for this business
  useEffect(() => {
    if (!business) return;
    const url = `/api/stream/${business.id}${token ? `?token=${encodeURIComponent(token)}` : ''}`;
    const es = new EventSource(url);
    es.onopen = () => setSseLive(true);
    es.onerror = () => setSseLive(false);
    es.onmessage = (evt) => {
      try {
        const parsed = JSON.parse(evt.data);
        if (parsed.type === 'connected') {
          setSseLive(true);
          return;
        }
        if (
          parsed.type === 'conversation_created' ||
          parsed.type === 'conversation_updated' ||
          parsed.type === 'conversation_reviewed' ||
          parsed.type === 'staff_replied'
        ) {
          const updatedConv: Conversation | undefined = parsed.payload?.conversation;
          if (updatedConv) {
            setConversations((prev) => {
              const exists = prev.some((c) => c.id === updatedConv.id);
              if (exists) {
                return prev.map((c) => (c.id === updatedConv.id ? updatedConv : c));
              }
              return [updatedConv, ...prev];
            });
            if (parsed.type === 'conversation_created') {
              setJustArrivedId(updatedConv.id);
              setTimeout(() => setJustArrivedId((curr) => (curr === updatedConv.id ? null : curr)), 4500);
            }
            if (parsed.type === 'conversation_updated') {
              setDetailRev((r) => r + 1);
            }
          }
          if (parsed.type === 'staff_replied' && updatedConv && updatedConv.id === activeConvIdRef.current) {
            if (Array.isArray(parsed.payload?.messages)) {
              setChatMessages(parsed.payload.messages);
            }
          }
        }
        if (parsed.type === 'conversation_deleted') {
          const delId = parsed.payload?.id;
          setConversations((prev) => prev.filter((c) => c.id !== delId));
          setSelectedConvId((curr) => (curr === delId ? null : curr));
        }
      } catch {
        // ignore parse errors
      }
    };
    return () => {
      es.close();
      setSseLive(false);
    };
  }, [business?.id, token]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [chatMessages.length]);

  const activeScenario = useMemo(
    () => DEMO_SCENARIOS.find((s) => s.id === selectedScenarioId) || DEMO_SCENARIOS[0],
    [selectedScenarioId]
  );

  const handleSendCustomerMessage = async (textOverride?: string, nameOverride?: string) => {
    if (!business || sending) return;
    const content = (textOverride ?? draftMsg).trim();
    if (!content) return;

    const senderLabel = (nameOverride ?? customerName).trim() || 'Website Visitor';
    setSending(true);
    setDraftMsg('');
    setCompletedStep((s) => Math.max(s, 3));

    // Optimistic customer message
    setChatMessages((prev) => [
      ...prev,
      {
        sender: 'customer',
        sender_name: senderLabel,
        content,
        created_at: new Date().toISOString(),
      },
    ]);

    try {
      const res = await api.sendWidgetMessage({
        business_key: business.api_key,
        session_id: sessionId,
        message: content,
        customer_name: senderLabel,
        channel: 'live_demo',
      });

      setChatMessages(res.messages);
      setActiveTicketCode(res.conversation.ticket_code);
      setActiveConvIdFromChat(res.conversation.id);
      setLatestAnalysis(res.analysis);
      setLatestRawText((prev) => (prev ? `${prev} ${content}` : content));
      setTurnCount((t) => t + 1);

      // Update queue immediately and auto-focus newly created ticket on right pane
      setConversations((prev) => {
        const exists = prev.some((c) => c.id === res.conversation.id);
        return exists
          ? prev.map((c) => (c.id === res.conversation.id ? res.conversation : c))
          : [res.conversation, ...prev];
      });
      setJustArrivedId(res.conversation.id);
      setSelectedConvId(res.conversation.id);
      setCompletedStep((s) => Math.max(s, 6));
    } catch (e: unknown) {
      setChatMessages((prev) => [
        ...prev,
        {
          sender: 'bot',
          sender_name: business.bot_name,
          content: `Could not reach backend: ${e instanceof Error ? e.message : 'error'}`,
          created_at: new Date().toISOString(),
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  const handleResetChat = () => {
    if (!business) return;
    setSessionId(newSessionId());
    setActiveTicketCode('');
    setActiveConvIdFromChat(null);
    setLatestAnalysis(null);
    setLatestRawText('');
    setTurnCount(0);
    setCompletedStep(2);
    setSelectedConvId(null);
    setChatMessages([
      {
        sender: 'bot',
        sender_name: business.bot_name,
        content: business.bot_greeting,
        created_at: new Date().toISOString(),
      },
    ]);
  };

  const handleCopyEmbed = async () => {
    if (!business) return;
    await copyToClipboard(buildEmbedSnippet(business.api_key));
    setCopiedEmbed(true);
    setTimeout(() => setCopiedEmbed(false), 1800);
  };

  const handleSwitchBusiness = async (slug: string) => {
    await switchDemoBusiness(slug);
  };

  const accent = business?.accent_color || '#173B34';

  return (
    <div className="min-h-screen bg-[#F7F6F2] text-[#15171A] flex flex-col">
      <Navbar />

      <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-5">
        {/* Presenter header + business selector */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2.5 text-[11.5px] font-semibold uppercase tracking-[0.06em] text-[#173B34]">
              <span>Interactive Split-Screen Walkthrough</span>
              <span className="text-[#C5C1B8]">·</span>
              <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-medium text-[#256448] normal-case tracking-normal">
                <span
                  className={cn(
                    'w-2 h-2 rounded-full',
                    sseLive ? 'bg-[#256448] live-dot' : 'bg-[#B47B1A]'
                  )}
                />
                {sseLive ? 'Real-time SSE connected' : 'Syncing...'}
              </span>
            </div>
            <h1 className="text-[24px] sm:text-[28px] font-semibold tracking-[-0.025em] text-[#15171A] mt-1">
              Customer widget on the left. Business dashboard on the right.
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <label className="text-[12px] text-[#5C6166] font-medium">Workspace:</label>
            <select
              value={business?.slug || ''}
              onChange={(e) => handleSwitchBusiness(e.target.value)}
              className="rounded-lg border border-[#D4D0C6] bg-white px-3 py-2 text-[13px] font-medium text-[#15171A] focus:outline-none focus:border-[#173B34]"
            >
              {publicBusinesses.map((b) => (
                <option key={b.id} value={b.slug}>
                  {b.name} ({b.industry})
                </option>
              ))}
            </select>
            {business && (
              <a
                href={`/api/sample-site/${business.slug}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-[12.5px] font-medium border border-[#D4D0C6] bg-white text-[#15171A] hover:border-[#173B34] transition-colors"
              >
                Plain HTML site
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            )}
            <Link
              to="/dashboard"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-[12.5px] font-semibold bg-[#173B34] text-white hover:bg-[#0F2A24] transition-colors"
            >
              Full dashboard
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>

        {/* 7-Step Guided Progress Bar (directly matching PDF Page 4) */}
        <div className="card-paper rounded-xl px-4 py-3 overflow-x-auto no-scrollbar">
          <div className="flex items-center justify-between min-w-[740px] gap-2">
            {SEVEN_STEPS.map((st, idx) => {
              const done = completedStep >= st.num;
              const current = completedStep === st.num;
              return (
                <div key={st.num} className="flex items-center flex-1 min-w-0">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className={cn(
                        'w-6 h-6 rounded-full text-[11px] font-mono font-semibold flex items-center justify-center shrink-0 border transition-colors',
                        done
                          ? 'bg-[#173B34] text-white border-[#173B34]'
                          : 'bg-[#F5F3EE] text-[#7A7F85] border-[#DCD8CF]',
                        current && 'ring-2 ring-[#173B34]/20'
                      )}
                    >
                      {done && st.num < completedStep ? <Check className="w-3 h-3" /> : st.num}
                    </span>
                    <div className="min-w-0">
                      <div
                        className={cn(
                          'text-[12px] font-semibold truncate',
                          done ? 'text-[#15171A]' : 'text-[#767B81]'
                        )}
                      >
                        {st.short}
                      </div>
                      <div className="text-[10.5px] text-[#7A7F85] truncate">{st.detail}</div>
                    </div>
                  </div>
                  {idx < SEVEN_STEPS.length - 1 && (
                    <div
                      className={cn(
                        'h-px flex-1 mx-2.5 transition-colors',
                        completedStep > st.num ? 'bg-[#173B34]' : 'bg-[#E2DFD7]'
                      )}
                    />
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {!ready || !business ? (
          <div className="card-paper rounded-2xl p-12 text-center text-sm text-[#6B7076]">
            Preparing live demo workspace...
          </div>
        ) : (
          <>
            {/* MAIN SPLIT SCREEN */}
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch">
              {/* LEFT PANE: CUSTOMER WEBSITE + EMBEDDED WIDGET */}
              <section className="xl:col-span-5 card-paper rounded-2xl overflow-hidden flex flex-col min-h-[640px] max-h-[760px]">
                {/* Mock host browser bar */}
                <div className="px-4 py-2.5 bg-[#EFECE6] border-b border-[#DFDCD3] flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="flex gap-1.5 shrink-0">
                      <span className="w-2.5 h-2.5 rounded-full bg-[#D0CCC2]" />
                      <span className="w-2.5 h-2.5 rounded-full bg-[#D0CCC2]" />
                      <span className="w-2.5 h-2.5 rounded-full bg-[#D0CCC2]" />
                    </span>
                    <span className="text-[11.5px] font-mono text-[#565B61] bg-white border border-[#DCD8CF] rounded px-2.5 py-0.5 truncate">
                      {(business.website_url || `https://${business.slug}.example`).replace(/^https?:\/\//, '')}/support
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => setShowEmbedCode((v) => !v)}
                      className={cn(
                        'inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-medium border transition-colors',
                        showEmbedCode
                          ? 'bg-[#15171A] text-white border-[#15171A]'
                          : 'bg-white text-[#40454A] border-[#D6D2C8] hover:border-[#15171A]'
                      )}
                    >
                      <Code2 className="w-3 h-3" />
                      Embed
                    </button>
                    <button
                      type="button"
                      onClick={handleResetChat}
                      title="Start fresh visitor session"
                      className="inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-medium bg-white text-[#40454A] border border-[#D6D2C8] hover:border-[#15171A]"
                    >
                      <RotateCcw className="w-3 h-3" />
                      New chat
                    </button>
                  </div>
                </div>

                {showEmbedCode && (
                  <div className="px-4 py-3 bg-[#15181B] text-[#E3EFEA] border-b border-[#2C3136] space-y-2 animate-in-soft">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-mono text-[#9EC3B5]">
                        Step 2 · Active embed snippet for {business.name}
                      </span>
                      <button
                        type="button"
                        onClick={handleCopyEmbed}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white/10 hover:bg-white/20 text-white text-[11px]"
                      >
                        {copiedEmbed ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                        {copiedEmbed ? 'Copied' : 'Copy'}
                      </button>
                    </div>
                    <pre className="text-[11px] font-mono overflow-x-auto text-[#DCECE5] pb-0.5">
                      {buildEmbedSnippet(business.api_key)}
                    </pre>
                  </div>
                )}

                {/* Quick scenario buttons for smooth presentation */}
                <div className="px-4 py-3 bg-[#FAF9F5] border-b border-[#E6E3DB] space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold uppercase tracking-[0.05em] text-[#5F646A]">
                      Step 3 · Customer Scenarios (1-click send)
                    </span>
                    <input
                      type="text"
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      aria-label="Customer name"
                      className="text-[11.5px] bg-white border border-[#DCD8CF] rounded px-2 py-0.5 w-32 text-[#15171A] focus:outline-none focus:border-[#173B34]"
                      placeholder="Visitor name"
                    />
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {DEMO_SCENARIOS.map((sc) => (
                      <button
                        key={sc.id}
                        type="button"
                        disabled={sending}
                        onClick={() => {
                          setSelectedScenarioId(sc.id);
                          setCustomerName(sc.customerName);
                          if (turnCount > 0) {
                            // Start a clean session when firing a distinct scenario
                            const fresh = newSessionId();
                            setSessionId(fresh);
                            setActiveTicketCode('');
                            setActiveConvIdFromChat(null);
                            setLatestRawText('');
                            setTurnCount(0);
                            setChatMessages([
                              {
                                sender: 'bot',
                                sender_name: business.bot_name,
                                content: business.bot_greeting,
                                created_at: new Date().toISOString(),
                              },
                            ]);
                            // Send with the fresh session immediately
                            (async () => {
                              setSending(true);
                              setCompletedStep((s) => Math.max(s, 3));
                              setChatMessages([
                                {
                                  sender: 'bot',
                                  sender_name: business.bot_name,
                                  content: business.bot_greeting,
                                  created_at: new Date().toISOString(),
                                },
                                {
                                  sender: 'customer',
                                  sender_name: sc.customerName,
                                  content: sc.text,
                                  created_at: new Date().toISOString(),
                                },
                              ]);
                              try {
                                const res = await api.sendWidgetMessage({
                                  business_key: business.api_key,
                                  session_id: fresh,
                                  message: sc.text,
                                  customer_name: sc.customerName,
                                  channel: 'live_demo',
                                });
                                setChatMessages(res.messages);
                                setActiveTicketCode(res.conversation.ticket_code);
                                setActiveConvIdFromChat(res.conversation.id);
                                setLatestAnalysis(res.analysis);
                                setLatestRawText(sc.text);
                                setTurnCount(1);
                                setConversations((prev) => [
                                  res.conversation,
                                  ...prev.filter((c) => c.id !== res.conversation.id),
                                ]);
                                setJustArrivedId(res.conversation.id);
                                setSelectedConvId(res.conversation.id);
                                setCompletedStep(6);
                              } catch (e: unknown) {
                                setChatMessages((prev) => [
                                  ...prev,
                                  {
                                    sender: 'bot',
                                    sender_name: business.bot_name,
                                    content: `Could not reach backend: ${e instanceof Error ? e.message : 'error'}`,
                                    created_at: new Date().toISOString(),
                                  },
                                ]);
                              } finally {
                                setSending(false);
                              }
                            })();
                          } else {
                            handleSendCustomerMessage(sc.text, sc.customerName);
                          }
                        }}
                        className={cn(
                          'px-2.5 py-1 rounded-md text-[11.5px] font-medium border transition-colors text-left',
                          selectedScenarioId === sc.id && turnCount > 0
                            ? 'bg-[#173B34] text-white border-[#173B34]'
                            : 'bg-white text-[#2F3439] border-[#D8D4CA] hover:border-[#173B34]'
                        )}
                      >
                        {sc.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Actual embedded widget UI */}
                <div className="flex-1 flex flex-col min-h-0 bg-[#FBFBF9]">
                  <div
                    className="px-4 py-3 text-white flex items-center justify-between"
                    style={{ backgroundColor: accent }}
                  >
                    <div>
                      <div className="text-[14px] font-semibold flex items-center gap-2">
                        <MessageSquare className="w-4 h-4 opacity-90" />
                        {business.bot_name}
                      </div>
                      <div className="text-[11.5px] opacity-80">{business.bot_subtitle}</div>
                    </div>
                    {activeTicketCode && (
                      <span className="font-mono text-[11px] bg-white/15 border border-white/25 px-2 py-0.5 rounded">
                        {activeTicketCode}
                      </span>
                    )}
                  </div>

                  {/* Messages */}
                  <div className="flex-1 overflow-y-auto panel-scroll p-4 space-y-3">
                    {chatMessages.map((m, idx) => {
                      const isCust = m.sender === 'customer';
                      const isStaff = m.sender === 'staff';
                      return (
                        <div
                          key={m.id || idx}
                          className={cn(
                            'flex flex-col max-w-[87%] animate-in-soft',
                            isCust ? 'ml-auto items-end' : 'items-start'
                          )}
                        >
                          <span className="text-[10.5px] text-[#757A80] mb-1 px-1">
                            {isCust
                              ? `${m.sender_name || customerName} (Customer)`
                              : isStaff
                              ? `${m.sender_name || 'Support Staff'} · Human Agent`
                              : m.sender_name || business.bot_name}
                            {m.created_at ? ` · ${formatClock(m.created_at)}` : ''}
                          </span>
                          <div
                            className={cn(
                              'px-3.5 py-2.5 rounded-xl text-[13px] leading-relaxed whitespace-pre-wrap',
                              isCust
                                ? 'text-white rounded-br-sm'
                                : isStaff
                                ? 'bg-[#ECF5F0] text-[#143728] border border-[#B7DEC8] rounded-bl-sm'
                                : 'bg-white text-[#1A1D20] border border-[#E2DFD7] rounded-bl-sm'
                            )}
                            style={isCust ? { backgroundColor: accent } : undefined}
                          >
                            {m.content}
                          </div>
                        </div>
                      );
                    })}
                    {sending && (
                      <div className="text-[12px] text-[#6D7278] italic">
                        Analyzing message &amp; drafting reply...
                      </div>
                    )}
                    <div ref={chatEndRef} />
                  </div>

                  {/* Follow-up turn helper */}
                  {turnCount === 1 && activeScenario?.followup && (
                    <div className="px-4 py-2 bg-[#F5F3EE] border-t border-[#E6E3DB] flex items-center justify-between gap-2">
                      <span className="text-[11px] text-[#585D63] truncate">
                        Demo Turn 2: <span className="italic">“{activeScenario.followup}”</span>
                      </span>
                      <button
                        type="button"
                        disabled={sending}
                        onClick={() => handleSendCustomerMessage(activeScenario.followup)}
                        className="shrink-0 px-2.5 py-1 rounded-md text-[11px] font-semibold bg-white border border-[#CFCBC1] text-[#15171A] hover:border-[#173B34]"
                      >
                        Send follow-up
                      </button>
                    </div>
                  )}

                  {/* Chat input */}
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      handleSendCustomerMessage();
                    }}
                    className="p-3 bg-white border-t border-[#E2DFD7] flex items-center gap-2"
                  >
                    <input
                      type="text"
                      value={draftMsg}
                      onChange={(e) => setDraftMsg(e.target.value)}
                      placeholder={business.placeholder_text || 'Type any customer message...'}
                      disabled={sending}
                      className="flex-1 rounded-lg border border-[#D7D3C9] px-3.5 py-2 text-[13px] text-[#15171A] focus:outline-none focus:border-[#173B34]"
                    />
                    <button
                      type="submit"
                      disabled={!draftMsg.trim() || sending}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-[13px] font-semibold text-white disabled:opacity-45 transition-opacity"
                      style={{ backgroundColor: accent }}
                    >
                      <Send className="w-3.5 h-3.5" />
                      Send
                    </button>
                  </form>
                  <div className="px-4 py-1.5 text-center text-[10.5px] text-[#7D8288] bg-white border-t border-[#F0EDE6]">
                    Powered by <strong className="text-[#454A50]">ECHOSENSE</strong> · Multi-turn NLP + live human replies
                  </div>
                </div>
              </section>

              {/* RIGHT PANE: LIVE BUSINESS DASHBOARD QUEUE & REVIEW */}
              <section className="xl:col-span-7 card-paper rounded-2xl overflow-hidden flex flex-col min-h-[640px] max-h-[760px]">
                <div className="px-5 py-3 bg-[#FAF9F5] border-b border-[#E2DFD7] flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    {selectedConvId && (
                      <button
                        type="button"
                        onClick={() => setSelectedConvId(null)}
                        className="inline-flex items-center gap-1 text-[12px] font-medium text-[#454A50] hover:text-[#15171A] px-2 py-1 rounded-md border border-[#DCD8CF] bg-white"
                      >
                        <ArrowLeft className="w-3.5 h-3.5" />
                        Queue ({conversations.length})
                      </button>
                    )}
                    <div className="truncate">
                      <span className="text-[13px] font-semibold text-[#15171A]">
                        {business.name} — Staff Complaint Inbox
                      </span>
                      <span className="hidden sm:inline text-[11.5px] text-[#72777D] ml-2">
                        Step 6 &amp; Step 7 · Human review &amp; live replies
                      </span>
                    </div>
                  </div>
                  <Link
                    to="/dashboard/rules"
                    className="inline-flex items-center gap-1 text-[11.5px] font-medium text-[#173B34] hover:underline shrink-0"
                  >
                    <SlidersHorizontal className="w-3.5 h-3.5" />
                    Rules
                  </Link>
                </div>

                {selectedConvId ? (
                  <div className="flex-1 min-h-0 overflow-hidden">
                    <ComplaintDetail
                      key={`${selectedConvId}-${turnCount}-${detailRev}`}
                      conversationId={selectedConvId}
                      staff={staff}
                      actorName={business.owner_name}
                      compact
                      onUpdated={(updated, updatedMsgs) => {
                        setCompletedStep(7);
                        setConversations((prev) =>
                          prev.map((c) => (c.id === updated.id ? updated : c))
                        );
                        if (updated.id === activeConvIdFromChat && updatedMsgs) {
                          setChatMessages(updatedMsgs);
                        }
                      }}
                      onDeleted={(id) => {
                        setConversations((prev) => prev.filter((c) => c.id !== id));
                        setSelectedConvId(null);
                      }}
                    />
                  </div>
                ) : (
                  <div className="flex-1 overflow-y-auto panel-scroll divide-y divide-[#ECE9E1]">
                    {queueError ? (
                      <div className="p-8 text-center space-y-2.5">
                        <p className="text-[13px] text-[#9E2E1A]">{queueError}</p>
                        <button
                          type="button"
                          onClick={loadConversations}
                          className="px-3 py-1.5 rounded-lg text-[12px] font-medium border border-[#D4D0C6] bg-white hover:border-[#173B34]"
                        >
                          Retry loading queue
                        </button>
                      </div>
                    ) : conversations.length === 0 ? (
                      <div className="p-12 text-center text-sm text-[#6F747A]">
                        No conversations yet for <strong>{business.name}</strong>. Send a message on the left to create the first ticket!
                      </div>
                    ) : (
                      conversations.map((c) => {
                        const isFresh = justArrivedId === c.id;
                        return (
                          <button
                            key={c.id}
                            type="button"
                            onClick={() => setSelectedConvId(c.id)}
                            className={cn(
                              'w-full text-left px-5 py-3.5 hover:bg-[#FAF9F5] transition-colors flex flex-col gap-1.5',
                              isFresh && 'bg-[#EBF2EF]/60 animate-in-soft'
                            )}
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex items-center gap-2 min-w-0">
                                <span className="font-mono text-[11.5px] font-semibold text-[#173B34]">
                                  {c.ticket_code}
                                </span>
                                {isFresh && (
                                  <span className="px-1.5 py-0.5 rounded bg-[#173B34] text-white text-[9.5px] font-mono uppercase">
                                    New
                                  </span>
                                )}
                                <span className="text-[13.5px] font-semibold text-[#15171A] truncate">
                                  {c.customer_name}
                                </span>
                                {c.order_ref && (
                                  <span className="font-mono text-[11px] text-[#757A80]">
                                    #{c.order_ref}
                                  </span>
                                )}
                              </div>
                              <span className="text-[11px] font-mono text-[#7C8186] tabular shrink-0">
                                {formatRelativeTime(c.created_at)}
                              </span>
                            </div>

                            <p className="text-[12.5px] text-[#3F4449] line-clamp-2 leading-relaxed">
                              {c.ai_summary}
                            </p>

                            <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                              <PriorityBadge priority={c.priority} size="xs" />
                              <SentimentBadge
                                sentiment={c.sentiment}
                                frustrated={c.ai_frustration_detected && c.sentiment === 'Negative'}
                                size="xs"
                              />
                              <span className="px-2 py-0.5 rounded-md bg-[#F2F0EA] text-[#3F4449] text-[11px] font-medium">
                                {c.category}
                              </span>
                              <StatusBadge status={c.status} size="xs" />
                              <VerificationBadge
                                verified={c.human_verified}
                                overridden={c.has_human_override}
                                size="xs"
                              />
                            </div>
                          </button>
                        );
                      })
                    )}
                  </div>
                )}
              </section>
            </div>

            {/* LIVE NLP PIPELINE INSPECTOR (Steps 4 & 5 breakdown) */}
            <section className="card-paper rounded-2xl p-5 sm:p-6">
              <div className="flex flex-wrap items-baseline justify-between gap-2 mb-4">
                <div>
                  <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#173B34]">
                    Step 4 &amp; Step 5 · Live Backend Pipeline Inspector
                  </span>
                  <h2 className="text-[17px] font-semibold text-[#15171A] mt-0.5">
                    {latestAnalysis
                      ? `Explainability trace for ${activeTicketCode || 'latest message'}`
                      : 'Send a customer message above to inspect tokenization, sentiment, entities, and urgency rules'}
                  </h2>
                </div>
                {latestAnalysis && (
                  <span className="text-[12px] text-[#5C6166]">
                    Evaluated against <strong>{business.name}</strong>’s saved urgency rules
                  </span>
                )}
              </div>

              {latestAnalysis ? (
                <PipelineTrace analysis={latestAnalysis} rawText={latestRawText} />
              ) : (
                <div className="rounded-xl border border-dashed border-[#D6D2C8] bg-[#FAF9F6] px-6 py-8 text-center text-[13.5px] text-[#666B70]">
                  Tip for demonstration: click <strong className="text-[#15171A]">“Synopsis example”</strong> in the left customer pane to run the exact delayed-order message from page 4 of the ETP synopsis end-to-end.
                </div>
              )}
            </section>
          </>
        )}
      </main>
    </div>
  );
}

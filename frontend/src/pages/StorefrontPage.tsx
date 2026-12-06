import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  Check,
  Code2,
  Copy,
  ExternalLink,
  MessageSquare,
  Package,
  RotateCcw,
  Send,
  ShoppingBag,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import { buildEmbedSnippet, cn, copyToClipboard, formatClock } from '../lib/format';
import type { Business, ChatMessage } from '../types';
import { DEMO_SCENARIOS } from '../types';

const KORA_PRODUCTS = [
  {
    name: 'Speckled Stoneware Pitcher',
    sku: 'KR-5104',
    finish: 'Raw oatmeal mineral glaze',
    price: '$84',
    image: '/images/kora-vase.jpg',
    sampleIssue: 'The speckled stoneware pitcher in order #KR-5104 arrived cracked straight out of the box. Very little padding inside!',
  },
  {
    name: 'Terracotta-Base Mug Duo',
    sku: 'KR-5189',
    finish: 'Set of 2 with linen napkin',
    price: '$48',
    image: '/images/kora-mug-set.jpg',
    sampleIssue: 'Just wanted to say my terracotta-base mug duo #KR-5189 arrived early and looks gorgeous. Great quality!',
  },
  {
    name: 'Low Moss Serving Bowl',
    sku: 'KR-5210',
    finish: 'Wheel-thrown 28 cm',
    price: '$92',
    image: '/images/kora-bowl.jpg',
    sampleIssue: 'My order was supposed to arrive three days ago. I have contacted support twice and nobody has helped me.',
  },
];

const SAMPLE_ORDERS = [
  { ref: 'KR-5210', item: 'Low Moss Serving Bowl', date: 'Nov 29', status: 'Delayed in transit' },
  { ref: 'KR-5104', item: 'Speckled Stoneware Pitcher ×2', date: 'Dec 02', status: 'Delivered' },
  { ref: 'INV-8842', item: 'Dining Linen Bundle ($240)', date: 'Dec 05', status: 'Billed twice' },
];

export function StorefrontPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { publicBusinesses, business: authBiz, switchDemoBusiness } = useAuth();

  const openSelectedInbox = async (slug?: string) => {
    if (slug) {
      await switchDemoBusiness(slug);
    }
    navigate('/dashboard/complaints');
  };

  const slugParam = searchParams.get('business') || authBiz?.slug || 'kora-home';
  const selectedBiz: Business | undefined =
    publicBusinesses.find((b) => b.slug === slugParam) || publicBusinesses[0];

  const [widgetOpen, setWidgetOpen] = useState(false);
  const [showEmbedModal, setShowEmbedModal] = useState(false);
  const [copied, setCopied] = useState(false);

  const [sessionId, setSessionId] = useState('');
  const [ticketCode, setTicketCode] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [bagCount, setBagCount] = useState(0);
  const endRef = useRef<HTMLDivElement>(null);

  // Initialize or restore chat session for selected business
  useEffect(() => {
    if (!selectedBiz) return;
    const key = `es_storefront_sess_${selectedBiz.slug}`;
    let sid = '';
    try {
      sid = sessionStorage.getItem(key) || '';
    } catch {
      // ignore
    }
    if (!sid) {
      sid = `sf_${Math.random().toString(36).slice(2, 9)}_${Date.now().toString(36)}`;
      try {
        sessionStorage.setItem(key, sid);
      } catch {
        // ignore
      }
    }
    setSessionId(sid);
    setTicketCode('');
    setMessages([
      {
        sender: 'bot',
        sender_name: selectedBiz.bot_name,
        content: selectedBiz.bot_greeting,
        created_at: new Date().toISOString(),
      },
    ]);

    api
      .getWidgetSession(sid, selectedBiz.api_key)
      .then((res) => {
        if (res.conversation && res.messages.length > 0) {
          setTicketCode(res.conversation.ticket_code);
          setMessages(res.messages);
        }
      })
      .catch(() => {});
  }, [selectedBiz?.id, selectedBiz?.api_key, selectedBiz?.bot_greeting, selectedBiz?.bot_name]);

  // Poll for live human staff replies sent from dashboard
  useEffect(() => {
    if (!selectedBiz || !ticketCode || !sessionId) return;
    const iv = setInterval(() => {
      api
        .getWidgetSession(sessionId, selectedBiz.api_key)
        .then((res) => {
          if (res.messages.length > messages.length) {
            setMessages(res.messages);
          }
        })
        .catch(() => {});
    }, 2800);
    return () => clearInterval(iv);
  }, [selectedBiz, ticketCode, sessionId, messages.length]);

  useEffect(() => {
    if (widgetOpen) endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [messages.length, widgetOpen]);

  const sendMessage = async (textOverride?: string) => {
    if (!selectedBiz || sending) return;
    const content = (textOverride ?? input).trim();
    if (!content) return;
    setSending(true);
    setInput('');
    setWidgetOpen(true);

    setMessages((prev) => [
      ...prev,
      {
        sender: 'customer',
        sender_name: 'Storefront Visitor',
        content,
        created_at: new Date().toISOString(),
      },
    ]);

    try {
      const res = await api.sendWidgetMessage({
        business_key: selectedBiz.api_key,
        session_id: sessionId,
        message: content,
        customer_name: 'Storefront Visitor',
        channel: 'embed_widget',
      });
      setTicketCode(res.conversation.ticket_code);
      setMessages(res.messages);
    } catch (e: unknown) {
      setMessages((prev) => [
        ...prev,
        {
          sender: 'bot',
          sender_name: selectedBiz.bot_name,
          content: e instanceof Error ? e.message : 'Unable to send message right now. Please try again.',
          created_at: new Date().toISOString(),
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  const resetChat = () => {
    if (!selectedBiz) return;
    const fresh = `sf_${Math.random().toString(36).slice(2, 9)}_${Date.now().toString(36)}`;
    try {
      sessionStorage.setItem(`es_storefront_sess_${selectedBiz.slug}`, fresh);
    } catch {
      // ignore
    }
    setSessionId(fresh);
    setTicketCode('');
    setMessages([
      {
        sender: 'bot',
        sender_name: selectedBiz.bot_name,
        content: selectedBiz.bot_greeting,
        created_at: new Date().toISOString(),
      },
    ]);
  };

  const handleCopySnippet = async () => {
    if (!selectedBiz) return;
    await copyToClipboard(buildEmbedSnippet(selectedBiz.api_key));
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const accent = selectedBiz?.accent_color || '#173B34';
  const isLeft = selectedBiz?.widget_position === 'bottom-left';
  const isKora = !selectedBiz || selectedBiz.slug === 'kora-home';
  const isNorthline = selectedBiz?.slug === 'northline-express';
  const isVerve = selectedBiz?.slug === 'verve-pay';

  return (
    <div className="min-h-screen bg-[#FAF8F4] text-[#1A1C1E] flex flex-col">
      {/* Subtle host-demo control bar */}
      <div className="sticky top-0 z-40 bg-[#15171A] text-[#E9E7E1] px-4 sm:px-6 py-2.5 text-[12px] flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-[#D0CEC8] hover:text-white font-medium"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            ECHOSENSE
          </Link>
          <span className="text-[#4B5056]">|</span>
          <span className="text-[#B8B6B0]">Sample host website preview for:</span>
          <select
            value={selectedBiz?.slug || ''}
            onChange={(e) => setSearchParams({ business: e.target.value })}
            className="bg-[#23272C] border border-[#3B4047] text-white rounded px-2.5 py-1 text-[12px] focus:outline-none"
          >
            {publicBusinesses.map((b) => (
              <option key={b.id} value={b.slug}>
                {b.name}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowEmbedModal(true)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-[#23272C] border border-[#3B4047] hover:bg-[#2F343B] text-white text-[11.5px]"
          >
            <Code2 className="w-3.5 h-3.5" />
            View embed code
          </button>
          {selectedBiz && (
            <a
              href={`/api/sample-site/${selectedBiz.slug}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#23272C] border border-[#3B4047] hover:bg-[#2F343B] text-white text-[11.5px]"
            >
              Standalone HTML
              <ExternalLink className="w-3 h-3" />
            </a>
          )}
          <button
            type="button"
            onClick={() => openSelectedInbox(selectedBiz?.slug)}
            className="inline-flex items-center gap-1 px-3 py-1 rounded bg-[#173B34] hover:bg-[#1E4B42] text-white font-medium text-[11.5px]"
          >
            Open {selectedBiz?.name.split(' ')[0]} inbox →
          </button>
        </div>
      </div>

      {/* Storefront Header */}
      <header className="border-b border-[#E5E1D8] bg-[#FAF8F4]">
        <div className="max-w-6xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between">
          <div className="flex items-baseline gap-2.5">
            <span
              className="text-[20px] font-semibold tracking-[-0.025em]"
              style={{ color: accent }}
            >
              {selectedBiz?.name || 'Kora Home Goods'}
            </span>
            <span className="hidden sm:inline text-[11.5px] uppercase tracking-[0.08em] text-[#7D7970]">
              {selectedBiz?.industry || 'Ceramics & Tableware'}
            </span>
          </div>
          <nav className="hidden md:flex items-center gap-7 text-[13.5px] text-[#55534E]">
            <span>{isVerve ? 'Checkout API' : isNorthline ? 'Track Parcel' : 'Tableware'}</span>
            <span>{isVerve ? 'Pricing' : isNorthline ? 'Rates' : 'Linens'}</span>
            <span>{isVerve ? 'Docs' : isNorthline ? 'Claims' : 'Journal'}</span>
            <button
              type="button"
              onClick={() => setWidgetOpen(true)}
              className="font-medium underline underline-offset-4 hover:opacity-75"
              style={{ color: accent }}
            >
              Support
            </button>
          </nav>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setWidgetOpen(true)}
              className="inline-flex items-center gap-1.5 text-[13px] font-medium px-3 py-1.5 rounded-md border border-[#DAD5C9] bg-white hover:border-[#1A1C1E]"
            >
              <ShoppingBag className="w-3.5 h-3.5" />
              <span className="tabular">{isKora ? `Bag (${bagCount})` : 'Portal'}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <main className="flex-1">
        <section className="max-w-6xl mx-auto px-5 sm:px-8 py-14 sm:py-18 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-5 space-y-5">
            <p className="text-[11.5px] font-medium uppercase tracking-[0.1em] text-[#767268]">
              {isVerve
                ? 'Merchant Infrastructure'
                : isNorthline
                ? 'Regional Express Network'
                : 'Autumn Studio Collection'}
            </p>
            <h1 className="font-editorial text-[46px] sm:text-[56px] leading-[1.03] text-[#1A1C1E] tracking-[-0.01em]">
              {isVerve
                ? 'Calm, reliable payments for online stores.'
                : isNorthline
                ? 'Next-day parcels, tracked door to door.'
                : 'Quiet stoneware for the everyday table.'}
            </h1>
            <p className="text-[15px] leading-relaxed text-[#57554F]">
              {isVerve
                ? 'Hosted checkout, automated invoicing, and instant webhooks. Need help with an outage, billing error, or 2FA lockout? Open our support widget anytime.'
                : isNorthline
                ? 'Domestic freight and last-mile courier services. Have a delayed parcel or transit damage claim? Start a chat in the corner widget to create a prioritized ticket.'
                : 'Wheel-thrown in small batches with raw speckled clay and matte mineral glazes. Shipped carefully in double-walled cartons with live order care.'}
            </p>
            <div className="flex flex-wrap gap-3 pt-1">
              <button
                type="button"
                onClick={() => setWidgetOpen(true)}
                className="px-5 py-2.5 rounded-lg text-[13.5px] font-semibold text-white transition-opacity hover:opacity-90"
                style={{ backgroundColor: accent }}
              >
                Need help with an order?
              </button>
              <button
                type="button"
                onClick={() => {
                  setWidgetOpen(true);
                  sendMessage(DEMO_SCENARIOS[0].text);
                }}
                className="px-4 py-2.5 rounded-lg text-[13px] font-medium border border-[#D4CFC3] bg-white text-[#1A1C1E] hover:border-[#1A1C1E]"
              >
                Simulate delayed order chat
              </button>
            </div>
          </div>

          <div className="lg:col-span-7">
            <div className="rounded-2xl overflow-hidden border border-[#E2DDD3] bg-[#EAE5DA]">
              <img
                src="/images/kora-hero.jpg"
                alt="Handcrafted stoneware dinnerware on an oak dining table"
                className="w-full h-[360px] sm:h-[420px] object-cover block"
              />
            </div>
          </div>
        </section>

        {/* Catalog Grid */}
        <section className="max-w-6xl mx-auto px-5 sm:px-8 pb-16">
          <div className="flex items-baseline justify-between mb-6 pb-3 border-b border-[#E5E1D8]">
            <h2 className="text-[18px] font-semibold tracking-[-0.015em]">
              {isKora ? 'Featured pieces' : 'Sample catalog & quick issue triggers'}
            </h2>
            <span className="text-[12.5px] text-[#737069]">
              Click “Report issue” on any item to test the embedded chatbot
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {KORA_PRODUCTS.map((p) => (
              <article
                key={p.sku}
                className="bg-white rounded-xl border border-[#E5E1D8] overflow-hidden flex flex-col"
              >
                <div className="aspect-square bg-[#EFECE5] overflow-hidden">
                  <img
                    src={p.image}
                    alt={p.name}
                    className="w-full h-full object-cover hover:scale-[1.02] transition-transform duration-500"
                  />
                </div>
                <div className="p-4 flex-1 flex flex-col justify-between gap-4">
                  <div>
                    <div className="flex items-baseline justify-between gap-2">
                      <h3 className="text-[15px] font-semibold text-[#1A1C1E]">{p.name}</h3>
                      <span className="text-[14px] font-semibold tabular">{p.price}</span>
                    </div>
                    <p className="text-[12.5px] text-[#6E6B64] mt-0.5">{p.finish}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setBagCount((c) => c + 1)}
                      className="flex-1 px-3 py-2 rounded-lg text-[12.5px] font-medium border border-[#D8D3C8] hover:border-[#1A1C1E] transition-colors"
                    >
                      Add to bag
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setWidgetOpen(true);
                        setInput(p.sampleIssue);
                      }}
                      className="px-3 py-2 rounded-lg text-[12px] font-medium bg-[#F4F1EA] text-[#3B3935] hover:bg-[#EAE5DB] transition-colors"
                    >
                      Report issue
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>

        {/* Recent Customer Orders helper section */}
        <section className="max-w-6xl mx-auto px-5 sm:px-8 pb-28">
          <div className="bg-white rounded-2xl border border-[#E5E1D8] p-6">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <div className="flex items-center gap-2">
                <Package className="w-4 h-4 text-[#5E5B54]" />
                <h3 className="text-[15px] font-semibold">Sample Customer Order History</h3>
              </div>
              <span className="text-[12px] text-[#75726B]">
                Reference these IDs while testing the support chatbot
              </span>
            </div>
            <div className="divide-y divide-[#ECE8DF]">
              {SAMPLE_ORDERS.map((o) => (
                <div
                  key={o.ref}
                  className="py-3 flex flex-wrap items-center justify-between gap-3 text-[13.5px]"
                >
                  <div className="flex items-center gap-4">
                    <span className="font-mono text-[12px] font-semibold text-[#1A1C1E] bg-[#F4F2EC] px-2 py-0.5 rounded">
                      #{o.ref}
                    </span>
                    <span className="text-[#2C2E30]">{o.item}</span>
                    <span className="text-[12px] text-[#7E7B74] hidden sm:inline">{o.date}</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-[12px] text-[#5C5953]">{o.status}</span>
                    <button
                      type="button"
                      onClick={() => {
                        setWidgetOpen(true);
                        setInput(
                          o.ref === 'INV-8842'
                            ? 'I was charged twice on my card for invoice INV-8842 — $240 deducted two times yesterday. Please refund!'
                            : o.ref === 'KR-5210'
                            ? 'My order #KR-5210 was supposed to arrive three days ago. I have contacted support twice and nobody has helped me.'
                            : 'The stoneware pitcher in order #KR-5104 arrived cracked straight out of the box with almost no padding!'
                        );
                      }}
                      className="text-[12px] font-semibold underline underline-offset-2"
                      style={{ color: accent }}
                    >
                      Ask support
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>

      {/* FLOATING EMBEDDED CHAT WIDGET */}
      {selectedBiz && (
        <div
          className={cn(
            'fixed bottom-5 z-50 flex flex-col gap-3',
            isLeft ? 'left-5 items-start' : 'right-5 items-end'
          )}
        >
          {widgetOpen && (
            <div className="w-[372px] max-w-[calc(100vw-32px)] h-[520px] max-h-[calc(100vh-110px)] rounded-2xl border border-[#DFDCD3] bg-[#FBFBF9] shadow-[0_20px_55px_rgba(20,22,26,0.18)] flex flex-col overflow-hidden animate-in-soft">
              <div
                className="px-4 py-3.5 text-white flex items-center justify-between"
                style={{ backgroundColor: accent }}
              >
                <div>
                  <div className="text-[14px] font-semibold">{selectedBiz.bot_name}</div>
                  <div className="text-[11.5px] opacity-80">{selectedBiz.bot_subtitle}</div>
                </div>
                <div className="flex items-center gap-1">
                  {ticketCode && (
                    <button
                      type="button"
                      onClick={resetChat}
                      title="Start new conversation"
                      className="p-1.5 rounded-md bg-white/15 hover:bg-white/25 text-white"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setWidgetOpen(false)}
                    aria-label="Close widget"
                    className="p-1.5 rounded-md bg-white/15 hover:bg-white/25 text-white"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {ticketCode && (
                <div className="px-4 py-1.5 bg-[#EFECE6] border-b border-[#E2DFD7] text-[11px] text-[#3F4449] flex items-center justify-between">
                  <span>
                    Synced ticket <strong className="font-mono">{ticketCode}</strong>
                  </span>
                  <button
                    type="button"
                    onClick={() => openSelectedInbox(selectedBiz.slug)}
                    className="font-medium underline"
                  >
                    Inspect in dashboard
                  </button>
                </div>
              )}

              <div className="flex-1 overflow-y-auto panel-scroll p-3.5 space-y-3">
                {messages.map((m, i) => {
                  const isCust = m.sender === 'customer';
                  const isStaff = m.sender === 'staff';
                  return (
                    <div
                      key={m.id || i}
                      className={cn(
                        'flex flex-col max-w-[86%]',
                        isCust ? 'ml-auto items-end' : 'items-start'
                      )}
                    >
                      <span className="text-[10px] text-[#767B81] mb-0.5 px-1">
                        {isCust
                          ? 'You'
                          : isStaff
                          ? `${m.sender_name} · Human Agent`
                          : m.sender_name || selectedBiz.bot_name}
                        {m.created_at ? ` · ${formatClock(m.created_at)}` : ''}
                      </span>
                      <div
                        className={cn(
                          'px-3 py-2 rounded-xl text-[12.5px] leading-relaxed whitespace-pre-wrap',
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
                <div ref={endRef} />
              </div>

              {!ticketCode && (
                <div className="px-3.5 py-2 bg-[#F6F4EF] border-t border-[#EAE7DF] flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => sendMessage(DEMO_SCENARIOS[0].text)}
                    className="text-[11px] bg-white border border-[#DCD8CF] hover:border-[#1A1C1E] px-2 py-1 rounded-md text-[#35393E]"
                  >
                    Delayed order example
                  </button>
                  <button
                    type="button"
                    onClick={() => sendMessage(DEMO_SCENARIOS[1].text)}
                    className="text-[11px] bg-white border border-[#DCD8CF] hover:border-[#1A1C1E] px-2 py-1 rounded-md text-[#35393E]"
                  >
                    Damaged item
                  </button>
                </div>
              )}

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  sendMessage();
                }}
                className="p-2.5 bg-white border-t border-[#E2DFD7] flex gap-2"
              >
                <input
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder={selectedBiz.placeholder_text}
                  disabled={sending}
                  className="flex-1 rounded-lg border border-[#D7D3C9] px-3 py-2 text-[12.5px] focus:outline-none focus:border-[#173B34]"
                />
                <button
                  type="submit"
                  disabled={!input.trim() || sending}
                  className="px-3 py-2 rounded-lg text-white text-[12.5px] font-semibold disabled:opacity-45"
                  style={{ backgroundColor: accent }}
                >
                  <Send className="w-3.5 h-3.5" />
                </button>
              </form>
              <div className="text-center text-[10px] text-[#7D8288] py-1.5 bg-white border-t border-[#F0EDE6]">
                Powered by <strong>ECHOSENSE</strong> · AI-assisted human support
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={() => setWidgetOpen((v) => !v)}
            className="inline-flex items-center gap-2.5 px-4 py-3 rounded-full text-white text-[13.5px] font-semibold shadow-[0_10px_28px_rgba(20,22,26,0.22)] hover:translate-y-[-1px] transition-transform"
            style={{ backgroundColor: accent }}
          >
            {widgetOpen ? <X className="w-4 h-4" /> : <MessageSquare className="w-4 h-4" />}
            <span>{widgetOpen ? 'Close chat' : selectedBiz.bot_name}</span>
          </button>
        </div>
      )}

      {/* Embed Snippet Modal */}
      {showEmbedModal && selectedBiz && (
        <div
          className="fixed inset-0 z-50 bg-black/45 backdrop-blur-[2px] flex items-center justify-center p-4"
          onClick={() => setShowEmbedModal(false)}
        >
          <div
            className="bg-white rounded-2xl border border-[#DFDCD3] max-w-2xl w-full p-6 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-[17px] font-semibold text-[#15171A]">
                  Website integration snippet — {selectedBiz.name}
                </h3>
                <p className="text-[13px] text-[#5C6166] mt-0.5">
                  Paste this single tag before the closing <code className="font-mono">&lt;/body&gt;</code> tag of any HTML website.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowEmbedModal(false)}
                className="p-1.5 rounded-md hover:bg-[#F2F0EA]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <pre className="bg-[#15181B] text-[#DCECE5] rounded-xl p-4 text-[12px] font-mono overflow-x-auto leading-relaxed">
              {buildEmbedSnippet(selectedBiz.api_key)}
            </pre>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <a
                href={`/api/sample-site/${selectedBiz.slug}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#173B34] hover:underline"
              >
                Open pure HTML site running this script
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
              <button
                type="button"
                onClick={handleCopySnippet}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-[13px] font-semibold bg-[#173B34] text-white hover:bg-[#0F2A24]"
              >
                {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? 'Copied snippet' : 'Copy snippet'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

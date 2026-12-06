import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Check,
  Copy,
  ExternalLink,
  MessageSquare,
  RefreshCw,
  Save,
  Send,
  ShieldCheck,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../lib/api';
import { buildEmbedSnippet, cn, copyToClipboard } from '../../lib/format';
import { useDashboardContext } from './DashboardLayout';

const PRESET_COLORS = [
  { name: 'Spruce', hex: '#173B34' },
  { name: 'Harbor', hex: '#1E3A5F' },
  { name: 'Plum Slate', hex: '#312E48' },
  { name: 'Walnut', hex: '#5C3A21' },
  { name: 'Deep Teal', hex: '#1D4D4F' },
  { name: 'Charcoal', hex: '#1F2428' },
];

export function EmbedStudioTab() {
  const { business } = useDashboardContext();
  const { updateLocalBusiness } = useAuth();

  const [botName, setBotName] = useState(business.bot_name);
  const [botSubtitle, setBotSubtitle] = useState(business.bot_subtitle);
  const [botGreeting, setBotGreeting] = useState(business.bot_greeting);
  const [placeholder, setPlaceholder] = useState(business.placeholder_text);
  const [accentColor, setAccentColor] = useState(business.accent_color);
  const [position, setPosition] = useState<'bottom-right' | 'bottom-left'>(business.widget_position);
  const [collectOrder, setCollectOrder] = useState(business.collect_order_id ?? true);
  const [autoFollowup, setAutoFollowup] = useState(business.auto_followup ?? true);

  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedKey, setCopiedKey] = useState(false);
  const [confirmRotate, setConfirmRotate] = useState(false);
  const [regenerating, setRegenerating] = useState(false);

  useEffect(() => {
    setBotName(business.bot_name);
    setBotSubtitle(business.bot_subtitle);
    setBotGreeting(business.bot_greeting);
    setPlaceholder(business.placeholder_text);
    setAccentColor(business.accent_color);
    setPosition(business.widget_position);
    setCollectOrder(business.collect_order_id ?? true);
    setAutoFollowup(business.auto_followup ?? true);
  }, [business.id]);

  const snippet = buildEmbedSnippet(business.api_key);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedMsg('');
    setErrorMsg('');
    try {
      const res = await api.updateSettings({
        bot_name: botName,
        bot_subtitle: botSubtitle,
        bot_greeting: botGreeting,
        placeholder_text: placeholder,
        accent_color: accentColor,
        widget_position: position,
        collect_order_id: collectOrder,
        auto_followup: autoFollowup,
      });
      updateLocalBusiness(res.business);
      setSavedMsg('Widget configuration saved — embedded sites update immediately.');
      setTimeout(() => setSavedMsg(''), 3200);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not save widget settings.');
    } finally {
      setSaving(false);
    }
  };

  const handleRegenerateKey = async () => {
    if (!confirmRotate) {
      setConfirmRotate(true);
      setTimeout(() => setConfirmRotate(false), 4500);
      return;
    }
    setRegenerating(true);
    setErrorMsg('');
    try {
      const res = await api.regenerateApiKey();
      updateLocalBusiness(res.business);
      setConfirmRotate(false);
      setSavedMsg('API key rotated. Update any external HTML pages with the new snippet.');
      setTimeout(() => setSavedMsg(''), 4000);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not rotate API key.');
    } finally {
      setRegenerating(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <div className="text-[11.5px] font-semibold uppercase tracking-[0.06em] text-[#173B34]">
            Step 1 &amp; Step 2 · Website Integration
          </div>
          <h1 className="text-[24px] sm:text-[28px] font-semibold tracking-[-0.025em] text-[#15171A] mt-0.5">
            Chatbot &amp; Embed Studio
          </h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            to={`/storefront?business=${business.slug}`}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-[12.5px] font-medium border border-[#D4D0C6] bg-white hover:border-[#173B34]"
          >
            Preview on sample site
          </Link>
          <a
            href={`/api/sample-site/${business.slug}`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-[12.5px] font-semibold bg-[#173B34] text-white hover:bg-[#0F2A24]"
          >
            Open plain HTML test site
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      </div>

      {/* Embed snippet card */}
      <section className="card-paper rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-[16px] font-semibold text-[#15171A]">
              JavaScript embed snippet for {business.name}
            </h2>
            <p className="text-[13px] text-[#5C6166] mt-0.5">
              Add this single tag before the closing <code className="font-mono text-[12px]">&lt;/body&gt;</code> element. Renders inside an isolated Shadow DOM so your site’s CSS is never affected.
            </p>
          </div>
          <button
            type="button"
            onClick={async () => {
              await copyToClipboard(snippet);
              setCopiedCode(true);
              setTimeout(() => setCopiedCode(false), 1800);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-[12.5px] font-semibold bg-[#15171A] text-white hover:bg-[#2B3036]"
          >
            {copiedCode ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            {copiedCode ? 'Copied code' : 'Copy snippet'}
          </button>
        </div>

        <pre className="bg-[#15181B] text-[#DCECE5] rounded-xl p-4 text-[12.5px] font-mono overflow-x-auto leading-relaxed">
          {snippet}
        </pre>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1 text-[12px]">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 text-[#565B61]">
              <ShieldCheck className="w-3.5 h-3.5 text-[#256448]" />
              Business API key:
            </span>
            <code className="font-mono bg-[#F2F0EA] border border-[#DFDCD3] px-2 py-0.5 rounded text-[#15171A]">
              {business.api_key}
            </code>
            <button
              type="button"
              onClick={async () => {
                await copyToClipboard(business.api_key);
                setCopiedKey(true);
                setTimeout(() => setCopiedKey(false), 1500);
              }}
              className="text-[#173B34] font-medium hover:underline"
            >
              {copiedKey ? 'Copied' : 'Copy key'}
            </button>
          </div>

          <button
            type="button"
            onClick={handleRegenerateKey}
            disabled={regenerating}
            className={cn(
              'inline-flex items-center gap-1 font-medium rounded-md transition-colors',
              confirmRotate
                ? 'px-2.5 py-1 bg-[#FDF1EE] border border-[#F2CBC2] text-[#9E2E1A]'
                : 'text-[#70757B] hover:text-[#9E2E1A]'
            )}
          >
            <RefreshCw className={cn('w-3 h-3', regenerating && 'animate-spin')} />
            {regenerating ? 'Rotating...' : confirmRotate ? 'Click again to confirm rotation' : 'Rotate key'}
          </button>
        </div>
      </section>

      {/* Customizer + Live preview */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <form onSubmit={handleSave} className="lg:col-span-6 card-paper rounded-2xl p-5 sm:p-6 space-y-4">
          <h2 className="text-[16px] font-semibold text-[#15171A]">Appearance &amp; behavior</h2>

          {savedMsg && (
            <div className="rounded-lg border border-[#BDDCCB] bg-[#ECF5F0] px-3 py-2 text-[12.5px] text-[#1E563D] font-medium">
              {savedMsg}
            </div>
          )}
          {errorMsg && (
            <div className="rounded-lg border border-[#F2CBC2] bg-[#FDF1EE] px-3 py-2 text-[12.5px] text-[#9E2E1A] font-medium">
              {errorMsg}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-[12px] font-semibold text-[#41464B] mb-1">Bot display name</label>
              <input
                type="text"
                required
                value={botName}
                onChange={(e) => setBotName(e.target.value)}
                className="w-full rounded-lg border border-[#D4D0C6] px-3 py-2 text-[13px] focus:outline-none focus:border-[#173B34]"
              />
            </div>
            <div>
              <label className="block text-[12px] font-semibold text-[#41464B] mb-1">Header subtitle</label>
              <input
                type="text"
                value={botSubtitle}
                onChange={(e) => setBotSubtitle(e.target.value)}
                className="w-full rounded-lg border border-[#D4D0C6] px-3 py-2 text-[13px] focus:outline-none focus:border-[#173B34]"
              />
            </div>
          </div>

          <div>
            <label className="block text-[12px] font-semibold text-[#41464B] mb-1">Welcome greeting</label>
            <textarea
              rows={3}
              required
              value={botGreeting}
              onChange={(e) => setBotGreeting(e.target.value)}
              className="w-full rounded-lg border border-[#D4D0C6] px-3 py-2 text-[13px] focus:outline-none focus:border-[#173B34]"
            />
          </div>

          <div>
            <label className="block text-[12px] font-semibold text-[#41464B] mb-1">Input placeholder</label>
            <input
              type="text"
              value={placeholder}
              onChange={(e) => setPlaceholder(e.target.value)}
              className="w-full rounded-lg border border-[#D4D0C6] px-3 py-2 text-[13px] focus:outline-none focus:border-[#173B34]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
            <div>
              <label className="block text-[12px] font-semibold text-[#41464B] mb-1.5">Brand accent color</label>
              <div className="flex flex-wrap items-center gap-2">
                {PRESET_COLORS.map((c) => (
                  <button
                    key={c.hex}
                    type="button"
                    title={c.name}
                    onClick={() => setAccentColor(c.hex)}
                    className={cn(
                      'w-7 h-7 rounded-full border-2 transition-transform',
                      accentColor.toLowerCase() === c.hex.toLowerCase()
                        ? 'border-[#15171A] scale-110'
                        : 'border-white shadow-xs'
                    )}
                    style={{ backgroundColor: c.hex }}
                  />
                ))}
                <input
                  type="color"
                  value={accentColor}
                  onChange={(e) => setAccentColor(e.target.value)}
                  aria-label="Custom accent color"
                  className="w-7 h-7 rounded cursor-pointer border border-[#D4D0C6] p-0.5 bg-white"
                />
              </div>
            </div>

            <div>
              <label className="block text-[12px] font-semibold text-[#41464B] mb-1.5">Corner position</label>
              <div className="inline-flex rounded-lg border border-[#D4D0C6] bg-[#F5F3EE] p-0.5">
                {(['bottom-left', 'bottom-right'] as const).map((pos) => (
                  <button
                    key={pos}
                    type="button"
                    onClick={() => setPosition(pos)}
                    className={cn(
                      'px-3 py-1.5 rounded-md text-[12px] font-medium transition-colors',
                      position === pos ? 'bg-white text-[#15171A] shadow-xs' : 'text-[#5C6166]'
                    )}
                  >
                    {pos === 'bottom-left' ? 'Bottom left' : 'Bottom right'}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="pt-2 border-t border-[#ECE9E1] space-y-2.5">
            <label className="flex items-start gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={collectOrder}
                onChange={(e) => setCollectOrder(e.target.checked)}
                className="mt-1 rounded border-[#CFCBC1] accent-[#173B34]"
              />
              <span className="text-[13px]">
                <strong className="font-medium text-[#15171A] block">Prompt for order / reference number</strong>
                <span className="text-[12px] text-[#6B7076]">
                  When a complaint lacks an order ID, the chatbot asks for it in a polite follow-up.
                </span>
              </span>
            </label>
            <label className="flex items-start gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={autoFollowup}
                onChange={(e) => setAutoFollowup(e.target.checked)}
                className="mt-1 rounded border-[#CFCBC1] accent-[#173B34]"
              />
              <span className="text-[13px]">
                <strong className="font-medium text-[#15171A] block">Adaptive follow-up questions</strong>
                <span className="text-[12px] text-[#6B7076]">
                  Ask whether damaged-item customers prefer a replacement or refund, and request email updates.
                </span>
              </span>
            </label>
          </div>

          <div className="pt-2 flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-[13px] font-semibold bg-[#173B34] text-white hover:bg-[#0F2A24] disabled:opacity-50"
            >
              <Save className="w-3.5 h-3.5" />
              {saving ? 'Saving...' : 'Save widget settings'}
            </button>
          </div>
        </form>

        {/* Live Widget Mockup Preview */}
        <div className="lg:col-span-6 card-paper rounded-2xl p-5 sm:p-6 bg-[#EFECE5] space-y-3">
          <div className="flex items-center justify-between text-[11.5px] text-[#5C6166]">
            <span className="font-semibold uppercase tracking-[0.05em]">Live preview</span>
            <span className="font-mono">{position} · {accentColor}</span>
          </div>

          <div
            className={cn(
              'rounded-xl border border-[#DCD8CF] bg-[#FAF8F4] p-5 min-h-[450px] flex flex-col justify-end',
              position === 'bottom-left' ? 'items-start' : 'items-end'
            )}
          >
            <div className="w-full max-w-[340px] rounded-2xl border border-[#DFDCD3] bg-[#FBFBF9] shadow-[0_14px_38px_rgba(20,22,26,0.14)] overflow-hidden">
              <div
                className="px-4 py-3 text-white"
                style={{ backgroundColor: accentColor }}
              >
                <div className="text-[13.5px] font-semibold">{botName || 'Support Assistant'}</div>
                <div className="text-[11px] opacity-80">{botSubtitle || 'Replies immediately'}</div>
              </div>
              <div className="p-3.5 space-y-2.5 text-[12.5px]">
                <div className="max-w-[88%] rounded-xl rounded-bl-sm bg-white border border-[#E2DFD7] px-3 py-2 text-[#1A1D20] leading-relaxed">
                  {botGreeting}
                </div>
                <div
                  className="max-w-[85%] ml-auto rounded-xl rounded-br-sm px-3 py-2 text-white leading-relaxed"
                  style={{ backgroundColor: accentColor }}
                >
                  My order was supposed to arrive three days ago. I have contacted support twice and nobody has helped me.
                </div>
                <div className="max-w-[88%] rounded-xl rounded-bl-sm bg-white border border-[#E2DFD7] px-3 py-2 text-[#1A1D20] leading-relaxed">
                  I’m really sorry for the delay. I’ve logged ticket <strong className="font-mono">ES-1042</strong> for high-priority human review.
                  {collectOrder && autoFollowup
                    ? ' Could you share your order number and email so a specialist can check the shipment?'
                    : ''}
                </div>
              </div>
              <div className="p-2.5 bg-white border-t border-[#E6E3DB] flex items-center gap-2">
                <div className="flex-1 rounded-lg border border-[#DCD8CF] px-3 py-1.5 text-[12px] text-[#8E9399] truncate">
                  {placeholder}
                </div>
                <div
                  className="p-2 rounded-lg text-white"
                  style={{ backgroundColor: accentColor }}
                >
                  <Send className="w-3 h-3" />
                </div>
              </div>
              <div className="text-center text-[10px] text-[#7D8288] py-1.5 bg-white border-t border-[#F0EDE6]">
                Powered by <strong>ECHOSENSE</strong>
              </div>
            </div>

            <div
              className="mt-3 inline-flex items-center gap-2 px-4 py-2.5 rounded-full text-white text-[12.5px] font-semibold shadow-md"
              style={{ backgroundColor: accentColor }}
            >
              <MessageSquare className="w-3.5 h-3.5" />
              {botName || 'Support Assistant'}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

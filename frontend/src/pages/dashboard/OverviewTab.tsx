import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowRight, Download, ExternalLink, Layers } from 'lucide-react';
import { api } from '../../lib/api';
import { formatRelativeTime } from '../../lib/format';
import type { AnalyticsOverview } from '../../types';
import {
  PriorityBadge,
  ScopeDisclaimer,
  SentimentBadge,
  StatusBadge,
  VerificationBadge,
} from '../../components/Badges';
import { useDashboardContext } from './DashboardLayout';

export function OverviewTab() {
  const { business, eventVersion, bumpVersion } = useDashboardContext();
  const [data, setData] = useState<AnalyticsOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setError('');
    api
      .getAnalyticsOverview()
      .then((res) => {
        if (active) setData(res);
      })
      .catch((e: unknown) => {
        if (active) setError(e instanceof Error ? e.message : 'Failed to load metrics.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [business.id, eventVersion]);

  if (loading && !data) {
    return <div className="py-16 text-center text-sm text-[#6E7379]">Loading dashboard metrics...</div>;
  }

  if (error || !data) {
    return (
      <div className="card-paper rounded-2xl p-8 text-center space-y-3">
        <p className="text-[13.5px] text-[#9E2E1A]">{error || 'Could not load overview metrics.'}</p>
        <button
          type="button"
          onClick={() => {
            setLoading(true);
            bumpVersion();
          }}
          className="px-4 py-2 rounded-lg text-[13px] font-semibold bg-[#173B34] text-white hover:bg-[#0F2A24]"
        >
          Retry
        </button>
      </div>
    );
  }

  const { kpis } = data;
  const maxPrio = Math.max(1, ...data.priority_breakdown.map((p) => p.count));
  const prioColors: Record<string, string> = {
    Critical: '#991B1B',
    High: '#C4432B',
    Medium: '#B47B1A',
    Low: '#7A8085',
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <div className="text-[11.5px] font-semibold uppercase tracking-[0.06em] text-[#173B34]">
            Workspace Overview
          </div>
          <h1 className="text-[26px] sm:text-[30px] font-semibold tracking-[-0.025em] text-[#15171A] mt-0.5">
            {business.name}
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <a
            href={api.exportCsvUrl()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-[12.5px] font-medium border border-[#D4D0C6] bg-white text-[#15171A] hover:border-[#173B34]"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </a>
          <Link
            to="/demo"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-[12.5px] font-semibold bg-[#173B34] text-white hover:bg-[#0F2A24]"
          >
            Send test complaint
            <ExternalLink className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-6 gap-3.5">
        {[
          {
            label: 'Total conversations',
            value: kpis.total_conversations,
            sub: `${kpis.complaints_total} complaints`,
            accent: 'text-[#15171A]',
          },
          {
            label: 'Active queue',
            value: kpis.open_active,
            sub: `${kpis.resolved_total} resolved`,
            accent: 'text-[#15171A]',
          },
          {
            label: 'Urgent unresolved',
            value: kpis.urgent_open,
            sub: `${kpis.urgent_total} High/Critical total`,
            accent: kpis.urgent_open > 0 ? 'text-[#C4432B]' : 'text-[#256448]',
          },
          {
            label: 'Negative sentiment',
            value: `${kpis.negative_rate}%`,
            sub: `${kpis.frustrated_count} frustrated`,
            accent: 'text-[#15171A]',
          },
          {
            label: 'Human verified',
            value: `${kpis.verified_rate}%`,
            sub: `${kpis.ai_agreement_rate}% AI agreement`,
            accent: 'text-[#173B34]',
          },
          {
            label: 'Recurring themes',
            value: kpis.recurring_theme_count,
            sub: kpis.avg_resolution_hours ? `${kpis.avg_resolution_hours}h avg res.` : 'No closed yet',
            accent: 'text-[#15171A]',
          },
        ].map((card) => (
          <div key={card.label} className="card-paper rounded-xl p-4">
            <div className="text-[11px] font-medium text-[#6B7076] leading-snug">{card.label}</div>
            <div className={`text-[26px] font-semibold tracking-[-0.02em] tabular mt-1.5 ${card.accent}`}>
              {card.value}
            </div>
            <div className="text-[11px] text-[#7D8288] mt-1 tabular">{card.sub}</div>
          </div>
        ))}
      </div>

      {kpis.total_conversations === 0 ? (
        <div className="card-paper rounded-2xl p-10 text-center space-y-3">
          <h2 className="text-[18px] font-semibold text-[#15171A]">
            Your workspace is ready for its first customer conversation
          </h2>
          <p className="text-[14px] text-[#5C6166] max-w-lg mx-auto">
            Copy your unique embed script in Embed Studio, or open the Split-Screen Demo to simulate a customer complaint arriving live into this brand-new tenant database.
          </p>
          <div className="pt-2 flex flex-wrap justify-center gap-3">
            <Link
              to="/dashboard/embed"
              className="px-4 py-2 rounded-lg text-[13px] font-semibold bg-[#173B34] text-white"
            >
              Get embed snippet
            </Link>
            <Link
              to="/demo"
              className="px-4 py-2 rounded-lg text-[13px] font-semibold border border-[#D4D0C6] bg-white"
            >
              Open split-screen demo
            </Link>
          </div>
        </div>
      ) : (
        <>
          {/* Charts row */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-8 card-paper rounded-2xl p-5">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                <div>
                  <h2 className="text-[15.5px] font-semibold text-[#15171A]">
                    14-day conversation &amp; negative sentiment volume
                  </h2>
                  <p className="text-[12px] text-[#6B7076]">
                    Daily incoming widget conversations vs. flagged negative interactions
                  </p>
                </div>
                <div className="flex items-center gap-4 text-[11.5px] text-[#565B61]">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-sm bg-[#173B34]" />
                    Total
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-sm bg-[#C4432B]" />
                    Negative
                  </span>
                </div>
              </div>
              <div className="h-[230px] w-full min-w-0">
                <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                  <AreaChart data={data.daily_trend} margin={{ top: 8, right: 8, left: -24, bottom: 0 }}>
                    <defs>
                      <linearGradient id="fillTotal" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#173B34" stopOpacity={0.18} />
                        <stop offset="95%" stopColor="#173B34" stopOpacity={0.01} />
                      </linearGradient>
                      <linearGradient id="fillNeg" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#C4432B" stopOpacity={0.2} />
                        <stop offset="95%" stopColor="#C4432B" stopOpacity={0.01} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#EAE7DF" vertical={false} />
                    <XAxis
                      dataKey="label"
                      tick={{ fontSize: 11, fill: '#757A80' }}
                      axisLine={{ stroke: '#E2DFD7' }}
                      tickLine={false}
                      interval={2}
                    />
                    <YAxis
                      allowDecimals={false}
                      tick={{ fontSize: 11, fill: '#757A80' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#FFFFFF',
                        border: '1px solid #DCD8CF',
                        borderRadius: '10px',
                        fontSize: '12px',
                      }}
                    />
                    <Area
                      type="monotone"
                      dataKey="total"
                      name="Total"
                      stroke="#173B34"
                      strokeWidth={2}
                      fill="url(#fillTotal)"
                    />
                    <Area
                      type="monotone"
                      dataKey="negative"
                      name="Negative"
                      stroke="#C4432B"
                      strokeWidth={1.8}
                      fill="url(#fillNeg)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Priority & Sentiment mix */}
            <div className="lg:col-span-4 card-paper rounded-2xl p-5 flex flex-col justify-between gap-5">
              <div>
                <h2 className="text-[15.5px] font-semibold text-[#15171A]">Priority breakdown</h2>
                <p className="text-[12px] text-[#6B7076] mb-4">Effective staff &amp; AI priority levels</p>
                <div className="space-y-3">
                  {data.priority_breakdown.map((p) => (
                    <div key={p.priority} className="space-y-1">
                      <div className="flex justify-between text-[12.5px]">
                        <span className="font-medium text-[#2A2F34]">{p.priority}</span>
                        <span className="font-mono tabular text-[#5C6166]">{p.count}</span>
                      </div>
                      <div className="h-2 rounded-full bg-[#EFECE5] overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all"
                          style={{
                            width: `${p.count === 0 ? 0 : Math.max(8, (p.count / maxPrio) * 100)}%`,
                            backgroundColor: prioColors[p.priority],
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="pt-4 border-t border-[#EAE7DF]">
                <div className="text-[11.5px] font-semibold uppercase tracking-[0.05em] text-[#6B7076] mb-2">
                  Sentiment share
                </div>
                <div className="flex h-2.5 rounded-full overflow-hidden bg-[#EFECE5]">
                  {data.sentiment_breakdown.map((s) => {
                    const pct = kpis.total_conversations
                      ? (s.count / kpis.total_conversations) * 100
                      : 0;
                    const bg =
                      s.sentiment === 'Negative'
                        ? '#C4432B'
                        : s.sentiment === 'Positive'
                        ? '#256448'
                        : '#94A3B8';
                    return <div key={s.sentiment} style={{ width: `${pct}%`, backgroundColor: bg }} />;
                  })}
                </div>
                <div className="flex justify-between text-[11.5px] text-[#5C6166] mt-2 tabular">
                  {data.sentiment_breakdown.map((s) => (
                    <span key={s.sentiment}>
                      {s.sentiment}: <strong className="text-[#15171A]">{s.count}</strong>
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Bottom two columns: Priority Attention Queue + Recurring Clusters */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-7 card-paper rounded-2xl overflow-hidden">
              <div className="px-5 py-4 border-b border-[#E6E3DB] flex items-center justify-between">
                <div>
                  <h2 className="text-[15.5px] font-semibold text-[#15171A]">
                    Priority attention queue
                  </h2>
                  <p className="text-[12px] text-[#6B7076]">
                    Highest-urgency unresolved complaints waiting for staff action
                  </p>
                </div>
                <Link
                  to="/dashboard/complaints"
                  className="inline-flex items-center gap-1 text-[12.5px] font-semibold text-[#173B34] hover:underline"
                >
                  All tickets
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
              {data.attention_queue.length === 0 ? (
                <div className="p-8 text-center text-[13px] text-[#6E7379]">
                  All complaints are resolved. Great work!
                </div>
              ) : (
                <div className="divide-y divide-[#ECE9E1]">
                  {data.attention_queue.map((c) => (
                    <Link
                      key={c.id}
                      to={`/dashboard/complaints?ticket=${c.id}`}
                      className="block px-5 py-3.5 hover:bg-[#FAF9F5] transition-colors space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="font-mono text-[11.5px] font-semibold text-[#173B34]">
                            {c.ticket_code}
                          </span>
                          <span className="text-[13.5px] font-semibold text-[#15171A] truncate">
                            {c.customer_name}
                          </span>
                        </div>
                        <span className="font-mono text-[11px] text-[#7A7F85] shrink-0">
                          {formatRelativeTime(c.created_at)}
                        </span>
                      </div>
                      <p className="text-[12.5px] text-[#454A50] line-clamp-1">{c.ai_summary}</p>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <PriorityBadge priority={c.priority} size="xs" />
                        <SentimentBadge
                          sentiment={c.sentiment}
                          frustrated={c.ai_frustration_detected && c.sentiment === 'Negative'}
                          size="xs"
                        />
                        <StatusBadge status={c.status} size="xs" />
                        <VerificationBadge verified={c.human_verified} overridden={c.has_human_override} size="xs" />
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </div>

            <div className="lg:col-span-5 card-paper rounded-2xl overflow-hidden flex flex-col">
              <div className="px-5 py-4 border-b border-[#E6E3DB] flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Layers className="w-4 h-4 text-[#173B34]" />
                  <h2 className="text-[15.5px] font-semibold text-[#15171A]">
                    Detected recurring issues
                  </h2>
                </div>
                <Link
                  to="/dashboard/analytics"
                  className="text-[12.5px] font-semibold text-[#173B34] hover:underline"
                >
                  Details →
                </Link>
              </div>
              <div className="divide-y divide-[#ECE9E1] flex-1">
                {data.recurring_clusters.slice(0, 4).map((cl) => (
                  <div key={cl.category} className="px-5 py-3.5 space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="text-[13.5px] font-semibold text-[#15171A] leading-snug">
                        {cl.title}
                      </div>
                      <span className="font-mono text-[11px] font-semibold px-2 py-0.5 rounded bg-[#EFECE5] text-[#15171A] tabular shrink-0">
                        {cl.count}×
                      </span>
                    </div>
                    <p className="text-[12px] text-[#5C6166] leading-relaxed">{cl.recommendation}</p>
                    <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#6D7278] pt-0.5">
                      <span className="tabular">{cl.open_count} open</span>
                      <span>·</span>
                      <span className="tabular text-[#A93520]">{cl.urgent_count} urgent</span>
                      <span>·</span>
                      <span className="tabular">{cl.negative_rate}% negative</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </>
      )}

      <ScopeDisclaimer />
    </div>
  );
}

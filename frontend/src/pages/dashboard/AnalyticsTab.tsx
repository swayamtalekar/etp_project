import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Download, History, Layers } from 'lucide-react';
import { api } from '../../lib/api';
import { formatDateTime } from '../../lib/format';
import type { AnalyticsOverview } from '../../types';
import { PriorityBadge, ScopeDisclaimer } from '../../components/Badges';
import { useDashboardContext } from './DashboardLayout';

export function AnalyticsTab() {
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
        if (active) setError(e instanceof Error ? e.message : 'Failed to load analytics.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [business.id, eventVersion]);

  if (loading && !data) {
    return <div className="py-16 text-center text-sm text-[#6E7379]">Loading analytics...</div>;
  }

  if (error || !data) {
    return (
      <div className="card-paper rounded-2xl p-8 text-center space-y-3">
        <p className="text-[13.5px] text-[#9E2E1A]">{error || 'Could not load analytics.'}</p>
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

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <div className="text-[11.5px] font-semibold uppercase tracking-[0.06em] text-[#173B34]">
            Customer Intelligence &amp; Trends
          </div>
          <h1 className="text-[24px] sm:text-[28px] font-semibold tracking-[-0.025em] text-[#15171A] mt-0.5">
            Recurring Issues &amp; Analytics
          </h1>
        </div>
        <a
          href={api.exportCsvUrl()}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-[12.5px] font-medium border border-[#D4D0C6] bg-white hover:border-[#173B34] self-start sm:self-auto"
        >
          <Download className="w-3.5 h-3.5" />
          Download CSV report
        </a>
      </div>

      {/* Recurring Issue Clusters */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-[16px] font-semibold text-[#15171A] inline-flex items-center gap-2">
            <Layers className="w-4 h-4 text-[#173B34]" />
            Automatic recurring complaint themes
          </h2>
          <span className="text-[12px] text-[#6B7076] tabular">
            {data.kpis.recurring_theme_count} repeating cluster(s) (≥ 2 tickets)
          </span>
        </div>

        {data.recurring_clusters.length === 0 ? (
          <div className="card-paper rounded-xl p-8 text-center text-sm text-[#6E7379]">
            No complaint clusters detected yet for this workspace.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {data.recurring_clusters.map((cl) => (
              <div
                key={cl.category}
                className="card-paper rounded-2xl p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-[11px] font-mono uppercase tracking-[0.04em] text-[#6A6F75]">
                          {cl.category}
                        </span>
                        {cl.is_recurring && (
                          <span className="px-1.5 py-0.5 rounded bg-[#FDF1EE] border border-[#F2CBC2] text-[#A93520] text-[10px] font-semibold">
                            Recurring
                          </span>
                        )}
                      </div>
                      <h3 className="text-[15.5px] font-semibold text-[#15171A] mt-0.5">
                        {cl.title}
                      </h3>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-[22px] font-semibold font-mono tabular text-[#15171A] leading-none">
                        {cl.count}
                      </div>
                      <div className="text-[10.5px] text-[#7A7F85] mt-0.5">tickets</div>
                    </div>
                  </div>

                  <p className="text-[12.5px] text-[#4C5157] leading-relaxed bg-[#FAF9F5] border border-[#E8E5DD] rounded-lg px-3 py-2">
                    <strong className="text-[#173B34]">Action insight:</strong> {cl.recommendation}
                  </p>

                  {cl.top_keywords.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-0.5">
                      {cl.top_keywords.map((kw) => (
                        <span
                          key={kw}
                          className="px-2 py-0.5 rounded bg-[#EFECE5] text-[#3F4449] text-[11px]"
                        >
                          #{kw}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div className="pt-3 border-t border-[#ECE9E1] flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap gap-1.5">
                    {cl.tickets.map((t) => (
                      <Link
                        key={t.id}
                        to={`/dashboard/complaints?ticket=${t.id}`}
                        className="font-mono text-[11px] px-2 py-0.5 rounded border border-[#DCD8CF] bg-white text-[#173B34] hover:border-[#173B34]"
                      >
                        {t.ticket_code}
                      </Link>
                    ))}
                  </div>
                  <div className="text-[11px] text-[#6B7076] tabular">
                    {cl.open_count} open · <span className="text-[#A93520]">{cl.urgent_count} urgent</span> · {cl.negative_rate}% neg
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Sentiment by day + Rule hits */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 card-paper rounded-2xl p-5">
          <h2 className="text-[15.5px] font-semibold text-[#15171A]">
            Daily sentiment distribution (14 days)
          </h2>
          <p className="text-[12px] text-[#6B7076] mb-4">
            Stacked count of negative, neutral, and positive conversations
          </p>
          <div className="h-[240px] w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <BarChart data={data.daily_trend} margin={{ top: 6, right: 8, left: -24, bottom: 0 }}>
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
                <Bar dataKey="negative" name="Negative" stackId="a" fill="#C4432B" radius={[0, 0, 0, 0]} />
                <Bar dataKey="neutral" name="Neutral" stackId="a" fill="#9AA3AD" />
                <Bar dataKey="positive" name="Positive" stackId="a" fill="#256448" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-5 card-paper rounded-2xl p-5">
          <div className="flex items-baseline justify-between mb-1">
            <h2 className="text-[15.5px] font-semibold text-[#15171A]">
              Urgency rule trigger frequency
            </h2>
            <Link to="/dashboard/rules" className="text-[12px] font-medium text-[#173B34] hover:underline">
              Configure
            </Link>
          </div>
          <p className="text-[12px] text-[#6B7076] mb-4">
            Which business rules escalated incoming complaints most often
          </p>
          {data.rule_trigger_stats.length === 0 ? (
            <div className="py-12 text-center text-[12.5px] text-[#757A80]">
              No urgency rules triggered yet.
            </div>
          ) : (
            <div className="space-y-3">
              {(() => {
                const maxH = Math.max(1, ...data.rule_trigger_stats.map((r) => r.hits));
                return data.rule_trigger_stats.map((r) => (
                  <div key={r.rule} className="space-y-1">
                    <div className="flex justify-between text-[12.5px] gap-2">
                      <span className="text-[#2B3035] font-medium truncate">{r.rule}</span>
                      <span className="font-mono tabular text-[#5C6166] shrink-0">{r.hits}</span>
                    </div>
                    <div className="h-2 rounded-full bg-[#EFECE5] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#173B34]"
                        style={{ width: `${Math.max(10, (r.hits / maxH) * 100)}%` }}
                      />
                    </div>
                  </div>
                ));
              })()}
            </div>
          )}
        </div>
      </div>

      {/* Category Table + Human Override Log */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-6 card-paper rounded-2xl overflow-hidden">
          <div className="px-5 py-4 border-b border-[#E6E3DB]">
            <h2 className="text-[15.5px] font-semibold text-[#15171A]">Category breakdown</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-[13px]">
              <thead>
                <tr className="bg-[#FAF9F5] border-b border-[#E6E3DB] text-[11px] uppercase tracking-[0.04em] text-[#666B70]">
                  <th className="py-2.5 px-4 font-semibold">Category</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Count</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Share</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Negative</th>
                  <th className="py-2.5 px-4 font-semibold text-right">Urgent</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ECE9E1] tabular">
                {data.category_breakdown.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-8 px-4 text-center text-[#757A80]">
                      No conversations recorded yet.
                    </td>
                  </tr>
                ) : (
                  data.category_breakdown.map((row) => (
                    <tr key={row.category}>
                      <td className="py-2.5 px-4 font-medium text-[#15171A]">{row.category}</td>
                      <td className="py-2.5 px-3 font-mono text-right">{row.count}</td>
                      <td className="py-2.5 px-3 font-mono text-right text-[#666B70]">{row.share}%</td>
                      <td className="py-2.5 px-3 font-mono text-right text-[#A93520]">{row.negative}</td>
                      <td className="py-2.5 px-4 font-mono text-right text-[#15171A]">{row.urgent}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="lg:col-span-6 card-paper rounded-2xl overflow-hidden">
          <div className="px-5 py-4 border-b border-[#E6E3DB] flex items-center justify-between gap-2">
            <div>
              <h2 className="text-[15.5px] font-semibold text-[#15171A] inline-flex items-center gap-1.5">
                <History className="w-4 h-4 text-[#173B34]" />
                Human-in-the-loop override log
              </h2>
              <p className="text-[11.5px] text-[#6B7076]">
                AI agreement rate on verified tickets:{' '}
                <strong className="font-mono text-[#173B34]">{data.kpis.ai_agreement_rate}%</strong>
              </p>
            </div>
          </div>
          {data.recent_overrides.length === 0 ? (
            <div className="p-8 text-center text-[13px] text-[#6E7379]">
              No staff overrides recorded yet. Edit any ticket’s AI category, sentiment, or priority in the Complaints Inbox to see it audited here.
            </div>
          ) : (
            <div className="divide-y divide-[#ECE9E1] max-h-[300px] overflow-y-auto panel-scroll">
              {data.recent_overrides.map((ov) => (
                <div key={ov.id} className="px-5 py-3 text-[12.5px] space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Link
                        to={`/dashboard/complaints?ticket=${ov.conversation_id}`}
                        className="font-mono text-[11px] font-semibold text-[#173B34] hover:underline"
                      >
                        {ov.ticket_code}
                      </Link>
                      <span className="font-medium text-[#15171A]">{ov.actor}</span>
                    </div>
                    <span className="font-mono text-[10.5px] text-[#7A7F85]">
                      {formatDateTime(ov.created_at)}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 text-[12px]">
                    <span className="capitalize text-[#6A6F75]">{ov.field_name}:</span>
                    <span className="line-through text-[#878C92]">{ov.old_value}</span>
                    <span>→</span>
                    {ov.field_name === 'priority' ? (
                      <PriorityBadge priority={ov.new_value} size="xs" />
                    ) : (
                      <strong className="text-[#15171A] font-medium">{ov.new_value}</strong>
                    )}
                  </div>
                  {ov.reason && <p className="text-[11.5px] text-[#5C6166] italic">“{ov.reason}”</p>}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <ScopeDisclaimer />
    </div>
  );
}

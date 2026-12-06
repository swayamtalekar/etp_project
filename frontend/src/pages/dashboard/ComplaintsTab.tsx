import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Download, RefreshCw, Search } from 'lucide-react';
import { api } from '../../lib/api';
import { cn, formatRelativeTime } from '../../lib/format';
import type { Conversation } from '../../types';
import { ALL_STATUSES } from '../../types';
import {
  PriorityBadge,
  SentimentBadge,
  StatusBadge,
  VerificationBadge,
} from '../../components/Badges';
import { ComplaintDetail } from '../../components/ComplaintDetail';
import { useDashboardContext } from './DashboardLayout';

export function ComplaintsTab() {
  const { business, staff, eventVersion, bumpVersion } = useDashboardContext();
  const [searchParams, setSearchParams] = useSearchParams();

  const [items, setItems] = useState<Conversation[]>([]);
  const [totalAll, setTotalAll] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [priorityFilter, setPriorityFilter] = useState('All');
  const [sentimentFilter, setSentimentFilter] = useState('All');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [verifiedFilter, setVerifiedFilter] = useState('all');
  const [sort, setSort] = useState('priority');

  const ticketParam = searchParams.get('ticket');
  const [selectedId, setSelectedId] = useState<number | null>(
    ticketParam ? Number(ticketParam) : null
  );

  const fetchList = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.listConversations({
        status: statusFilter,
        priority: priorityFilter,
        sentiment: sentimentFilter,
        category: categoryFilter,
        verified: verifiedFilter === 'all' ? '' : verifiedFilter,
        search,
        sort,
      });
      setItems(res.items);
      setTotalAll(res.total_all);
      setSelectedId((prev) => {
        if (prev && res.items.some((c) => c.id === prev)) return prev;
        return res.items[0]?.id ?? null;
      });
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Could not load tickets.');
    } finally {
      setLoading(false);
    }
  }, [statusFilter, priorityFilter, sentimentFilter, categoryFilter, verifiedFilter, search, sort]);

  useEffect(() => {
    fetchList();
  }, [business.id, eventVersion, fetchList]);

  useEffect(() => {
    if (ticketParam) {
      const num = Number(ticketParam);
      if (!Number.isNaN(num)) setSelectedId(num);
    }
  }, [ticketParam]);

  const handleSelect = (id: number) => {
    setSelectedId(id);
    setSearchParams({ ticket: String(id) }, { replace: true });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <div className="text-[11.5px] font-semibold uppercase tracking-[0.06em] text-[#173B34]">
            Step 6 &amp; Step 7 · Human Review Workspace
          </div>
          <h1 className="text-[24px] sm:text-[28px] font-semibold tracking-[-0.025em] text-[#15171A] mt-0.5">
            Complaints Inbox
            <span className="ml-2.5 text-[14px] font-mono font-normal text-[#757A80] tabular">
              {items.length} of {totalAll}
            </span>
          </h1>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={fetchList}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-[12.5px] font-medium border border-[#D4D0C6] bg-white hover:border-[#173B34]"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Refresh
          </button>
          <a
            href={api.exportCsvUrl()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-[12.5px] font-medium border border-[#D4D0C6] bg-white hover:border-[#173B34]"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </a>
        </div>
      </div>

      {/* Filters bar */}
      <div className="card-paper rounded-xl p-3 flex flex-wrap items-center gap-2.5">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-3.5 h-3.5 text-[#7D8288] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search ticket, customer, order ID, summary..."
            className="w-full rounded-lg border border-[#DCD8CF] bg-[#FAF9F6] pl-8.5 pr-3 py-1.5 text-[12.5px] focus:outline-none focus:bg-white focus:border-[#173B34]"
          />
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          aria-label="Filter by status"
          className="rounded-lg border border-[#DCD8CF] bg-white px-2.5 py-1.5 text-[12.5px]"
        >
          <option value="All">Status: All</option>
          <option value="Active">Active only</option>
          {ALL_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>

        <select
          value={priorityFilter}
          onChange={(e) => setPriorityFilter(e.target.value)}
          aria-label="Filter by priority"
          className="rounded-lg border border-[#DCD8CF] bg-white px-2.5 py-1.5 text-[12.5px]"
        >
          <option value="All">Priority: All</option>
          <option value="Critical">Critical</option>
          <option value="High">High</option>
          <option value="Medium">Medium</option>
          <option value="Low">Low</option>
        </select>

        <select
          value={sentimentFilter}
          onChange={(e) => setSentimentFilter(e.target.value)}
          aria-label="Filter by sentiment"
          className="rounded-lg border border-[#DCD8CF] bg-white px-2.5 py-1.5 text-[12.5px]"
        >
          <option value="All">Sentiment: All</option>
          <option value="Negative">Negative</option>
          <option value="Neutral">Neutral</option>
          <option value="Positive">Positive</option>
        </select>

        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          aria-label="Filter by category"
          className="rounded-lg border border-[#DCD8CF] bg-white px-2.5 py-1.5 text-[12.5px] max-w-[180px]"
        >
          <option value="All">Category: All</option>
          <option value="Delivery delay">Delivery delay</option>
          <option value="Defective">Defective / damaged</option>
          <option value="Billing">Billing / refund</option>
          <option value="Customer support">Customer support</option>
          <option value="Service interruption">Service / bug</option>
          <option value="Account">Account &amp; access</option>
          <option value="Return">Return / exchange</option>
          <option value="General inquiry">General / praise</option>
        </select>

        <select
          value={verifiedFilter}
          onChange={(e) => setVerifiedFilter(e.target.value)}
          aria-label="Filter by review state"
          className="rounded-lg border border-[#DCD8CF] bg-white px-2.5 py-1.5 text-[12.5px]"
        >
          <option value="all">Review: All</option>
          <option value="unverified">Needs review (AI only)</option>
          <option value="verified">Human verified</option>
        </select>

        <select
          value={sort}
          onChange={(e) => setSort(e.target.value)}
          aria-label="Sort tickets"
          className="rounded-lg border border-[#DCD8CF] bg-white px-2.5 py-1.5 text-[12.5px]"
        >
          <option value="priority">Sort: Highest urgency</option>
          <option value="newest">Sort: Newest first</option>
          <option value="sentiment">Sort: Most negative</option>
        </select>
      </div>

      {/* Master-Detail Split */}
      <div className="card-paper rounded-2xl overflow-hidden grid grid-cols-1 xl:grid-cols-12 min-h-[640px] xl:h-[calc(100vh-245px)]">
        {/* Ticket list */}
        <div className="xl:col-span-5 border-b xl:border-b-0 xl:border-r border-[#E2DFD7] overflow-y-auto panel-scroll divide-y divide-[#ECE9E1] max-h-[380px] xl:max-h-none">
          {error ? (
            <div className="p-8 text-center space-y-2.5">
              <p className="text-[13px] text-[#9E2E1A]">{error}</p>
              <button
                type="button"
                onClick={fetchList}
                className="px-3 py-1.5 rounded-lg text-[12px] font-medium border border-[#D4D0C6] bg-white hover:border-[#173B34]"
              >
                Retry
              </button>
            </div>
          ) : loading && items.length === 0 ? (
            <div className="p-10 text-center text-sm text-[#6E7379]">Loading tickets...</div>
          ) : items.length === 0 ? (
            <div className="p-10 text-center text-[13px] text-[#6E7379]">
              No conversations match your current filters.
            </div>
          ) : (
            items.map((c) => {
              const active = selectedId === c.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => handleSelect(c.id)}
                  className={cn(
                    'w-full text-left px-4 py-3.5 transition-colors space-y-1.5 border-l-3',
                    active
                      ? 'bg-[#EBF2EF]/75 border-l-[#173B34]'
                      : 'border-l-transparent hover:bg-[#FAF9F5]'
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="font-mono text-[11px] font-semibold text-[#173B34]">
                        {c.ticket_code}
                      </span>
                      <span className="text-[13.5px] font-semibold text-[#15171A] truncate">
                        {c.customer_name}
                      </span>
                      {c.order_ref && (
                        <span className="font-mono text-[10.5px] text-[#7A7F85] shrink-0">
                          #{c.order_ref}
                        </span>
                      )}
                    </div>
                    <span className="font-mono text-[10.5px] text-[#7A7F85] tabular shrink-0">
                      {formatRelativeTime(c.created_at)}
                    </span>
                  </div>
                  <p className="text-[12.5px] text-[#3F4449] line-clamp-2 leading-snug">
                    {c.ai_summary}
                  </p>
                  <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                    <PriorityBadge priority={c.priority} size="xs" />
                    <SentimentBadge
                      sentiment={c.sentiment}
                      frustrated={c.ai_frustration_detected && c.sentiment === 'Negative'}
                      size="xs"
                    />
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

        {/* Selected detail pane */}
        <div className="xl:col-span-7 min-h-[520px] xl:min-h-0 overflow-hidden">
          {selectedId ? (
            <ComplaintDetail
              conversationId={selectedId}
              staff={staff}
              actorName={business.owner_name}
              onUpdated={(updated) => {
                setItems((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
                bumpVersion();
              }}
              onDeleted={(id) => {
                setItems((prev) => {
                  const next = prev.filter((c) => c.id !== id);
                  setSelectedId(next[0]?.id ?? null);
                  return next;
                });
                bumpVersion();
              }}
            />
          ) : (
            <div className="h-full flex items-center justify-center p-10 text-sm text-[#70757B]">
              Select a conversation from the left queue to inspect details, reply live, or override AI tags.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

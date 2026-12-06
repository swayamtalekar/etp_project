import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  CornerDownRight,
  FileEdit,
  History,
  Send,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import { api } from '../lib/api';
import { cn, formatClock, formatDateTime } from '../lib/format';
import type {
  AnalysisResult,
  AuditLog,
  ChatMessage,
  Conversation,
  Priority,
  Sentiment,
  StaffMember,
  TicketStatus,
} from '../types';
import { ALL_CATEGORIES, ALL_STATUSES } from '../types';
import {
  PriorityBadge,
  ScopeDisclaimer,
  SentimentBadge,
  StatusBadge,
  VerificationBadge,
} from './Badges';
import { PipelineTrace } from './PipelineTrace';

interface ComplaintDetailProps {
  conversationId: number;
  staff: StaffMember[];
  actorName: string;
  onUpdated?: (conv: Conversation, messages?: ChatMessage[]) => void;
  onDeleted?: (id: number) => void;
  onClose?: () => void;
  compact?: boolean;
}

export function ComplaintDetail({
  conversationId,
  staff,
  actorName,
  onUpdated,
  onDeleted,
  onClose,
  compact = false,
}: ComplaintDetailProps) {
  const [loading, setLoading] = useState(true);
  const [conv, setConv] = useState<Conversation | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [audits, setAudits] = useState<AuditLog[]>([]);
  const [error, setError] = useState('');

  // Editable human-in-the-loop review form
  const [category, setCategory] = useState('');
  const [sentiment, setSentiment] = useState<Sentiment>('Neutral');
  const [priority, setPriority] = useState<Priority>('Medium');
  const [status, setStatus] = useState<TicketStatus>('Open');
  const [assignee, setAssignee] = useState('');
  const [internalNotes, setInternalNotes] = useState('');
  const [resolutionNotes, setResolutionNotes] = useState('');
  const [overrideReason, setOverrideReason] = useState('');
  const [savingReview, setSavingReview] = useState(false);
  const [savedNotice, setSavedNotice] = useState('');

  // Staff reply composer
  const [replyText, setReplyText] = useState('');
  const [replyStatus, setReplyStatus] = useState<string>('');
  const [sendingReply, setSendingReply] = useState(false);

  // Collapsible sections
  const [showPipeline, setShowPipeline] = useState(false);
  const [activeSubTab, setActiveSubTab] = useState<'overview' | 'review' | 'audit'>('overview');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const syncForm = (c: Conversation) => {
    setCategory(c.category);
    setSentiment(c.sentiment);
    setPriority(c.priority);
    setStatus(c.status);
    setAssignee(c.assignee || '');
    setInternalNotes(c.internal_notes || '');
    setResolutionNotes(c.resolution_notes || '');
    setOverrideReason('');
  };

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    setSavedNotice('');
    api
      .getConversation(conversationId)
      .then((res) => {
        if (!active) return;
        setConv(res.conversation);
        setMessages(res.messages);
        setAudits(res.audit_logs);
        syncForm(res.conversation);
      })
      .catch((e) => {
        if (active) setError(e.message || 'Could not load conversation.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [conversationId]);

  const isOverridingAi =
    conv != null &&
    (category !== conv.ai_category || sentiment !== conv.ai_sentiment || priority !== conv.ai_priority);

  const handleSaveReview = async (markVerified = true) => {
    if (!conv) return;
    setSavingReview(true);
    setSavedNotice('');
    try {
      const res = await api.reviewConversation(conv.id, {
        category,
        sentiment,
        priority,
        status,
        assignee,
        internal_notes: internalNotes,
        resolution_notes: resolutionNotes,
        human_verified: markVerified,
        override_reason: overrideReason,
        actor_name: actorName,
      });
      setConv(res.conversation);
      setMessages(res.messages);
      setAudits(res.audit_logs);
      syncForm(res.conversation);
      setSavedNotice(markVerified ? 'Verified and saved to audit log.' : 'Changes saved.');
      onUpdated?.(res.conversation, res.messages);
      setTimeout(() => setSavedNotice(''), 3200);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Save failed.');
    } finally {
      setSavingReview(false);
    }
  };

  const handleQuickResolve = async () => {
    if (!conv) return;
    setSavingReview(true);
    try {
      const res = await api.reviewConversation(conv.id, {
        status: 'Resolved',
        human_verified: true,
        resolution_notes:
          resolutionNotes.trim() || 'Reviewed and resolved by support staff.',
        actor_name: actorName,
      });
      setConv(res.conversation);
      setMessages(res.messages);
      setAudits(res.audit_logs);
      syncForm(res.conversation);
      setSavedNotice('Marked as Resolved.');
      onUpdated?.(res.conversation, res.messages);
      setTimeout(() => setSavedNotice(''), 3000);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Could not resolve ticket.');
    } finally {
      setSavingReview(false);
    }
  };

  const handleSendReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!conv || !replyText.trim() || sendingReply) return;
    setSendingReply(true);
    try {
      const res = await api.replyConversation(conv.id, {
        content: replyText.trim(),
        sender_name: actorName,
        update_status: replyStatus || undefined,
      });
      setConv(res.conversation);
      setMessages(res.messages);
      setAudits(res.audit_logs);
      syncForm(res.conversation);
      setReplyText('');
      setReplyStatus('');
      onUpdated?.(res.conversation, res.messages);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Could not send reply.');
    } finally {
      setSendingReply(false);
    }
  };

  const handleDelete = async () => {
    if (!conv || deleting) return;
    if (!confirmDelete) {
      setConfirmDelete(true);
      setTimeout(() => setConfirmDelete(false), 4000);
      return;
    }
    setDeleting(true);
    try {
      await api.deleteConversation(conv.id);
      onDeleted?.(conv.id);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Could not delete ticket.');
      setConfirmDelete(false);
    } finally {
      setDeleting(false);
    }
  };

  if (loading) {
    return (
      <div className="p-8 text-center text-sm text-[#6E7379]">Loading conversation details...</div>
    );
  }

  if (error || !conv) {
    return (
      <div className="p-6 text-sm text-[#9E2E1A] bg-[#FDF1EE] rounded-lg m-4 border border-[#F2CBC2]">
        {error || 'Conversation not found.'}
      </div>
    );
  }

  const pipelineObj: AnalysisResult = {
    is_complaint: conv.is_complaint,
    intent: conv.intent,
    category: conv.ai_category,
    primary_category: conv.ai_category.split('/')[0].trim(),
    secondary_category: conv.ai_secondary_category,
    category_confidence: conv.ai_category_confidence,
    category_scores: conv.ai_category_scores,
    sentiment: conv.ai_sentiment,
    sentiment_score: conv.ai_sentiment_score,
    frustration_detected: conv.ai_frustration_detected,
    frustration_cues: [],
    sentiment_label: conv.ai_sentiment_label,
    priority: conv.ai_priority,
    priority_label: conv.ai_priority_label,
    matched_rules: conv.ai_matched_rules,
    summary: conv.ai_summary,
    next_step: conv.ai_next_step,
    draft_reply: conv.ai_draft_reply,
    keywords: conv.ai_keywords,
    entities: conv.ai_entities,
    token_highlights: conv.ai_tokens,
    word_count: messages
      .filter((m) => m.sender === 'customer')
      .map((m) => m.content)
      .join(' ')
      .split(/\s+/)
      .filter(Boolean).length,
    analysis_engine: conv.analysis_engine,
    analysis_ms: conv.analysis_ms,
    disclaimer: '',
  };

  const categoryChoices = ALL_CATEGORIES.includes(category)
    ? ALL_CATEGORIES
    : [category, ...ALL_CATEGORIES];

  return (
    <div className="flex flex-col h-full bg-white">
      {/* Top ticket header */}
      <div className="px-5 py-4 border-b border-[#E2DFD7] flex items-start justify-between gap-3 bg-[#FAF9F6]">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-[12.5px] font-semibold text-[#173B34] bg-[#EBF2EF] border border-[#C8DED4] px-2 py-0.5 rounded">
              {conv.ticket_code}
            </span>
            <PriorityBadge priority={conv.priority} size="xs" />
            <StatusBadge status={conv.status} size="xs" />
            <VerificationBadge
              verified={conv.human_verified}
              overridden={conv.has_human_override}
              size="xs"
            />
          </div>
          <h3 className="text-[15.5px] font-semibold text-[#15171A] mt-2 leading-snug">
            {conv.customer_name}
            {conv.order_ref && (
              <span className="ml-2 font-mono text-[12px] font-normal text-[#565B61]">
                #{conv.order_ref}
              </span>
            )}
          </h3>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[12px] text-[#666B70] mt-0.5">
            {conv.customer_email && <span>{conv.customer_email}</span>}
            <span className="inline-flex items-center gap-1">
              <Clock className="w-3 h-3" />
              {formatDateTime(conv.created_at)}
            </span>
            <span className="font-mono text-[11px] text-[#7D8288]">via {conv.channel}</span>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {conv.status !== 'Resolved' && conv.status !== 'Closed' && (
            <button
              type="button"
              onClick={handleQuickResolve}
              disabled={savingReview}
              className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-[12px] font-medium bg-[#173B34] text-white hover:bg-[#0F2A24] transition-colors disabled:opacity-50"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              Resolve
            </button>
          )}
          {onDeleted && (
            <button
              type="button"
              onClick={handleDelete}
              disabled={deleting}
              title={confirmDelete ? 'Click again to confirm deletion' : 'Delete ticket'}
              className={cn(
                'rounded-md transition-colors text-[11.5px] font-medium inline-flex items-center gap-1',
                confirmDelete
                  ? 'px-2 py-1 bg-[#C4432B] text-white hover:bg-[#9E2E1A]'
                  : 'p-1.5 text-[#7B8086] hover:text-[#9E2E1A] hover:bg-[#FDF1EE]'
              )}
            >
              <Trash2 className="w-3.5 h-3.5" />
              {confirmDelete && <span>{deleting ? 'Deleting...' : 'Confirm?'}</span>}
            </button>
          )}
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              title="Close panel"
              className="p-1.5 rounded-md text-[#5D6268] hover:text-[#15171A] hover:bg-[#EAE7DF] transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Sub-tabs */}
      <div className="px-5 border-b border-[#E2DFD7] flex items-center gap-1 bg-white">
        {[
          { id: 'overview', label: 'Conversation & AI Brief' },
          { id: 'review', label: 'Human Review & Override' },
          { id: 'audit', label: `Audit Log (${audits.length})` },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveSubTab(tab.id as typeof activeSubTab)}
            className={cn(
              'px-3 py-2.5 text-[12.5px] font-medium border-b-2 transition-colors -mb-px whitespace-nowrap',
              activeSubTab === tab.id
                ? 'border-[#173B34] text-[#15171A]'
                : 'border-transparent text-[#656A70] hover:text-[#15171A]'
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Scrollable body */}
      <div className="flex-1 overflow-y-auto panel-scroll p-5 space-y-5">
        {savedNotice && (
          <div className="rounded-lg border border-[#BDDCCB] bg-[#ECF5F0] px-3.5 py-2 text-[12.5px] text-[#1E563D] font-medium flex items-center gap-2 animate-in-soft">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            {savedNotice}
          </div>
        )}

        {activeSubTab === 'overview' && (
          <>
            {/* Structured AI Brief */}
            <div className="rounded-xl border border-[#DFDCD3] bg-[#FAF9F5] p-4 space-y-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#5C6166]">
                  AI Intelligence Summary
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-[11px] text-[#6B7076]">
                    {Math.round(conv.ai_category_confidence * 100)}% conf · {conv.analysis_ms} ms
                  </span>
                  <button
                    type="button"
                    onClick={() => setActiveSubTab('review')}
                    className="inline-flex items-center gap-1 text-[11.5px] font-medium text-[#173B34] hover:underline"
                  >
                    <FileEdit className="w-3 h-3" />
                    Override
                  </button>
                </div>
              </div>

              <div className={cn('grid gap-3', compact ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-3')}>
                <div className="bg-white rounded-lg border border-[#E6E3DB] p-2.5">
                  <div className="text-[10.5px] uppercase tracking-wider text-[#767B81]">Category</div>
                  <div className="text-[13px] font-semibold text-[#15171A] mt-0.5 leading-snug">
                    {conv.category}
                  </div>
                  {conv.category !== conv.ai_category && (
                    <div className="text-[10.5px] text-[#7A7F85] mt-0.5 line-through">
                      AI: {conv.ai_category}
                    </div>
                  )}
                </div>
                <div className="bg-white rounded-lg border border-[#E6E3DB] p-2.5">
                  <div className="text-[10.5px] uppercase tracking-wider text-[#767B81]">Sentiment</div>
                  <div className="mt-1">
                    <SentimentBadge
                      sentiment={conv.sentiment}
                      frustrated={conv.ai_frustration_detected && conv.sentiment === 'Negative'}
                      label={conv.sentiment === conv.ai_sentiment ? conv.ai_sentiment_label : conv.sentiment}
                      size="xs"
                    />
                  </div>
                  {conv.sentiment !== conv.ai_sentiment && (
                    <div className="text-[10.5px] text-[#7A7F85] mt-0.5 line-through">
                      AI: {conv.ai_sentiment}
                    </div>
                  )}
                </div>
                <div className="bg-white rounded-lg border border-[#E6E3DB] p-2.5">
                  <div className="text-[10.5px] uppercase tracking-wider text-[#767B81]">Priority</div>
                  <div className="mt-1">
                    <PriorityBadge priority={conv.priority} size="xs" />
                  </div>
                  {conv.priority !== conv.ai_priority && (
                    <div className="text-[10.5px] text-[#7A7F85] mt-0.5 line-through">
                      AI: {conv.ai_priority}
                    </div>
                  )}
                </div>
              </div>

              <div className="space-y-2 pt-1">
                <div>
                  <div className="text-[11px] font-semibold uppercase tracking-[0.04em] text-[#6A6F75]">
                    Concise summary
                  </div>
                  <p className="text-[13.5px] text-[#15171A] leading-relaxed mt-0.5">
                    {conv.ai_summary}
                  </p>
                </div>
                <div className="rounded-lg bg-white border border-[#E3E0D8] px-3 py-2.5 flex items-start gap-2">
                  <CornerDownRight className="w-4 h-4 text-[#173B34] shrink-0 mt-0.5" />
                  <div>
                    <div className="text-[11px] font-semibold uppercase tracking-[0.04em] text-[#173B34]">
                      Suggested next step
                    </div>
                    <p className="text-[13px] text-[#2B3035] leading-relaxed mt-0.5">
                      {conv.ai_next_step}
                    </p>
                  </div>
                </div>
              </div>

              {conv.ai_keywords.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {conv.ai_keywords.map((kw) => (
                    <span
                      key={kw}
                      className="px-2 py-0.5 rounded bg-[#ECE9E1] text-[#3F4449] text-[11px] font-medium"
                    >
                      {kw}
                    </span>
                  ))}
                </div>
              )}

              <button
                type="button"
                onClick={() => setShowPipeline((v) => !v)}
                className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[#464B50] hover:text-[#15171A]"
              >
                {showPipeline ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                {showPipeline ? 'Hide NLP pipeline trace' : 'Inspect NLP tokens, rules & JSON trace'}
              </button>

              {showPipeline && (
                <div className="pt-2 border-t border-[#E4E1D9]">
                  <PipelineTrace analysis={pipelineObj} compact={compact} />
                </div>
              )}

              <ScopeDisclaimer compact />
            </div>

            {/* Resolution note if recorded */}
            {conv.resolution_notes && (
              <div className="rounded-lg border border-[#BFDFCD] bg-[#ECF5F0] p-3.5">
                <div className="text-[11px] font-semibold uppercase tracking-[0.05em] text-[#1E563D]">
                  Recorded Resolution
                </div>
                <p className="text-[13px] text-[#183C2B] mt-1">{conv.resolution_notes}</p>
              </div>
            )}

            {/* Full Chat Transcript */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-[12px] font-semibold uppercase tracking-[0.05em] text-[#5C6166]">
                  Live Conversation Transcript ({messages.length})
                </h4>
                {!conv.human_verified && (
                  <button
                    type="button"
                    onClick={() => handleSaveReview(true)}
                    disabled={savingReview}
                    className="inline-flex items-center gap-1 text-[11.5px] font-medium text-[#173B34] hover:underline"
                  >
                    <UserCheck className="w-3.5 h-3.5" />
                    Approve AI suggestion
                  </button>
                )}
              </div>

              <div className="space-y-2.5 rounded-xl border border-[#E4E1D9] bg-[#FAF9F6] p-3.5">
                {messages.map((m, idx) => {
                  const isCust = m.sender === 'customer';
                  const isStaff = m.sender === 'staff';
                  return (
                    <div
                      key={m.id || idx}
                      className={cn(
                        'flex flex-col max-w-[90%]',
                        isCust ? 'items-start' : 'items-end ml-auto'
                      )}
                    >
                      <span className="text-[10.5px] text-[#73787E] mb-1 px-1">
                        {isCust
                          ? m.sender_name || conv.customer_name
                          : isStaff
                          ? `${m.sender_name || 'Staff'} · Human reply`
                          : `${m.sender_name || 'Chatbot'} · Automated`}
                        {m.created_at ? ` · ${formatClock(m.created_at)}` : ''}
                      </span>
                      <div
                        className={cn(
                          'px-3.5 py-2.5 rounded-xl text-[13px] leading-relaxed whitespace-pre-wrap',
                          isCust
                            ? 'bg-white border border-[#DFDCD3] text-[#15171A] rounded-tl-sm'
                            : isStaff
                            ? 'bg-[#173B34] text-[#F7F6F2] rounded-tr-sm'
                            : 'bg-[#ECEAE3] text-[#2A2F34] border border-[#DDDAD0] rounded-tr-sm'
                        )}
                      >
                        {m.content}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Staff Live Reply Composer */}
            <form
              onSubmit={handleSendReply}
              className="rounded-xl border border-[#DCD8CF] bg-white p-3.5 space-y-2.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="text-[12px] font-semibold text-[#15171A]">
                  Reply to customer (syncs live to widget)
                </label>
                {conv.ai_draft_reply && (
                  <button
                    type="button"
                    onClick={() => setReplyText(conv.ai_draft_reply)}
                    className="text-[11.5px] font-medium text-[#173B34] bg-[#EBF2EF] hover:bg-[#DCE9E3] px-2.5 py-1 rounded-md transition-colors"
                  >
                    Insert suggested draft
                  </button>
                )}
              </div>
              <textarea
                rows={3}
                value={replyText}
                onChange={(e) => setReplyText(e.target.value)}
                placeholder={`Write a response as ${actorName}...`}
                className="w-full rounded-lg border border-[#DCD8CF] px-3 py-2 text-[13px] text-[#15171A] placeholder:text-[#8E9399] focus:outline-none focus:border-[#173B34] resize-y"
              />
              <div className="flex flex-wrap items-center justify-between gap-2">
                <select
                  value={replyStatus}
                  onChange={(e) => setReplyStatus(e.target.value)}
                  className="rounded-md border border-[#DCD8CF] bg-[#FAF9F6] px-2.5 py-1.5 text-[12px] text-[#353A3F] focus:outline-none focus:border-[#173B34]"
                >
                  <option value="">Keep / auto-set In Review</option>
                  <option value="Waiting on Customer">Set: Waiting on Customer</option>
                  <option value="Escalated">Set: Escalated</option>
                  <option value="Resolved">Set: Resolved</option>
                </select>
                <button
                  type="submit"
                  disabled={!replyText.trim() || sendingReply}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-[12.5px] font-semibold bg-[#173B34] text-white hover:bg-[#0F2A24] disabled:opacity-50 transition-colors"
                >
                  <Send className="w-3.5 h-3.5" />
                  {sendingReply ? 'Sending...' : 'Send reply'}
                </button>
              </div>
            </form>
          </>
        )}

        {activeSubTab === 'review' && (
          <div className="space-y-4">
            <ScopeDisclaimer />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-[11.5px] font-semibold text-[#454A50] mb-1">
                  Category
                  {category !== conv.ai_category && (
                    <span className="ml-1.5 text-[#A66D0F] font-normal">(overrides AI)</span>
                  )}
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full rounded-lg border border-[#D7D3C9] bg-white px-3 py-2 text-[13px] focus:outline-none focus:border-[#173B34]"
                >
                  {categoryChoices.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
                <div className="text-[11px] text-[#7A7F85] mt-1">
                  Original AI suggestion: <span className="font-medium">{conv.ai_category}</span>
                </div>
              </div>

              <div>
                <label className="block text-[11.5px] font-semibold text-[#454A50] mb-1">
                  Sentiment
                  {sentiment !== conv.ai_sentiment && (
                    <span className="ml-1.5 text-[#A66D0F] font-normal">(overrides AI)</span>
                  )}
                </label>
                <select
                  value={sentiment}
                  onChange={(e) => setSentiment(e.target.value as Sentiment)}
                  className="w-full rounded-lg border border-[#D7D3C9] bg-white px-3 py-2 text-[13px] focus:outline-none focus:border-[#173B34]"
                >
                  <option value="Negative">Negative</option>
                  <option value="Neutral">Neutral</option>
                  <option value="Positive">Positive</option>
                </select>
                <div className="text-[11px] text-[#7A7F85] mt-1">
                  Original AI suggestion: <span className="font-medium">{conv.ai_sentiment_label}</span>
                </div>
              </div>

              <div>
                <label className="block text-[11.5px] font-semibold text-[#454A50] mb-1">
                  Priority / Urgency
                  {priority !== conv.ai_priority && (
                    <span className="ml-1.5 text-[#A66D0F] font-normal">(overrides AI)</span>
                  )}
                </label>
                <select
                  value={priority}
                  onChange={(e) => setPriority(e.target.value as Priority)}
                  className="w-full rounded-lg border border-[#D7D3C9] bg-white px-3 py-2 text-[13px] focus:outline-none focus:border-[#173B34]"
                >
                  <option value="Low">Low</option>
                  <option value="Medium">Medium</option>
                  <option value="High">High</option>
                  <option value="Critical">Critical</option>
                </select>
                <div className="text-[11px] text-[#7A7F85] mt-1">
                  Original AI suggestion: <span className="font-medium">{conv.ai_priority_label}</span>
                </div>
              </div>

              <div>
                <label className="block text-[11.5px] font-semibold text-[#454A50] mb-1">
                  Workflow Status
                </label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as TicketStatus)}
                  className="w-full rounded-lg border border-[#D7D3C9] bg-white px-3 py-2 text-[13px] focus:outline-none focus:border-[#173B34]"
                >
                  {ALL_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-[11.5px] font-semibold text-[#454A50] mb-1">
                Assigned Staff Member
              </label>
              <select
                value={assignee}
                onChange={(e) => setAssignee(e.target.value)}
                className="w-full rounded-lg border border-[#D7D3C9] bg-white px-3 py-2 text-[13px] focus:outline-none focus:border-[#173B34]"
              >
                <option value="">Unassigned</option>
                {staff.map((st) => (
                  <option key={st.id} value={st.name}>
                    {st.name} — {st.role}
                  </option>
                ))}
              </select>
            </div>

            {isOverridingAi && (
              <div className="rounded-lg border border-[#EAD6A5] bg-[#FBF5E6] p-3">
                <label className="block text-[11.5px] font-semibold text-[#7A4E08] mb-1">
                  Reason for overriding AI suggestion (recorded in audit log)
                </label>
                <input
                  type="text"
                  value={overrideReason}
                  onChange={(e) => setOverrideReason(e.target.value)}
                  placeholder="e.g. Repeat VIP customer, confirmed two settled gateway charges..."
                  className="w-full rounded-md border border-[#E3C987] bg-white px-3 py-1.5 text-[12.5px] focus:outline-none focus:border-[#8A5A0A]"
                />
              </div>
            )}

            <div>
              <label className="block text-[11.5px] font-semibold text-[#454A50] mb-1">
                Internal Staff Notes (not visible to customer)
              </label>
              <textarea
                rows={2}
                value={internalNotes}
                onChange={(e) => setInternalNotes(e.target.value)}
                placeholder="Carrier trace ID, warehouse QA note, or internal handoff context..."
                className="w-full rounded-lg border border-[#D7D3C9] px-3 py-2 text-[13px] focus:outline-none focus:border-[#173B34]"
              />
            </div>

            <div>
              <label className="block text-[11.5px] font-semibold text-[#454A50] mb-1">
                Final Resolution Summary
              </label>
              <textarea
                rows={2}
                value={resolutionNotes}
                onChange={(e) => setResolutionNotes(e.target.value)}
                placeholder="Record the final outcome (e.g. Replacement shipped #TRK-221, shipping fee refunded)..."
                className="w-full rounded-lg border border-[#D7D3C9] px-3 py-2 text-[13px] focus:outline-none focus:border-[#173B34]"
              />
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-[#E6E3DB]">
              <button
                type="button"
                onClick={() => handleSaveReview(false)}
                disabled={savingReview}
                className="px-3.5 py-2 rounded-lg text-[12.5px] font-medium border border-[#D4D0C6] bg-white text-[#22262A] hover:bg-[#F5F3EE] disabled:opacity-50"
              >
                Save draft
              </button>
              <button
                type="button"
                onClick={() => handleSaveReview(true)}
                disabled={savingReview}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-[12.5px] font-semibold bg-[#173B34] text-white hover:bg-[#0F2A24] disabled:opacity-50"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                {savingReview ? 'Saving...' : 'Save & Mark Human Verified'}
              </button>
            </div>
          </div>
        )}

        {activeSubTab === 'audit' && (
          <div className="space-y-3">
            <p className="text-[12.5px] text-[#5D6268]">
              Every AI classification, staff override, status update, and customer reply is logged for transparency and accountability.
            </p>
            <div className="space-y-2">
              {audits.map((a) => (
                <div
                  key={a.id}
                  className="rounded-lg border border-[#E4E1D9] bg-[#FAF9F6] px-3.5 py-2.5 text-[12.5px]"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[#15171A] inline-flex items-center gap-1.5">
                      <History className="w-3.5 h-3.5 text-[#173B34]" />
                      {a.actor}
                      <span
                        className={cn(
                          'font-mono text-[10px] uppercase px-1.5 py-0.5 rounded border',
                          a.action === 'human_override'
                            ? 'bg-[#FBF5E6] text-[#8A5A0A] border-[#EAD6A5]'
                            : a.action === 'human_verified'
                            ? 'bg-[#ECF5F0] text-[#1E563D] border-[#BFDFCD]'
                            : 'bg-white text-[#565B61] border-[#DCD8CF]'
                        )}
                      >
                        {a.action.replace('_', ' ')}
                      </span>
                    </span>
                    <span className="text-[11px] font-mono text-[#767B81]">
                      {formatDateTime(a.created_at)}
                    </span>
                  </div>
                  <div className="mt-1 text-[#33383D]">
                    {a.old_value ? (
                      <>
                        <span className="capitalize text-[#6A6F75]">{a.field_name}:</span>{' '}
                        <span className="line-through text-[#81868C]">{a.old_value}</span> →{' '}
                        <strong className="font-medium text-[#15171A]">{a.new_value}</strong>
                      </>
                    ) : (
                      <span>{a.new_value}</span>
                    )}
                  </div>
                  {a.reason && (
                    <div className="mt-1 text-[11.5px] text-[#5C6166] italic">
                      “{a.reason}”
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

import { useState } from 'react';
import { Code2, Cpu, Gauge, SlidersHorizontal, Tag } from 'lucide-react';
import type { AnalysisResult } from '../types';
import { cn, formatIntent } from '../lib/format';
import { PriorityBadge, SentimentBadge } from './Badges';

interface PipelineTraceProps {
  analysis: AnalysisResult;
  rawText?: string;
  compact?: boolean;
}

export function PipelineTrace({ analysis, rawText, compact = false }: PipelineTraceProps) {
  const [showJson, setShowJson] = useState(false);

  const entityChips: { label: string; value: string }[] = [];
  if (analysis.entities?.order_refs?.length) {
    analysis.entities.order_refs.forEach((o) => entityChips.push({ label: 'Order / Ref', value: o }));
  }
  if (analysis.entities?.delay_days) {
    entityChips.push({ label: 'Delay', value: `${analysis.entities.delay_days} day(s)` });
  }
  if (analysis.entities?.repeat_contacts) {
    entityChips.push({ label: 'Prior contacts', value: `${analysis.entities.repeat_contacts}x` });
  }
  if (analysis.entities?.amounts?.length) {
    analysis.entities.amounts.forEach((a) => entityChips.push({ label: 'Amount', value: a.raw }));
  }
  if (analysis.entities?.emails?.length) {
    analysis.entities.emails.forEach((e) => entityChips.push({ label: 'Email', value: e }));
  }

  // Sentiment gauge position: [-1, 1] -> [0%, 100%]
  const gaugePct = Math.round(((analysis.sentiment_score + 1) / 2) * 100);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[#EAE7DF]">
        <div className="flex items-center gap-2 text-[12px] text-[#52575D]">
          <Cpu className="w-3.5 h-3.5 text-[#173B34]" />
          <span className="font-mono text-[11.5px] text-[#15171A] font-medium">
            {analysis.analysis_engine}
          </span>
          <span className="text-[#BDB9B0]">·</span>
          <span className="font-mono text-[11.5px] tabular">{analysis.analysis_ms} ms</span>
          <span className="text-[#BDB9B0]">·</span>
          <span>Intent: <strong className="text-[#15171A] font-medium">{formatIntent(analysis.intent)}</strong></span>
        </div>
        <button
          type="button"
          onClick={() => setShowJson((v) => !v)}
          className={cn(
            'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11.5px] font-medium border transition-colors',
            showJson
              ? 'bg-[#15171A] text-white border-[#15171A]'
              : 'bg-white text-[#41464B] border-[#DCD8CF] hover:border-[#15171A]'
          )}
        >
          <Code2 className="w-3.5 h-3.5" />
          {showJson ? 'Visual view' : 'Raw JSON'}
        </button>
      </div>

      {showJson ? (
        <pre className="bg-[#15181B] text-[#DCECE5] rounded-lg p-4 text-[11.5px] font-mono overflow-x-auto max-h-[380px] panel-scroll leading-relaxed">
          {JSON.stringify(analysis, null, 2)}
        </pre>
      ) : (
        <div className={cn('grid gap-4', compact ? 'grid-cols-1' : 'grid-cols-1 lg:grid-cols-2')}>
          {/* Category confidence */}
          <div className="rounded-lg border border-[#E5E2DA] bg-[#FAF9F6] p-3.5 space-y-2.5">
            <div className="flex items-center justify-between text-[11.5px] font-semibold uppercase tracking-[0.05em] text-[#5D6268]">
              <span className="inline-flex items-center gap-1.5">
                <Tag className="w-3.5 h-3.5 text-[#173B34]" />
                Category Classification
              </span>
              <span className="font-mono tabular text-[#173B34]">
                {Math.round(analysis.category_confidence * 100)}% top
              </span>
            </div>
            <div className="text-[13.5px] font-semibold text-[#15171A]">{analysis.category}</div>
            <div className="space-y-1.5 pt-1">
              {analysis.category_scores.map((cs) => (
                <div key={cs.category} className="space-y-0.5">
                  <div className="flex justify-between text-[11.5px]">
                    <span className="text-[#40454A] truncate pr-2">{cs.category}</span>
                    <span className="font-mono tabular text-[#666B70]">
                      {Math.round(cs.confidence * 100)}%
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-[#E8E5DD] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#173B34] transition-all duration-300"
                      style={{ width: `${Math.max(6, Math.round(cs.confidence * 100))}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Sentiment polarity & tokens */}
          <div className="rounded-lg border border-[#E5E2DA] bg-[#FAF9F6] p-3.5 space-y-2.5">
            <div className="flex items-center justify-between text-[11.5px] font-semibold uppercase tracking-[0.05em] text-[#5D6268]">
              <span className="inline-flex items-center gap-1.5">
                <Gauge className="w-3.5 h-3.5 text-[#173B34]" />
                Sentiment Polarity
              </span>
              <span className="font-mono tabular text-[#15171A]">
                {analysis.sentiment_score > 0 ? `+${analysis.sentiment_score.toFixed(2)}` : analysis.sentiment_score.toFixed(2)}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <SentimentBadge
                sentiment={analysis.sentiment}
                frustrated={analysis.frustration_detected}
                label={analysis.sentiment_label}
              />
            </div>
            <div className="pt-1">
              <div className="relative h-2 rounded-full bg-gradient-to-r from-[#C4432B] via-[#D8D4CA] to-[#256448]">
                <div
                  className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-3.5 h-3.5 rounded-full bg-[#15171A] border-2 border-white shadow-sm transition-all duration-300"
                  style={{ left: `${gaugePct}%` }}
                />
              </div>
              <div className="flex justify-between text-[10px] font-mono text-[#767B81] mt-1">
                <span>-1.0 Neg</span>
                <span>0.0 Neutral</span>
                <span>+1.0 Pos</span>
              </div>
            </div>
            {analysis.token_highlights.length > 0 && (
              <div className="pt-1.5 flex flex-wrap gap-1.5">
                {analysis.token_highlights.slice(0, 8).map((th, i) => (
                  <span
                    key={`${th.token}-${i}`}
                    title={`${th.reason} (${th.weight > 0 ? '+' : ''}${th.weight})`}
                    className={cn(
                      'inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[11px] font-mono border',
                      th.polarity === 'negative'
                        ? 'bg-[#FDF1EE] text-[#9E2E1A] border-[#F2CBC2]'
                        : 'bg-[#ECF5F0] text-[#1D543B] border-[#BDDCCB]'
                    )}
                  >
                    <span>{th.token}</span>
                    <span className="opacity-70 text-[10px]">
                      {th.reason === 'negated negative'
                        ? 'flip+'
                        : th.reason === 'negated positive'
                        ? 'flip-'
                        : `${th.weight > 0 ? '+' : ''}${th.weight}`}
                    </span>
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Extracted Entities & Keywords */}
          <div className="rounded-lg border border-[#E5E2DA] bg-[#FAF9F6] p-3.5 space-y-2.5">
            <div className="text-[11.5px] font-semibold uppercase tracking-[0.05em] text-[#5D6268]">
              Extracted Entities &amp; Keywords
            </div>
            {entityChips.length > 0 ? (
              <div className="flex flex-wrap gap-1.5">
                {entityChips.map((ec, i) => (
                  <span
                    key={i}
                    className="inline-flex items-center gap-1.5 px-2 py-1 rounded-md bg-white border border-[#DCD8CF] text-[11.5px]"
                  >
                    <span className="text-[#72777D]">{ec.label}:</span>
                    <span className="font-mono font-medium text-[#15171A]">{ec.value}</span>
                  </span>
                ))}
              </div>
            ) : (
              <p className="text-[12px] text-[#787D83]">No explicit order IDs, amounts, or delay counts yet.</p>
            )}
            {analysis.keywords.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-1 border-t border-[#ECE9E1]">
                {analysis.keywords.map((kw) => (
                  <span
                    key={kw}
                    className="px-2 py-0.5 rounded bg-[#EFECE5] text-[#3C4146] text-[11px] font-medium"
                  >
                    #{kw}
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Configurable Urgency Rules Triggered */}
          <div className="rounded-lg border border-[#E5E2DA] bg-[#FAF9F6] p-3.5 space-y-2.5">
            <div className="flex items-center justify-between text-[11.5px] font-semibold uppercase tracking-[0.05em] text-[#5D6268]">
              <span className="inline-flex items-center gap-1.5">
                <SlidersHorizontal className="w-3.5 h-3.5 text-[#173B34]" />
                Business Urgency Rules
              </span>
              <PriorityBadge priority={analysis.priority} size="xs" />
            </div>
            {analysis.matched_rules.length > 0 ? (
              <ul className="space-y-1.5">
                {analysis.matched_rules.map((mr, i) => (
                  <li
                    key={i}
                    className="rounded-md bg-white border border-[#E2DFD7] px-2.5 py-1.5 text-[12px]"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium text-[#15171A]">{mr.name}</span>
                      <span className="font-mono text-[10.5px] text-[#9E2E1A] font-medium">
                        → {mr.target_priority}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#61666C] mt-0.5">{mr.explanation}</p>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-[12px] text-[#70757B]">
                No escalation rule triggered — assigned baseline <strong>{analysis.priority}</strong> priority.
              </p>
            )}
          </div>
        </div>
      )}

      {rawText && !showJson && (
        <div className="text-[11px] text-[#787D83] font-mono">
          Analyzed {analysis.word_count} words · {analysis.is_complaint ? 'Complaint flagged' : 'Non-complaint / inquiry'}
        </div>
      )}
    </div>
  );
}

import { CheckCircle2, Info, ShieldAlert } from 'lucide-react';
import type { Priority, Sentiment, TicketStatus } from '../types';
import { cn } from '../lib/format';

export function PriorityBadge({
  priority,
  showDot = true,
  size = 'sm',
}: {
  priority: Priority | string;
  showDot?: boolean;
  size?: 'xs' | 'sm';
}) {
  const styles: Record<string, { box: string; dot: string }> = {
    Critical: {
      box: 'bg-[#FEECEB] text-[#8F1D1D] border-[#F3C5C2]',
      dot: 'bg-[#991B1B]',
    },
    High: {
      box: 'bg-[#FDF1EE] text-[#A93520] border-[#F2CBC2]',
      dot: 'bg-[#C4432B]',
    },
    Medium: {
      box: 'bg-[#FBF5E6] text-[#8A5A0A] border-[#EAD6A5]',
      dot: 'bg-[#B47B1A]',
    },
    Low: {
      box: 'bg-[#F1F2F0] text-[#4B5156] border-[#DCDDD9]',
      dot: 'bg-[#7A8085]',
    },
  };
  const s = styles[priority] || styles.Low;
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-md border font-medium whitespace-nowrap',
        size === 'xs' ? 'px-1.5 py-0.5 text-[11px]' : 'px-2 py-0.5 text-[11.5px]',
        s.box
      )}
    >
      {showDot && <span className={cn('w-1.5 h-1.5 rounded-full shrink-0', s.dot)} />}
      {priority}
    </span>
  );
}

export function SentimentBadge({
  sentiment,
  frustrated = false,
  label,
  size = 'sm',
}: {
  sentiment: Sentiment | string;
  frustrated?: boolean;
  label?: string;
  size?: 'xs' | 'sm';
}) {
  const styles: Record<string, string> = {
    Negative: 'bg-[#FDF1EE] text-[#A93520] border-[#F2CBC2]',
    Neutral: 'bg-[#F1F3F5] text-[#45505B] border-[#D7DCE1]',
    Positive: 'bg-[#ECF5F0] text-[#1E563D] border-[#BFDFCD]',
  };
  const text = label || (sentiment === 'Negative' && frustrated ? 'Negative · frustrated' : sentiment);
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-md border font-medium whitespace-nowrap',
        size === 'xs' ? 'px-1.5 py-0.5 text-[11px]' : 'px-2 py-0.5 text-[11.5px]',
        styles[sentiment] || styles.Neutral
      )}
    >
      {frustrated && sentiment === 'Negative' && <ShieldAlert className="w-3 h-3 shrink-0" />}
      {text}
    </span>
  );
}

export function StatusBadge({
  status,
  size = 'sm',
}: {
  status: TicketStatus | string;
  size?: 'xs' | 'sm';
}) {
  const styles: Record<string, string> = {
    Open: 'bg-white text-[#15171A] border-[#C9C5BB]',
    'In Review': 'bg-[#EEF3F8] text-[#24486B] border-[#C6D7E8]',
    'Waiting on Customer': 'bg-[#FBF5E6] text-[#8A5A0A] border-[#EAD6A5]',
    Escalated: 'bg-[#FEECEB] text-[#8F1D1D] border-[#F3C5C2]',
    Resolved: 'bg-[#ECF5F0] text-[#1E563D] border-[#BFDFCD]',
    Closed: 'bg-[#F2F1ED] text-[#5C6166] border-[#DCD9D0]',
  };
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-md border font-medium whitespace-nowrap',
        size === 'xs' ? 'px-1.5 py-0.5 text-[11px]' : 'px-2 py-0.5 text-[11.5px]',
        styles[status] || styles.Open
      )}
    >
      {status}
    </span>
  );
}

export function VerificationBadge({
  verified,
  overridden = false,
  size = 'xs',
}: {
  verified: boolean;
  overridden?: boolean;
  size?: 'xs' | 'sm';
}) {
  if (verified) {
    return (
      <span
        className={cn(
          'inline-flex items-center gap-1 rounded-md border border-[#BDDCCB] bg-[#ECF5F0] text-[#1E563D] font-medium whitespace-nowrap',
          size === 'xs' ? 'px-1.5 py-0.5 text-[10.5px]' : 'px-2 py-0.5 text-[11.5px]'
        )}
      >
        <CheckCircle2 className="w-3 h-3 shrink-0" />
        {overridden ? 'Staff edited' : 'Human verified'}
      </span>
    );
  }
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-md border border-[#DDD9D0] bg-[#F5F3EE] text-[#595E64] font-medium whitespace-nowrap',
        size === 'xs' ? 'px-1.5 py-0.5 text-[10.5px]' : 'px-2 py-0.5 text-[11.5px]'
      )}
    >
      AI suggested
    </span>
  );
}

export function ScopeDisclaimer({ compact = false }: { compact?: boolean }) {
  return (
    <div
      className={cn(
        'flex items-start gap-2 rounded-lg border border-[#E2DFD7] bg-[#F6F4EF] text-[#565B61]',
        compact ? 'px-2.5 py-1.5 text-[11px] leading-snug' : 'px-3.5 py-2.5 text-[12px] leading-relaxed'
      )}
    >
      <Info className={cn('shrink-0 text-[#6F747A]', compact ? 'w-3.5 h-3.5 mt-0.5' : 'w-4 h-4 mt-0.5')} />
      <span>
        Sentiment, urgency, and recommended actions are AI-generated suggestions for support review — human staff remain responsible for final decisions and resolutions.
      </span>
    </div>
  );
}

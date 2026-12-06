import { useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { api } from '../../lib/api';
import type { AnalysisResult } from '../../types';
import { PipelineTrace } from '../../components/PipelineTrace';
import { ScopeDisclaimer } from '../../components/Badges';
import { useDashboardContext } from './DashboardLayout';

const SAMPLES = [
  {
    label: 'PDF Synopsis Example',
    text: 'My order was supposed to arrive three days ago. I have contacted support twice and nobody has helped me.',
  },
  {
    label: 'Negation Test ("not broken")',
    text: 'My stoneware bowl #KR-4420 was not broken and had no issues at all, very happy with the delivery!',
  },
  {
    label: 'Indian Rupee Billing',
    text: 'I was charged twice for order ORD-9921 — ₹14,500 deducted two times yesterday. Please refund immediately!',
  },
  {
    label: 'Safety Hazard (Critical)',
    text: 'The ceramic kettle base started producing smoke and sparks when plugged in — completely unsafe!',
  },
  {
    label: 'API Outage',
    text: 'Your checkout API has been returning 500 error codes for 4 hours and none of our customers can pay.',
  },
  {
    label: 'Neutral Inquiry',
    text: 'Hello, are the oatmeal linen napkins machine washable, and when will the sage color restock?',
  },
];

export function NlpLabTab() {
  const { business } = useDashboardContext();
  const [text, setText] = useState(SAMPLES[0].text);
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState('');

  const run = async (val: string) => {
    if (val.trim().length < 2) return;
    setRunning(true);
    setError('');
    try {
      const res = await api.analyzePreview(val.trim(), business.id);
      setResult(res);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Analysis request failed.');
    } finally {
      setRunning(false);
    }
  };

  useEffect(() => {
    run(text);
  }, [business.id]);

  return (
    <div className="space-y-6">
      <div>
        <div className="text-[11.5px] font-semibold uppercase tracking-[0.06em] text-[#173B34]">
          Explainability Playground
        </div>
        <h1 className="text-[24px] sm:text-[28px] font-semibold tracking-[-0.025em] text-[#15171A] mt-0.5">
          NLP &amp; Sentiment Sandbox
        </h1>
        <p className="text-[13.5px] text-[#5C6166] mt-1">
          Stateless inspector for testing any customer sentence (without saving a ticket) against <strong>{business.name}</strong>’s urgency rules.
        </p>
      </div>

      <div className="card-paper rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap gap-1.5">
          {SAMPLES.map((s) => (
            <button
              key={s.label}
              type="button"
              onClick={() => {
                setText(s.text);
                run(s.text);
              }}
              className="px-2.5 py-1 rounded-md text-[11.5px] font-medium border border-[#DCD8CF] bg-[#FAF9F5] text-[#2F3439] hover:border-[#173B34]"
            >
              {s.label}
            </button>
          ))}
        </div>

        <textarea
          rows={3}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Type any customer message, including order IDs, amounts ($ or ₹), negations, or repeat contact mentions..."
          className="w-full rounded-xl border border-[#D4D0C6] bg-white px-4 py-3 text-[14px] leading-relaxed focus:outline-none focus:border-[#173B34]"
        />

        <div className="flex justify-end">
          <button
            type="button"
            disabled={running || text.trim().length < 2}
            onClick={() => run(text)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-[13px] font-semibold bg-[#173B34] text-white hover:bg-[#0F2A24] disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${running ? 'animate-spin' : ''}`} />
            {running ? 'Analyzing...' : 'Run NLP pipeline'}
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-[#F2CBC2] bg-[#FDF1EE] px-4 py-3 text-[13px] text-[#9E2E1A]">
          {error}
        </div>
      )}

      {result && (
        <div className="card-paper rounded-2xl p-5 sm:p-6 space-y-5 animate-in-soft">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 rounded-xl bg-[#FAF9F5] border border-[#E4E1D9] p-4">
            <div>
              <div className="text-[10.5px] font-semibold uppercase tracking-[0.05em] text-[#6E7379]">
                Generated summary
              </div>
              <p className="text-[13.5px] font-medium text-[#15171A] mt-1 leading-relaxed">
                {result.summary}
              </p>
            </div>
            <div>
              <div className="text-[10.5px] font-semibold uppercase tracking-[0.05em] text-[#173B34]">
                Suggested next step
              </div>
              <p className="text-[13px] text-[#2E3338] mt-1 leading-relaxed">
                {result.next_step}
              </p>
            </div>
          </div>

          <PipelineTrace analysis={result} rawText={text} />
          <ScopeDisclaimer compact />
        </div>
      )}
    </div>
  );
}

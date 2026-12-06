import { useCallback, useEffect, useState } from 'react';
import { FlaskConical, Plus, Trash2 } from 'lucide-react';
import { api } from '../../lib/api';
import type { AnalysisResult, UrgencyRule } from '../../types';
import { PriorityBadge } from '../../components/Badges';
import { useDashboardContext } from './DashboardLayout';

const RULE_TYPE_LABELS: Record<UrgencyRule['rule_type'], string> = {
  repeat_contact: 'Repeat customer contacts (count ≥)',
  delay_days: 'Delivery delay past SLA (days ≥)',
  amount_threshold: 'Transaction value (USD equiv. ≥)',
  keyword_match: 'Custom keyword / phrase match',
  negative_sentiment: 'Negative sentiment polarity (score ≤)',
};

export function RulesTab() {
  const { business } = useDashboardContext();
  const [rules, setRules] = useState<UrgencyRule[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Add new rule form
  const [showAdd, setShowAdd] = useState(false);
  const [newName, setNewName] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newType, setNewType] = useState<UrgencyRule['rule_type']>('keyword_match');
  const [newThreshold, setNewThreshold] = useState('2');
  const [newKeywords, setNewKeywords] = useState('vip, wedding, urgent, deadline');
  const [newPriority, setNewPriority] = useState<'Medium' | 'High' | 'Critical'>('Critical');
  const [creating, setCreating] = useState(false);

  // Live rule simulator
  const [testText, setTestText] = useState(
    'My order was supposed to arrive three days ago. I have contacted support twice and nobody has helped me.'
  );
  const [testResult, setTestResult] = useState<AnalysisResult | null>(null);
  const [testing, setTesting] = useState(false);

  const loadRules = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const list = await api.listRules();
      setRules(list);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Could not load urgency rules.');
    } finally {
      setLoading(false);
    }
  }, []);

  const runSimulation = useCallback(
    async (text: string) => {
      if (!text.trim()) return;
      setTesting(true);
      try {
        const res = await api.analyzePreview(text.trim(), business.id);
        setTestResult(res);
      } finally {
        setTesting(false);
      }
    },
    [business.id]
  );

  useEffect(() => {
    loadRules();
    runSimulation(testText);
  }, [business.id, loadRules]);

  const handleToggle = async (rule: UrgencyRule) => {
    setError('');
    try {
      const updated = await api.updateRule(rule.id, { enabled: !rule.enabled });
      setRules((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
      runSimulation(testText);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Could not toggle rule.');
    }
  };

  const handlePriorityChange = async (
    rule: UrgencyRule,
    target_priority: 'Medium' | 'High' | 'Critical'
  ) => {
    setError('');
    try {
      const updated = await api.updateRule(rule.id, { target_priority });
      setRules((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
      runSimulation(testText);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Could not update rule priority.');
    }
  };

  const handleThresholdBlur = async (rule: UrgencyRule, rawVal: string) => {
    const num = Number(rawVal);
    if (Number.isNaN(num) || num === rule.threshold_value) return;
    setError('');
    try {
      const updated = await api.updateRule(rule.id, { threshold_value: num });
      setRules((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
      runSimulation(testText);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Could not update threshold.');
    }
  };

  const handleDelete = async (id: number) => {
    setError('');
    try {
      await api.deleteRule(id);
      setRules((prev) => prev.filter((r) => r.id !== id));
      runSimulation(testText);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Could not delete rule.');
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    setError('');
    try {
      const created = await api.createRule({
        name: newName,
        description: newDesc || `Custom ${newType.replace('_', ' ')} escalation rule.`,
        rule_type: newType,
        threshold_value: newType === 'keyword_match' ? null : Number(newThreshold) || 1,
        keywords:
          newType === 'keyword_match'
            ? newKeywords
                .split(',')
                .map((k) => k.trim())
                .filter(Boolean)
            : [],
        target_priority: newPriority,
        enabled: true,
      });
      setRules((prev) => [...prev, created]);
      setShowAdd(false);
      setNewName('');
      setNewDesc('');
      runSimulation(testText);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Could not create rule.');
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <div className="text-[11.5px] font-semibold uppercase tracking-[0.06em] text-[#173B34]">
            Configurable Urgency Classification
          </div>
          <h1 className="text-[24px] sm:text-[28px] font-semibold tracking-[-0.025em] text-[#15171A] mt-0.5">
            Urgency &amp; Priority Rules
          </h1>
          <p className="text-[13.5px] text-[#5C6166] mt-1">
            Each business configures how ECHOSENSE suggests ticket priority. Toggle or edit any rule and watch the live simulator recalculate instantly.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowAdd((v) => !v)}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-[13px] font-semibold bg-[#173B34] text-white hover:bg-[#0F2A24] self-start sm:self-auto shrink-0"
        >
          <Plus className="w-4 h-4" />
          Add rule
        </button>
      </div>

      {/* Add Rule Form */}
      {showAdd && (
        <form
          onSubmit={handleCreate}
          className="card-paper rounded-2xl p-5 space-y-4 bg-[#FAF9F5] animate-in-soft"
        >
          <h2 className="text-[15px] font-semibold text-[#15171A]">New escalation rule</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            <div>
              <label className="block text-[11.5px] font-semibold text-[#454A50] mb-1">Rule name *</label>
              <input
                type="text"
                required
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="e.g. Time-sensitive event gift"
                className="w-full rounded-lg border border-[#D4D0C6] bg-white px-3 py-2 text-[13px]"
              />
            </div>
            <div>
              <label className="block text-[11.5px] font-semibold text-[#454A50] mb-1">Rule type</label>
              <select
                value={newType}
                onChange={(e) => setNewType(e.target.value as UrgencyRule['rule_type'])}
                className="w-full rounded-lg border border-[#D4D0C6] bg-white px-3 py-2 text-[13px]"
              >
                {Object.entries(RULE_TYPE_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11.5px] font-semibold text-[#454A50] mb-1">Boost priority to</label>
              <select
                value={newPriority}
                onChange={(e) => setNewPriority(e.target.value as 'Medium' | 'High' | 'Critical')}
                className="w-full rounded-lg border border-[#D4D0C6] bg-white px-3 py-2 text-[13px]"
              >
                <option value="Medium">Medium</option>
                <option value="High">High</option>
                <option value="Critical">Critical</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {newType === 'keyword_match' ? (
              <div>
                <label className="block text-[11.5px] font-semibold text-[#454A50] mb-1">
                  Keywords (comma-separated) *
                </label>
                <input
                  type="text"
                  required
                  value={newKeywords}
                  onChange={(e) => setNewKeywords(e.target.value)}
                  placeholder="vip, wedding, urgent, refund immediately"
                  className="w-full rounded-lg border border-[#D4D0C6] bg-white px-3 py-2 text-[13px] font-mono"
                />
              </div>
            ) : (
              <div>
                <label className="block text-[11.5px] font-semibold text-[#454A50] mb-1">
                  Threshold value *
                </label>
                <input
                  type="number"
                  step={newType === 'negative_sentiment' ? '0.05' : '1'}
                  required
                  value={newThreshold}
                  onChange={(e) => setNewThreshold(e.target.value)}
                  className="w-full rounded-lg border border-[#D4D0C6] bg-white px-3 py-2 text-[13px] font-mono"
                />
              </div>
            )}
            <div>
              <label className="block text-[11.5px] font-semibold text-[#454A50] mb-1">Description</label>
              <input
                type="text"
                value={newDesc}
                onChange={(e) => setNewDesc(e.target.value)}
                placeholder="Explain when this rule should escalate tickets..."
                className="w-full rounded-lg border border-[#D4D0C6] bg-white px-3 py-2 text-[13px]"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAdd(false)}
              className="px-3.5 py-1.5 rounded-lg text-[12.5px] border border-[#D4D0C6] bg-white"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={creating}
              className="px-4 py-1.5 rounded-lg text-[12.5px] font-semibold bg-[#173B34] text-white"
            >
              {creating ? 'Adding...' : 'Save rule'}
            </button>
          </div>
        </form>
      )}

      {/* Rules list */}
      {error && (
        <div className="rounded-xl border border-[#F2CBC2] bg-[#FDF1EE] px-4 py-3 text-[13px] text-[#9E2E1A] flex items-center justify-between gap-2">
          <span>{error}</span>
          <button
            type="button"
            onClick={loadRules}
            className="text-[12px] font-semibold underline"
          >
            Retry
          </button>
        </div>
      )}
      <div className="card-paper rounded-2xl overflow-hidden divide-y divide-[#ECE9E1]">
        {loading ? (
          <div className="p-8 text-center text-sm text-[#6E7379]">Loading rules...</div>
        ) : (
          rules.map((rule) => (
            <div
              key={rule.id}
              className="p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
            >
              <div className="flex items-start gap-3.5 min-w-0">
                <input
                  type="checkbox"
                  checked={rule.enabled}
                  onChange={() => handleToggle(rule)}
                  aria-label={`Toggle ${rule.name}`}
                  className="mt-1 w-4 h-4 accent-[#173B34] cursor-pointer shrink-0"
                />
                <div className={rule.enabled ? 'min-w-0' : 'min-w-0 opacity-55'}>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[14.5px] font-semibold text-[#15171A]">{rule.name}</span>
                    <span className="font-mono text-[10.5px] px-1.5 py-0.5 rounded bg-[#F2F0EA] text-[#5C6166]">
                      {rule.rule_type}
                    </span>
                  </div>
                  <p className="text-[12.5px] text-[#5C6166] mt-0.5">{rule.description}</p>
                  {rule.rule_type === 'keyword_match' && rule.keywords.length > 0 && (
                    <div className="flex flex-wrap gap-1 mt-2">
                      {rule.keywords.map((kw) => (
                        <span
                          key={kw}
                          className="font-mono text-[10.5px] px-1.5 py-0.5 rounded border border-[#E2DFD7] bg-[#FAF9F5] text-[#3B4045]"
                        >
                          {kw}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 shrink-0 pl-7 lg:pl-0">
                {rule.rule_type !== 'keyword_match' && (
                  <div className="flex items-center gap-1.5 text-[12px] text-[#5C6166]">
                    <span>Threshold:</span>
                    <input
                      type="number"
                      step={rule.rule_type === 'negative_sentiment' ? '0.05' : '1'}
                      defaultValue={rule.threshold_value ?? 0}
                      onBlur={(e) => handleThresholdBlur(rule, e.target.value)}
                      className="w-20 rounded-md border border-[#D4D0C6] bg-white px-2 py-1 text-[12px] font-mono tabular text-right"
                    />
                  </div>
                )}

                <select
                  value={rule.target_priority}
                  onChange={(e) =>
                    handlePriorityChange(rule, e.target.value as 'Medium' | 'High' | 'Critical')
                  }
                  className="rounded-md border border-[#D4D0C6] bg-white px-2.5 py-1 text-[12px] font-medium"
                >
                  <option value="Medium">→ Medium</option>
                  <option value="High">→ High</option>
                  <option value="Critical">→ Critical</option>
                </select>

                <button
                  type="button"
                  onClick={() => handleDelete(rule.id)}
                  title="Delete rule"
                  className="p-1.5 rounded-md text-[#7A7F85] hover:text-[#9E2E1A] hover:bg-[#FDF1EE]"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Live Rule Simulator */}
      <section className="card-paper rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex items-center gap-2">
          <FlaskConical className="w-4 h-4 text-[#173B34]" />
          <h2 className="text-[16px] font-semibold text-[#15171A]">
            Live rule simulator ({business.name})
          </h2>
        </div>
        <div className="flex flex-col sm:flex-row gap-3">
          <input
            type="text"
            value={testText}
            onChange={(e) => setTestText(e.target.value)}
            className="flex-1 rounded-lg border border-[#D4D0C6] bg-white px-3.5 py-2 text-[13px] focus:outline-none focus:border-[#173B34]"
            placeholder="Type any customer message to test your saved rules..."
          />
          <button
            type="button"
            onClick={() => runSimulation(testText)}
            disabled={testing}
            className="px-4 py-2 rounded-lg text-[13px] font-semibold bg-[#15171A] text-white hover:bg-[#2B3036] shrink-0"
          >
            {testing ? 'Testing...' : 'Test rules'}
          </button>
        </div>

        {testResult && (
          <div className="rounded-xl border border-[#E4E1D9] bg-[#FAF9F5] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="text-[12px] text-[#5C6166]">Resulting suggested priority:</span>
                <PriorityBadge priority={testResult.priority} />
                <span className="font-mono text-[11px] text-[#757A80]">
                  ({testResult.analysis_ms} ms)
                </span>
              </div>
              {testResult.matched_rules.length > 0 ? (
                <ul className="text-[12px] text-[#383D42] space-y-0.5 pt-1">
                  {testResult.matched_rules.map((mr, i) => (
                    <li key={i}>
                      • <strong>{mr.name}</strong> ({mr.target_priority}): {mr.explanation}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-[12px] text-[#6B7076]">
                  No rules matched — fell back to baseline <strong>{testResult.priority}</strong> priority.
                </p>
              )}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}

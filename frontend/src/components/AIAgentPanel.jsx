import React, { useState } from 'react';
import { Bot, Play, CheckCircle2, AlertTriangle, Copy, ArrowRight } from 'lucide-react';
import { apiFetch } from '../api/client';

export default function AIAgentPanel({ onApplyParsedPlan, onShowToast }) {
  const [goal, setGoal] = useState('');
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');

  const runAgent = async () => {
    const clean = goal.trim();
    if (!clean) return;
    setRunning(true);
    setError('');
    setResult(null);
    try {
      const data = await apiFetch('/api/v1/agent/run', {
        method: 'POST',
        body: JSON.stringify({ goal: clean, draft_count: 3 }),
      });
      setResult(data);
    } catch (e) {
      setError(e.message || 'Agent run failed.');
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-[#273449] rounded-xl p-5 space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-2">
          <Bot className="w-4 h-4 text-slate-500 dark:text-[#94A3B8]" />
          <h2 className="text-sm font-semibold">Autonomous AI Agent</h2>
        </div>
        <span className="text-[11px] text-slate-400">Plan → Rank → Insights → Drafts</span>
      </div>

      <div className="flex flex-col sm:flex-row gap-2.5">
        <input
          type="text"
          value={goal}
          onChange={(e) => setGoal(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && runAgent()}
          placeholder="e.g. Research software companies in Lucknow and draft intros for top leads"
          className="flex-1 px-3.5 py-2 rounded-lg bg-slate-50 dark:bg-[#182235] border border-slate-200 dark:border-[#273449] text-xs focus:outline-none"
        />
        <button
          onClick={runAgent}
          disabled={running || !goal.trim()}
          className="px-4 py-2 rounded-lg bg-[#635BDB] dark:bg-[#7567F8] hover:bg-[#6655E8] disabled:opacity-50 text-white text-xs font-medium inline-flex items-center justify-center space-x-1.5"
        >
          <Play className="w-3.5 h-3.5" />
          <span>{running ? 'Running...' : 'Run agent'}</span>
        </button>
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 text-xs text-rose-700 dark:text-rose-300 flex items-center space-x-2">
          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {result && (
        <div className="space-y-4 pt-2 border-t border-slate-100 dark:border-[#273449] text-xs">
          {result.status === 'blocked' ? (
            <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300">
              {result.reason}
            </div>
          ) : (
            <>
              <div className="space-y-1.5">
                {result.steps?.map((st) => (
                  <div key={st.step} className="flex items-start space-x-2 text-[11px]">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" />
                    <div>
                      <span className="font-mono font-semibold text-slate-700 dark:text-slate-200">{st.step}</span>
                      <span className="text-slate-500 dark:text-[#94A3B8]"> — {st.detail}</span>
                    </div>
                  </div>
                ))}
              </div>

              <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-[#182235] border border-slate-200 dark:border-[#273449] space-y-2">
                <div className="flex items-center justify-between text-[10px] font-mono text-slate-400">
                  <span>INSIGHT SUMMARY</span>
                  <span>engine: {result.engine}</span>
                </div>
                <p className="leading-relaxed text-slate-700 dark:text-slate-200">{result.insights}</p>
                {onApplyParsedPlan && result.parsed_plan && (
                  <button
                    onClick={() => onApplyParsedPlan(result.parsed_plan)}
                    className="inline-flex items-center space-x-1 text-[11px] font-medium text-[#635BDB] dark:text-[#7567F8] hover:underline"
                  >
                    <span>Apply parsed parameters to form</span>
                    <ArrowRight className="w-3 h-3" />
                  </button>
                )}
              </div>

              {result.top_drafts?.length > 0 && (
                <div className="space-y-2">
                  <div className="text-[11px] font-semibold text-slate-500">Top-ranked outreach drafts</div>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                    {result.top_drafts.map((d) => (
                      <div key={d.lead_id} className="p-3 rounded-lg border border-slate-200 dark:border-[#273449] space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-medium truncate">{d.firm_name}</span>
                          <span className="font-mono text-[10px] text-emerald-600 dark:text-emerald-400 shrink-0">
                            {d.conversion_percent}%
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-500 dark:text-[#94A3B8] truncate">{d.subject}</p>
                        <button
                          onClick={() => {
                            navigator.clipboard.writeText(`${d.subject}\n\n${d.body}`);
                            onShowToast?.(`Copied draft for ${d.firm_name}`);
                          }}
                          className="inline-flex items-center space-x-1 text-[11px] font-medium text-[#635BDB] dark:text-[#7567F8] hover:underline"
                        >
                          <Copy className="w-3 h-3" />
                          <span>Copy draft</span>
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}

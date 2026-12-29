import React from 'react';
import { ArrowRight, Check } from 'lucide-react';

export default function AboutPage({ onLaunchWorkspace }) {
  return (
    <div className="max-w-3xl mx-auto py-14 sm:py-20 space-y-14 animate-fade-in">
      <header className="space-y-4">
        <p className="text-xs font-medium text-slate-500 dark:text-[#94A3B8]">About</p>
        <h1 className="text-3xl sm:text-4xl font-semibold tracking-[-0.03em] leading-tight">
          Built for teams who want fresh, inspectable business data.
        </h1>
        <p className="text-sm sm:text-base text-slate-600 dark:text-[#94A3B8] leading-relaxed">
          Scoutly AI reduces manual copy-pasting during B2B research. It pairs structured market selection with public contact-page checks and local SQLite persistence, keeping missing details transparent rather than guessed.
        </p>
      </header>

      <section className="space-y-3 border-t border-slate-200 dark:border-[#273449] pt-8">
        <h2 className="text-base font-semibold">Why we built it</h2>
        <p className="text-sm text-slate-600 dark:text-[#94A3B8] leading-relaxed">
          Prospecting usually means choosing between stale contact lists or hours spent checking business profiles one by one. Scoutly organizes that workflow into a single workspace where you define a clear scope, watch progress as records arrive, and export clean spreadsheets when you are done.
        </p>
      </section>

      <section className="space-y-4 border-t border-slate-200 dark:border-[#273449] pt-8">
        <h2 className="text-base font-semibold">Technical standards</h2>
        <div className="rounded-xl border border-slate-200 dark:border-[#273449] bg-white dark:bg-[#111827] divide-y divide-slate-200 dark:divide-[#273449]">
          {[
            { label: 'Data grounding', value: 'Records reflect extracted fields only. No guessed emails, names, or metrics.' },
            { label: 'Outbound safety', value: 'Website checks verify TLS and block private, loopback, and metadata IPs (SSRF protection).' },
            { label: 'Export safety', value: 'CSV and Excel exports escape leading formula characters (CWE-1236 defense).' },
            { label: 'Lead scoring', value: 'Transparent 100-point rubric: website (30), phone (25), email (25), contact person (20).' },
          ].map((row) => (
            <div key={row.label} className="p-4 flex flex-col sm:flex-row sm:items-start gap-2 sm:gap-6 text-xs">
              <div className="w-40 shrink-0 font-medium flex items-center space-x-2">
                <Check className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                <span>{row.label}</span>
              </div>
              <p className="text-slate-500 dark:text-[#94A3B8] leading-relaxed">{row.value}</p>
            </div>
          ))}
        </div>
      </section>

      <div className="pt-4">
        <button
          onClick={onLaunchWorkspace}
          className="px-5 py-2.5 rounded-lg bg-[#0F172A] hover:bg-slate-800 text-white dark:bg-[#F8FAFC] dark:hover:bg-slate-200 dark:text-[#0F172A] text-xs font-medium inline-flex items-center space-x-2 transition"
        >
          <span>Open workspace</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}

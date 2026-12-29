import React from 'react';
import { ArrowRight } from 'lucide-react';

const SERVICES = [
  {
    title: 'Prompt-to-filter parsing',
    status: 'Available',
    desc: 'Turns plain-English market requests into validated subcategories, locations, and limits.',
    items: ['11 master industry verticals', 'Deterministic token & synonym matching', 'City, state, and country extraction'],
  },
  {
    title: 'Business discovery',
    status: 'Available',
    desc: 'Runs configurable browser searches across selected subcategories and deduplicates results.',
    items: ['Headless or visible Chrome mode', 'Per-subcategory result limits', 'Safe job cancellation between stages'],
  },
  {
    title: 'Contact enrichment',
    status: 'Available',
    desc: 'Checks public website contact and about pages to capture emails and listed leadership names.',
    items: ['SSRF-guarded, TLS-verified requests', 'Priority email ranking', 'Executive title pattern extraction'],
  },
  {
    title: 'Lead qualification & notes',
    status: 'Available',
    desc: 'Keeps records organized across sessions in SQLite with transparent completeness scoring.',
    items: ['0–100 explainable score breakdown', 'Pinning, tagging, and research notes', 'Bulk pin, tag, and delete controls'],
  },
  {
    title: 'Market analytics',
    status: 'Available',
    desc: 'Summarizes stored leads by category, city, email coverage, and historical job runs.',
    items: ['Live SQLite aggregations', 'Search history inspection', 'Reopen past job results'],
  },
  {
    title: 'Safe spreadsheet exports',
    status: 'Available',
    desc: 'Downloads clean CSV snapshots or backend-generated styled Excel workbooks.',
    items: ['CWE-1236 formula-injection escaping', 'Export all or selected rows', 'Downloadable .xlsx artifacts'],
  },
];

export default function ServicesPage({ onLaunchWorkspace }) {
  return (
    <div className="max-w-5xl mx-auto py-14 sm:py-20 space-y-12 animate-fade-in">
      <header className="max-w-2xl space-y-3">
        <p className="text-xs font-medium text-slate-500 dark:text-[#94A3B8]">Services</p>
        <h1 className="text-3xl sm:text-4xl font-semibold tracking-[-0.03em]">
          Core capabilities in this workspace
        </h1>
        <p className="text-sm text-slate-600 dark:text-[#94A3B8] leading-relaxed">
          Everything listed below runs locally against your FastAPI backend and SQLite store. Optional cloud LLM adapters remain off by default.
        </p>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {SERVICES.map((svc) => (
          <article
            key={svc.title}
            className="p-5 rounded-xl border border-slate-200 dark:border-[#273449] bg-white dark:bg-[#111827] flex flex-col justify-between space-y-4"
          >
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-semibold">{svc.title}</h2>
                <span className="inline-flex items-center space-x-1 text-[10px] font-medium text-emerald-600 dark:text-emerald-400 shrink-0">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                  <span>{svc.status}</span>
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-[#94A3B8] leading-relaxed">{svc.desc}</p>
              <ul className="pt-2 space-y-1 text-[11px] text-slate-600 dark:text-slate-300 border-t border-slate-100 dark:border-[#273449]">
                {svc.items.map((item) => (
                  <li key={item}>· {item}</li>
                ))}
              </ul>
            </div>
          </article>
        ))}
      </div>

      <div className="pt-2">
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

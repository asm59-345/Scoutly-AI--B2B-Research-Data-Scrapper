import React from 'react';
import { ArrowRight } from 'lucide-react';

const STEPS = [
  {
    num: '01',
    title: 'Enter a target market',
    desc: 'Write a plain-English request or jump straight to the category dropdown.',
    sample: 'Find 25 dental clinics in New Delhi, Delhi, India',
  },
  {
    num: '02',
    title: 'Review parsed parameters',
    desc: 'Scoutly maps your text to the 11-vertical taxonomy and extracts city, state, country, and limit.',
    sample: 'Health & Medicine -> Dental Clinics | New Delhi, Delhi, India | Limit: 25',
  },
  {
    num: '03',
    title: 'Adjust scope & save presets',
    desc: 'Toggle individual subcategories, set browser mode, and optionally save reusable search presets.',
    sample: 'Headless: On | Subcategories: 1 selected',
  },
  {
    num: '04',
    title: 'Monitor live progress',
    desc: 'Follow real-time logs, elapsed runtime, and discovered rows. Cancel safely at any time.',
    sample: 'Status: Running -> Completed | Job ID persisted across browser refresh',
  },
  {
    num: '05',
    title: 'Qualify, tag & draft outreach',
    desc: 'Open any record drawer to inspect source details, add notes, pin priority leads, or copy a draft email.',
    sample: 'Score rubric: Website (30) + Phone (25) + Email (25) + Contact (20)',
  },
  {
    num: '06',
    title: 'Export clean lists',
    desc: 'Download filtered or selected leads as formula-safe CSV, or grab generated .xlsx workbooks from Settings.',
    sample: 'Scoutly_Saved_Leads.csv (CWE-1236 sanitized)',
  },
];

export default function HowItWorksPage({ onLaunchWorkspace }) {
  return (
    <div className="max-w-3xl mx-auto py-14 sm:py-20 space-y-12 animate-fade-in">
      <header className="space-y-3">
        <p className="text-xs font-medium text-slate-500 dark:text-[#94A3B8]">How it works</p>
        <h1 className="text-3xl sm:text-4xl font-semibold tracking-[-0.03em]">
          From search prompt to spreadsheet in six steps
        </h1>
        <p className="text-sm text-slate-600 dark:text-[#94A3B8] leading-relaxed">
          Every stage uses the real backend endpoints with clear status feedback and no hidden defaults.
        </p>
      </header>

      <ol className="border-l border-slate-200 dark:border-[#273449] ml-3 space-y-8">
        {STEPS.map((step) => (
          <li key={step.num} className="pl-6 relative space-y-2">
            <span className="absolute -left-[9px] top-1 w-4 h-4 rounded-full bg-white dark:bg-[#090D18] border border-slate-300 dark:border-[#273449] flex items-center justify-center font-mono text-[8px] text-slate-500">
              {step.num[1]}
            </span>
            <h2 className="text-sm font-semibold">{step.title}</h2>
            <p className="text-xs text-slate-500 dark:text-[#94A3B8] leading-relaxed">{step.desc}</p>
            <div className="px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#111827] border border-slate-200 dark:border-[#273449] font-mono text-[11px] text-slate-600 dark:text-slate-300">
              {step.sample}
            </div>
          </li>
        ))}
      </ol>

      <div className="pt-2">
        <button
          onClick={onLaunchWorkspace}
          className="px-5 py-2.5 rounded-lg bg-[#635BDB] dark:bg-[#7567F8] hover:bg-[#6655E8] text-white text-xs font-medium inline-flex items-center space-x-2 transition"
        >
          <span>Open workspace</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}

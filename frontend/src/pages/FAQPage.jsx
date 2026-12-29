import React, { useState } from 'react';
import { ChevronDown } from 'lucide-react';

const FAQS = [
  {
    q: 'Do I need an account to launch scraping jobs?',
    a: 'Yes — sign up or sign in with email right inside Scoutly AI to link scraping jobs, usage quotas, and your personal dashboard. Google, LinkedIn, and GitHub OAuth activate automatically when client IDs are configured on the backend.',
  },
  {
    q: 'How does Scoutly AI avoid fabricated or fake contact details?',
    a: 'Every record reflects extracted source fields only. If a business has no public website, phone, or email listed, that field stays blank. Completeness and ML conversion scores are calculated strictly from observed fields.',
  },
  {
    q: 'How does the Google Maps + SERP fallback work?',
    a: 'The async retrieval endpoint queries Google Maps/Places first and automatically falls back to configured authorized SERP APIs (Serper or Google CSE) when primary results are missing, blocked, or incomplete. Cross-verified conflicts are flagged rather than overwritten.',
  },
  {
    q: 'How do pricing plans and quotas work?',
    a: 'Starter is $0/month (100 leads, 15 jobs), Growth is $39/month billed annually ($49 monthly; 2,500 leads, 200 jobs), and Enterprise is $159/month annual ($199 monthly; 25,000 leads, 2,000 jobs). Signed-in users can switch plans directly on the Pricing page.',
  },
  {
    q: 'Are CSV and Excel exports safe to open?',
    a: 'Yes. Both client-side CSV exports and backend-generated styled .xlsx workbooks neutralize leading formula characters (=, +, -, @) to guard against spreadsheet formula injection (CWE-1236).',
  },
  {
    q: 'Why does Vercel only host the frontend?',
    a: 'Selenium/Chromium automation and persistent SQLite storage require a long-running container host (Docker, Cloud Run, Render, Railway, or Fly.io). Deploy the Vite frontend on Vercel and set VITE_API_BASE_URL to your backend container URL.',
  },
];

export default function FAQPage() {
  const [openIdx, setOpenIdx] = useState(0);

  return (
    <div className="max-w-3xl mx-auto py-14 sm:py-20 space-y-10 animate-fade-in">
      <header className="space-y-3">
        <p className="text-xs font-medium text-slate-500 dark:text-[#94A3B8]">Q&amp;A</p>
        <h1 className="text-3xl sm:text-4xl font-semibold tracking-[-0.03em]">
          Frequently asked questions
        </h1>
        <p className="text-base text-slate-600 dark:text-[#94A3B8]">
          Clear answers on auth, extraction workflows, security, pricing, and deployment.
        </p>
      </header>

      <div className="rounded-xl border border-slate-200 dark:border-[#273449] bg-white dark:bg-[#111827] divide-y divide-slate-200 dark:divide-[#273449]">
        {FAQS.map((item, idx) => {
          const isOpen = openIdx === idx;
          return (
            <div key={item.q}>
              <button
                onClick={() => setOpenIdx(isOpen ? -1 : idx)}
                className="w-full px-5 py-4 flex items-center justify-between gap-4 text-left text-sm font-semibold hover:bg-slate-50 dark:hover:bg-[#182235]/60 transition"
              >
                <span>{item.q}</span>
                <ChevronDown className={`w-4 h-4 text-slate-400 shrink-0 transition ${isOpen ? 'rotate-180' : ''}`} />
              </button>
              {isOpen && (
                <div className="px-5 pb-5 text-sm text-slate-600 dark:text-[#94A3B8] leading-relaxed">
                  {item.a}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

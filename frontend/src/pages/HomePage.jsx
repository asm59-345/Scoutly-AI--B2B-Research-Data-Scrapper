import React from 'react';
import { ArrowRight, Search, Globe, FileSpreadsheet, ShieldCheck, ArrowUpRight } from 'lucide-react';

const SAMPLE_ROWS = [
  { name: 'Example Auto Care', category: 'Auto Repair Shops', phone: '+91 522 000 0101', email: 'Listed on site', score: 75 },
  { name: 'City Motors Service', category: 'Auto Repair Shops', phone: '+91 522 000 0142', email: 'Not listed', score: 50 },
  { name: 'Indira Garage Works', category: 'Auto Repair Shops', phone: 'Not listed', email: 'Not listed', score: 25 },
];

export default function HomePage({ onLaunchWorkspace, onNavigate }) {
  return (
    <div className="max-w-5xl mx-auto py-14 sm:py-20 space-y-24 animate-fade-in">
      {/* Hero */}
      <section className="space-y-10">
        <div className="max-w-2xl space-y-5">
          <p className="text-xs font-medium text-slate-500 dark:text-[#94A3B8]">
            B2B Research &amp; Lead Intelligence
          </p>
          <h1 className="text-3xl sm:text-5xl font-semibold tracking-[-0.03em] leading-[1.12] text-[#0F172A] dark:text-[#F8FAFC]">
            Find local businesses and turn public details into clean lead lists.
          </h1>
          <p className="text-sm sm:text-base text-slate-600 dark:text-[#94A3B8] leading-relaxed max-w-xl">
            Describe a market in plain English or pick an industry and city. Scoutly AI collects listings, checks public contact pages, scores completeness, and exports spreadsheet-safe CSV and Excel files.
          </p>
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              onClick={onLaunchWorkspace}
              className="px-5 py-2.5 rounded-lg bg-[#0F172A] hover:bg-slate-800 text-white dark:bg-[#F8FAFC] dark:hover:bg-slate-200 dark:text-[#0F172A] text-sm font-medium inline-flex items-center space-x-2 transition"
            >
              <span>Open workspace</span>
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              onClick={() => onNavigate('how-it-works')}
              className="px-5 py-2.5 rounded-lg border border-slate-300 dark:border-[#273449] hover:bg-slate-100 dark:hover:bg-[#111827] text-sm font-medium transition"
            >
              How it works
            </button>
          </div>
        </div>

        {/* Clean product preview built with real UI chrome (labeled as illustrative sample) */}
        <div className="rounded-xl border border-slate-200 dark:border-[#273449] bg-white dark:bg-[#111827] overflow-hidden">
          <div className="px-4 py-2.5 border-b border-slate-200 dark:border-[#273449] bg-slate-50 dark:bg-[#090D18] flex items-center justify-between gap-4">
            <div className="flex items-center space-x-2 text-xs text-slate-500 dark:text-[#94A3B8] truncate">
              <Search className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate font-mono text-[11px]">Auto repair shops in Lucknow, Uttar Pradesh</span>
            </div>
            <span className="text-[11px] text-slate-400 shrink-0">Illustrative layout</span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-[#273449] text-[11px] font-medium text-slate-500 dark:text-[#94A3B8]">
                  <th className="py-2.5 px-4">Business</th>
                  <th className="py-2.5 px-4">Category</th>
                  <th className="py-2.5 px-4">Phone</th>
                  <th className="py-2.5 px-4">Public Email</th>
                  <th className="py-2.5 px-4 text-right">Completeness</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-[#273449]/60">
                {SAMPLE_ROWS.map((row) => (
                  <tr key={row.name} className="text-slate-700 dark:text-slate-200">
                    <td className="py-3 px-4 font-medium">{row.name}</td>
                    <td className="py-3 px-4 text-slate-500 dark:text-[#94A3B8]">{row.category}</td>
                    <td className="py-3 px-4 font-mono text-[11px] text-slate-500 dark:text-[#94A3B8]">{row.phone}</td>
                    <td className="py-3 px-4 text-slate-500 dark:text-[#94A3B8]">{row.email}</td>
                    <td className="py-3 px-4 text-right font-mono text-[11px]">{row.score}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Capabilities — clean 2x2 hairline grid */}
      <section className="space-y-6">
        <div className="space-y-1">
          <h2 className="text-xl font-semibold tracking-[-0.02em]">What Scoutly handles</h2>
          <p className="text-sm text-slate-500 dark:text-[#94A3B8]">Focused tools for repeatable market research without bloated dashboards.</p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 border border-slate-200 dark:border-[#273449] rounded-xl overflow-hidden bg-white dark:bg-[#111827] divide-y sm:divide-y-0 divide-slate-200 dark:divide-[#273449]">
          {[
            {
              icon: Search,
              title: 'Structured discovery',
              desc: 'Map natural-language prompts directly to 11 industry verticals and geographic targets before running a job.',
            },
            {
              icon: Globe,
              title: 'Public contact lookup',
              desc: 'Inspect company contact and about pages through SSRF-guarded, TLS-verified requests to capture emails and names.',
            },
            {
              icon: ShieldCheck,
              title: 'Source-backed records',
              desc: 'Every lead is scored transparently on website, phone, email, and contact presence. Missing fields stay blank.',
            },
            {
              icon: FileSpreadsheet,
              title: 'Clean exports & storage',
              desc: 'Save, filter, pin, tag, and export deduplicated leads to formula-safe CSV or styled Excel workbooks.',
            },
          ].map((item, idx) => (
            <div
              key={item.title}
              className={`p-6 space-y-2 ${idx < 2 ? 'sm:border-b sm:border-slate-200 sm:dark:border-[#273449]' : ''} ${idx % 2 === 0 ? 'sm:border-r sm:border-slate-200 sm:dark:border-[#273449]' : ''}`}
            >
              <item.icon className="w-4 h-4 text-slate-500 dark:text-[#94A3B8]" />
              <h3 className="text-sm font-semibold">{item.title}</h3>
              <p className="text-xs text-slate-500 dark:text-[#94A3B8] leading-relaxed">{item.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Workflow — calm numbered columns + visual pipeline infographic */}
      <section className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <h2 className="text-xl font-semibold tracking-[-0.02em]">How a run works</h2>
            <p className="text-sm text-slate-500 dark:text-[#94A3B8] mt-1">Four predictable steps from query to spreadsheet.</p>
          </div>
          <button
            onClick={() => onNavigate('how-it-works')}
            className="text-xs font-medium text-slate-600 dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-white inline-flex items-center space-x-1"
          >
            <span>Full walkthrough</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="rounded-xl overflow-hidden border border-slate-200 dark:border-[#273449] bg-white">
          <img src="/infographics/pipeline-flow.svg" alt="Scoutly AI end-to-end research pipeline" className="w-full h-auto block" />
        </div>

        <div className="rounded-xl overflow-hidden border border-slate-200 dark:border-[#273449]">
          <img src="/infographics/architecture-overview.svg" alt="Scoutly AI production architecture diagram" className="w-full h-auto block" />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 border-t border-slate-200 dark:border-[#273449] pt-6">
          {[
            { n: '01', title: 'Describe market', desc: 'Type a plain-English query or choose categories and city directly.' },
            { n: '02', title: 'Confirm scope', desc: 'Review mapped subcategories, city, result limit, and browser mode.' },
            { n: '03', title: 'Collect & enrich', desc: 'Track live logs and stop safely anytime if you already have enough leads.' },
            { n: '04', title: 'Review & export', desc: 'Filter saved records, add notes or tags, draft emails, and download CSV/XLSX.' },
          ].map((s) => (
            <div key={s.n} className="space-y-1.5">
              <span className="font-mono text-[11px] text-slate-400">{s.n}</span>
              <h3 className="text-sm font-semibold">{s.title}</h3>
              <p className="text-xs text-slate-500 dark:text-[#94A3B8] leading-relaxed">{s.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Restrained CTA */}
      <section className="rounded-xl border border-slate-200 dark:border-[#273449] bg-white dark:bg-[#111827] p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold">Start a research run</h2>
          <p className="text-xs text-slate-500 dark:text-[#94A3B8] mt-1">
            Connects directly to your local FastAPI engine and SQLite lead store.
          </p>
        </div>
        <button
          onClick={onLaunchWorkspace}
          className="px-5 py-2.5 rounded-lg bg-[#635BDB] dark:bg-[#7567F8] hover:bg-[#6655E8] text-white text-xs font-medium inline-flex items-center justify-center space-x-1.5 shrink-0 transition"
        >
          <span>Open workspace</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </section>
    </div>
  );
}

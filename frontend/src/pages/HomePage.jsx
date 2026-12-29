import React, { useState } from 'react';
import { ArrowRight, Search, ShieldCheck, FileSpreadsheet, Sparkles } from 'lucide-react';

export default function HomePage({ onLaunchWorkspace, onNavigate, onQuickSearch }) {
  const [quickQuery, setQuickQuery] = useState('');

  const handleQuickSubmit = (e) => {
    e.preventDefault();
    if (onQuickSearch && quickQuery.trim()) {
      onQuickSearch(quickQuery.trim());
    } else {
      onLaunchWorkspace();
    }
  };

  return (
    <div className="max-w-6xl mx-auto py-12 sm:py-20 space-y-24 animate-fade-in">
      {/* Split Hero: Clear in 3 seconds */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
        <div className="lg:col-span-6 space-y-6">
          <div className="inline-flex items-center space-x-2 text-xs font-medium text-[#5B50E6] dark:text-[#A59FF9]">
            <span className="w-1.5 h-1.5 rounded-full bg-[#5B50E6] dark:bg-[#8178F6]" />
            <span>B2B Lead Intelligence</span>
          </div>

          <h1 className="text-4xl sm:text-5xl font-semibold tracking-[-0.035em] leading-[1.08] text-[#111318] dark:text-[#F4F5F7]">
            Discover real businesses. Build clean lead lists in minutes.
          </h1>

          <p className="text-base text-[#555B66] dark:text-[#A1A7B3] leading-relaxed max-w-lg">
            Type a target market in plain English. Scoutly finds active listings, checks public contact pages, scores every lead, and exports clean spreadsheets.
          </p>

          {/* Interactive quick-start search bar */}
          <form
            onSubmit={handleQuickSubmit}
            className="flex flex-col sm:flex-row gap-2.5 p-1.5 rounded-2xl bg-white dark:bg-[#13161F] border border-black/10 dark:border-white/10 shadow-sm max-w-xl"
          >
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-[#868C98] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={quickQuery}
                onChange={(e) => setQuickQuery(e.target.value)}
                placeholder="e.g. Dental clinics in New Delhi"
                className="w-full pl-10 pr-3 py-2.5 bg-transparent text-sm focus:outline-none"
              />
            </div>
            <button
              type="submit"
              className="px-5 py-2.5 rounded-xl bg-[#111318] hover:bg-[#232732] dark:bg-[#F4F5F7] dark:hover:bg-white text-white dark:text-[#111318] text-sm font-medium inline-flex items-center justify-center space-x-2 shrink-0 transition"
            >
              <span>Search</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-[#6B7280] dark:text-[#9CA3AF]">
            <span>Try:</span>
            {[
              'Auto repair in Lucknow',
              'Software startups in Bengaluru',
              'Cafes in Mumbai',
            ].map((sample) => (
              <button
                key={sample}
                type="button"
                onClick={() => (onQuickSearch ? onQuickSearch(sample) : onLaunchWorkspace())}
                className="underline decoration-black/20 dark:decoration-white/20 underline-offset-4 hover:text-[#111318] dark:hover:text-white transition"
              >
                {sample}
              </button>
            ))}
          </div>
        </div>

        {/* High-res Editorial Hero Visual */}
        <div className="lg:col-span-6">
          <div className="rounded-3xl overflow-hidden border border-black/[0.08] dark:border-white/[0.08] bg-[#F1EFEA] dark:bg-[#13161F] shadow-[0_24px_60px_-24px_rgba(17,19,24,0.18)]">
            <img
              src="/images/hero-workspace.webp"
              alt="Scoutly AI clean business directory workspace preview"
              className="w-full h-auto block object-cover aspect-[4/3]"
              loading="eager"
            />
          </div>
        </div>
      </section>

      {/* Quiet Factual Trust Bar */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-6 border-y border-black/[0.08] dark:border-white/[0.08] py-7 text-sm">
        {[
          { label: '11 verticals', sub: 'Structured taxonomy' },
          { label: 'Zero invented data', sub: 'Missing fields stay blank' },
          { label: 'SSRF & TLS safe', sub: 'Guarded web enrichment' },
          { label: 'CSV & Excel ready', sub: 'Formula-injection protected' },
        ].map((stat) => (
          <div key={stat.label} className="space-y-0.5">
            <div className="font-semibold text-[#111318] dark:text-[#F4F5F7]">{stat.label}</div>
            <div className="text-xs text-[#6B7280] dark:text-[#9CA3AF]">{stat.sub}</div>
          </div>
        ))}
      </section>

      {/* Three Clear Pillars — Simple & Visual */}
      <section className="space-y-10">
        <div className="max-w-xl space-y-2">
          <h2 className="text-2xl sm:text-3xl font-semibold tracking-[-0.025em]">
            Everything you need. Nothing in your way.
          </h2>
          <p className="text-sm text-[#555B66] dark:text-[#A1A7B3]">
            No bloated dashboards — just fast discovery, verified signals, and exportable results.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {[
            {
              icon: Sparkles,
              title: 'Plain-English search',
              desc: 'Ask for businesses by type and city. Scoutly maps your request into verified categories and limits automatically.',
            },
            {
              icon: ShieldCheck,
              title: 'ML scoring & verification',
              desc: 'Every record gets a transparent completeness score and conversion estimate based strictly on found public data.',
            },
            {
              icon: FileSpreadsheet,
              title: 'Ready-to-use lists',
              desc: 'Pin top leads, draft outreach emails in one click, and download clean CSV or styled Excel workbooks.',
            },
          ].map((card) => (
            <div
              key={card.title}
              className="p-7 rounded-2xl bg-white dark:bg-[#13161F] border border-black/[0.08] dark:border-white/[0.08] space-y-4 hover:-translate-y-0.5 transition-transform duration-200"
            >
              <div className="w-10 h-10 rounded-xl bg-[#F1EFEA] dark:bg-[#1D212D] flex items-center justify-center text-[#5B50E6] dark:text-[#A59FF9]">
                <card.icon className="w-5 h-5" />
              </div>
              <h3 className="text-base font-semibold">{card.title}</h3>
              <p className="text-sm text-[#555B66] dark:text-[#A1A7B3] leading-relaxed">{card.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Editorial Workflow Showcase with Second High-Res Image */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
        <div className="lg:col-span-6 order-2 lg:order-1">
          <div className="rounded-3xl overflow-hidden border border-black/[0.08] dark:border-white/[0.08] bg-[#F1EFEA] dark:bg-[#13161F] shadow-[0_24px_60px_-24px_rgba(17,19,24,0.16)]">
            <img
              src="/images/workflow-scene.webp"
              alt="Clean business index cards and city map discovery"
              className="w-full h-auto block object-cover aspect-[4/3]"
              loading="lazy"
            />
          </div>
        </div>

        <div className="lg:col-span-6 order-1 lg:order-2 space-y-8">
          <div className="space-y-2">
            <p className="text-xs font-medium text-[#5B50E6] dark:text-[#A59FF9]">How it works</p>
            <h2 className="text-2xl sm:text-3xl font-semibold tracking-[-0.025em]">
              From idea to spreadsheet in three steps
            </h2>
          </div>

          <ol className="space-y-6">
            {[
              { n: '01', title: 'Describe your audience', desc: 'Pick a category and city—or let the AI agent parse your sentence into search filters.' },
              { n: '02', title: 'Verify & rank live', desc: 'Track progress as listings arrive, public contact pages are checked, and ML ranks each lead.' },
              { n: '03', title: 'Export & reach out', desc: 'Download clean CSV/XLSX files, keep notes in your personal dashboard, or copy tailored email drafts.' },
            ].map((step) => (
              <li key={step.n} className="flex items-start gap-4">
                <span className="font-mono text-xs font-semibold px-2.5 py-1 rounded-lg bg-[#F1EFEA] dark:bg-[#1D212D] text-[#5B50E6] dark:text-[#A59FF9] shrink-0">
                  {step.n}
                </span>
                <div className="space-y-1">
                  <h3 className="text-base font-semibold">{step.title}</h3>
                  <p className="text-sm text-[#555B66] dark:text-[#A1A7B3] leading-relaxed">{step.desc}</p>
                </div>
              </li>
            ))}
          </ol>

          <button
            onClick={() => onNavigate('how-it-works')}
            className="text-sm font-medium text-[#111318] dark:text-[#F4F5F7] underline underline-offset-4 decoration-black/25 dark:decoration-white/25 hover:decoration-[#5B50E6] inline-flex items-center space-x-1.5"
          >
            <span>See full system walkthrough</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </section>

      {/* Clean Visual Diagram Section */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold tracking-[-0.02em]">Under the hood</h2>
          <button
            onClick={() => onNavigate('faq')}
            className="text-xs font-medium text-[#6B7280] dark:text-[#9CA3AF] hover:text-[#111318] dark:hover:text-white"
          >
            Read Q&amp;A →
          </button>
        </div>
        <div className="rounded-2xl overflow-hidden border border-black/[0.08] dark:border-white/[0.08] bg-white">
          <img src="/infographics/pipeline-flow.svg" alt="Scoutly AI end-to-end research pipeline" className="w-full h-auto block" loading="lazy" />
        </div>
      </section>

      {/* Simple Closing CTA */}
      <section className="rounded-3xl bg-[#111318] dark:bg-[#13161F] border border-white/[0.08] text-white px-8 py-12 sm:px-14 sm:py-14 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
        <div className="space-y-2 max-w-lg">
          <h2 className="text-2xl sm:text-3xl font-semibold tracking-[-0.025em]">
            Start building better lead lists today.
          </h2>
          <p className="text-sm text-slate-300">
            Free locally with email sign-in, personal dashboards, and clean exports.
          </p>
        </div>
        <div className="flex flex-wrap gap-3 shrink-0">
          <button
            onClick={onLaunchWorkspace}
            className="px-6 py-3 rounded-xl bg-white text-[#111318] hover:bg-slate-100 text-sm font-medium inline-flex items-center space-x-2 transition"
          >
            <span>Open workspace</span>
            <ArrowRight className="w-4 h-4" />
          </button>
          <button
            onClick={() => onNavigate('pricing')}
            className="px-6 py-3 rounded-xl border border-white/20 hover:bg-white/10 text-white text-sm font-medium transition"
          >
            View pricing
          </button>
        </div>
      </section>
    </div>
  );
}

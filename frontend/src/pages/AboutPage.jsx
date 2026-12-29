import React from 'react';
import { ArrowRight, Check } from 'lucide-react';

export default function AboutPage({ onLaunchWorkspace }) {
  return (
    <div className="max-w-4xl mx-auto py-14 sm:py-20 space-y-16 animate-fade-in">
      <header className="space-y-4 max-w-2xl">
        <p className="text-xs font-medium text-[#5B50E6] dark:text-[#A59FF9]">About Scoutly AI</p>
        <h1 className="text-3xl sm:text-4xl font-semibold tracking-[-0.03em] leading-tight">
          Built for research you can actually trust.
        </h1>
        <p className="text-base text-[#555B66] dark:text-[#A1A7B3] leading-relaxed">
          Most lead tools sell stale lists or bury simple work behind cluttered dashboards. Scoutly keeps things clear: real source fields, transparent scoring, and fast spreadsheet exports.
        </p>
      </header>

      <div className="rounded-3xl overflow-hidden border border-black/[0.08] dark:border-white/[0.08] bg-[#F1EFEA] dark:bg-[#13161F]">
        <img
          src="/images/workflow-scene.webp"
          alt="Structured business research and map verification"
          className="w-full h-72 sm:h-80 object-cover block"
          loading="lazy"
        />
      </div>

      <section className="space-y-4">
        <h2 className="text-xl font-semibold tracking-[-0.02em]">Engineering standards</h2>
        <div className="rounded-2xl border border-black/[0.08] dark:border-white/[0.08] bg-white dark:bg-[#13161F] divide-y divide-black/[0.06] dark:divide-white/[0.06]">
          {[
            { label: 'Grounded data', value: 'Every record comes from retrieved sources. Missing phone numbers or emails stay blank.' },
            { label: 'SSRF & TLS safety', value: 'Website contact checks verify TLS certificates and block private, loopback, and metadata IPs.' },
            { label: 'Export protection', value: 'CSV and Excel exports escape leading formula characters (CWE-1236 defense).' },
            { label: 'Explainable scoring', value: 'Completeness scores and ML conversion predictions show the exact features contributing to each number.' },
          ].map((row) => (
            <div key={row.label} className="p-5 flex flex-col sm:flex-row sm:items-start gap-2 sm:gap-8 text-sm">
              <div className="w-44 shrink-0 font-semibold flex items-center space-x-2">
                <Check className="w-4 h-4 text-emerald-500 shrink-0" />
                <span>{row.label}</span>
              </div>
              <p className="text-[#555B66] dark:text-[#A1A7B3] leading-relaxed">{row.value}</p>
            </div>
          ))}
        </div>
      </section>

      <button
        onClick={onLaunchWorkspace}
        className="px-6 py-3 rounded-xl bg-[#111318] dark:bg-[#F4F5F7] text-white dark:text-[#111318] text-sm font-medium inline-flex items-center space-x-2 hover:opacity-90 transition"
      >
        <span>Open workspace</span>
        <ArrowRight className="w-4 h-4" />
      </button>
    </div>
  );
}

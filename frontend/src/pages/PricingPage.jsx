import React, { useState } from 'react';
import { Check, ArrowRight, CheckCircle2 } from 'lucide-react';
import { apiFetch } from '../api/client';

const PLANS = [
  {
    id: 'starter',
    name: 'Starter',
    monthly: 0,
    annual: 0,
    quota: '100 leads · 15 jobs',
    desc: 'For local self-hosted research and solo prospecting.',
    features: [
      'Natural-language intent parsing (11 verticals)',
      'Local SQLite lead store & deduplication',
      'Formula-safe CSV & Excel exports',
      'SSRF-safe website contact checks',
      'Deterministic ML conversion scoring',
    ],
  },
  {
    id: 'growth',
    name: 'Growth',
    monthly: 49,
    annual: 39,
    quota: '2,500 leads · 200 jobs',
    desc: 'For sales and agency teams running recurring market discovery.',
    featured: true,
    features: [
      'Everything in Starter',
      'Optional OpenAI / Gemini insight synthesis',
      'Authorized Places & SERP fallback APIs',
      'Proxy pool rotation & 403/429 quarantine',
      'Autonomous AI agent outreach drafts',
      'Saved search presets & bulk lead actions',
    ],
  },
  {
    id: 'enterprise',
    name: 'Enterprise',
    monthly: 199,
    annual: 159,
    quota: '25,000 leads · 2,000 jobs',
    desc: 'For organizations requiring dedicated infrastructure and compliance.',
    features: [
      'Everything in Growth',
      'Dedicated container cluster & managed Postgres',
      'Bearer / mTLS auth & audit trail exports',
      'Prometheus metrics & custom alert rules',
      'Custom SLA, retention & data governance',
    ],
  },
];

export default function PricingPage({ authUser, onRequireAuth, onPlanUpdated, onShowToast }) {
  const [annual, setAnnual] = useState(true);
  const [busyPlan, setBusyPlan] = useState('');

  const handleSelect = async (planId) => {
    const token = localStorage.getItem('scoutly_auth_token');
    if (!authUser || !token) {
      onRequireAuth?.();
      return;
    }
    setBusyPlan(planId);
    try {
      const res = await apiFetch('/api/v1/billing/select-plan', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: JSON.stringify({ plan_id: planId, billing_cycle: annual ? 'annual' : 'monthly' }),
      });
      onPlanUpdated?.(res.user);
      onShowToast?.(`Activated ${res.user.plan_name} plan (${res.billing_mode === 'stripe_ready' ? 'Stripe ready' : 'local quota active'})`);
    } catch (e) {
      onShowToast?.(e.message || 'Could not update plan', 'error');
    } finally {
      setBusyPlan('');
    }
  };

  return (
    <div className="max-w-5xl mx-auto py-14 sm:py-20 space-y-12 animate-fade-in">
      <header className="max-w-2xl space-y-3">
        <p className="text-xs font-medium text-slate-500 dark:text-[#94A3B8]">Pricing</p>
        <h1 className="text-3xl sm:text-4xl font-semibold tracking-[-0.03em]">
          Working plans with real quota tracking
        </h1>
        <p className="text-sm text-slate-600 dark:text-[#94A3B8] leading-relaxed">
          Select a plan while signed in to update your account quota immediately in SQLite (Stripe Checkout activates when <code>STRIPE_SECRET_KEY</code> is configured).
        </p>

        <div className="pt-2 inline-flex items-center p-1 rounded-lg border border-slate-200 dark:border-[#273449] bg-white dark:bg-[#111827] text-xs font-medium">
          <button
            onClick={() => setAnnual(false)}
            className={`px-3 py-1.5 rounded-md transition ${!annual ? 'bg-[#0F172A] text-white dark:bg-[#F8FAFC] dark:text-[#0F172A]' : 'text-slate-500'}`}
          >
            Monthly
          </button>
          <button
            onClick={() => setAnnual(true)}
            className={`px-3 py-1.5 rounded-md transition ${annual ? 'bg-[#0F172A] text-white dark:bg-[#F8FAFC] dark:text-[#0F172A]' : 'text-slate-500'}`}
          >
            Annual (save 20%)
          </button>
        </div>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-5 items-stretch">
        {PLANS.map((plan) => {
          const price = annual ? plan.annual : plan.monthly;
          const isCurrent = authUser?.plan_id === plan.id;
          return (
            <div
              key={plan.id}
              className={`rounded-xl p-6 flex flex-col justify-between space-y-6 border bg-white dark:bg-[#111827] ${
                isCurrent || plan.featured
                  ? 'border-[#635BDB] dark:border-[#7567F8]'
                  : 'border-slate-200 dark:border-[#273449]'
              }`}
            >
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-semibold">{plan.name}</h2>
                  {isCurrent ? (
                    <span className="inline-flex items-center space-x-1 text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Active</span>
                    </span>
                  ) : plan.featured ? (
                    <span className="text-[10px] font-medium px-2 py-0.5 rounded bg-indigo-50 dark:bg-[#182235] text-[#635BDB] dark:text-[#7567F8]">
                      Popular
                    </span>
                  ) : null}
                </div>

                <div className="flex items-baseline gap-1">
                  <span className="text-3xl font-semibold tracking-tight">${price}</span>
                  <span className="text-xs text-slate-500 dark:text-[#94A3B8]">
                    {price === 0 ? 'forever' : '/ mo'}
                  </span>
                </div>
                <div className="text-xs font-mono text-[#635BDB] dark:text-[#7567F8]">{plan.quota}</div>
                <p className="text-xs text-slate-500 dark:text-[#94A3B8] leading-relaxed">{plan.desc}</p>

                <ul className="pt-4 border-t border-slate-100 dark:border-[#273449] space-y-2.5 text-xs">
                  {plan.features.map((feat) => (
                    <li key={feat} className="flex items-start space-x-2">
                      <Check className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" />
                      <span className="text-slate-700 dark:text-slate-300">{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <button
                onClick={() => handleSelect(plan.id)}
                disabled={isCurrent || busyPlan === plan.id}
                className={`w-full py-2.5 rounded-lg text-xs font-medium inline-flex items-center justify-center space-x-1.5 transition disabled:opacity-60 ${
                  plan.featured && !isCurrent
                    ? 'bg-[#635BDB] dark:bg-[#7567F8] hover:bg-[#6655E8] text-white'
                    : 'border border-slate-300 dark:border-[#273449] hover:bg-slate-50 dark:hover:bg-[#182235]'
                }`}
              >
                <span>{isCurrent ? 'Current plan' : busyPlan === plan.id ? 'Activating...' : authUser ? `Switch to ${plan.name}` : `Sign in for ${plan.name}`}</span>
                {!isCurrent && <ArrowRight className="w-3.5 h-3.5" />}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}

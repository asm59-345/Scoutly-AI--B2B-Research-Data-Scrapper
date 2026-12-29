import React, { useState, useEffect } from 'react';
import {
  BarChart3,
  Users,
  Mail,
  Phone,
  ShieldCheck,
  RefreshCw,
  MapPin,
  Layers,
  Calendar,
  AlertTriangle,
} from 'lucide-react';
import { apiFetch } from '../api/client';

export default function AnalyticsPage({ onInspectJob }) {
  const [metrics, setMetrics] = useState(null);
  const [industryDist, setIndustryDist] = useState([]);
  const [locationDist, setLocationDist] = useState([]);
  const [searchHistory, setSearchHistory] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchAnalytics = async () => {
    setIsLoading(true);
    setError('');
    try {
      const [overview, ind, loc, hist] = await Promise.all([
        apiFetch('/api/v1/analytics/overview'),
        apiFetch('/api/v1/analytics/leads-by-industry'),
        apiFetch('/api/v1/analytics/leads-by-location'),
        apiFetch('/api/v1/search-history'),
      ]);
      setMetrics(overview);
      setIndustryDist(Array.isArray(ind) ? ind : []);
      setLocationDist(Array.isArray(loc) ? loc : []);
      setSearchHistory(Array.isArray(hist) ? hist : []);
    } catch (e) {
      setError(e.message || 'Unable to load analytics.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchAnalytics();
  }, []);

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 border-b border-slate-200 dark:border-[#273449] pb-4">
        <div>
          <div className="flex items-center space-x-2">
            <BarChart3 className="w-5 h-5 text-[#635BDB] dark:text-[#7567F8]" />
            <h1 className="text-xl font-bold">Analytics &amp; Run History</h1>
          </div>
          <p className="text-xs text-slate-500 dark:text-[#94A3B8] mt-0.5">
            Live aggregations computed from your SQLite database.
          </p>
        </div>

        <button
          onClick={fetchAnalytics}
          disabled={isLoading}
          className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-[#273449] bg-white dark:bg-[#111827] text-xs font-semibold hover:bg-slate-50 dark:hover:bg-[#182235] flex items-center space-x-1.5"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      {error && (
        <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-xs text-rose-700 dark:text-rose-300 flex items-center justify-between">
          <span className="flex items-center space-x-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </span>
          <button onClick={fetchAnalytics} className="underline font-semibold">Retry</button>
        </div>
      )}

      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          {
            label: 'Total Leads',
            val: metrics?.total_leads_discovered ?? (isLoading ? '—' : 0),
            sub: `${metrics?.total_searches_executed ?? 0} jobs executed`,
            icon: Users,
            color: 'text-[#635BDB] dark:text-[#7567F8]',
          },
          {
            label: 'Email Rate',
            val: metrics?.email_penetration_rate ?? '0.0%',
            sub: `${metrics?.leads_with_email ?? 0} emails found`,
            icon: Mail,
            color: 'text-emerald-600 dark:text-emerald-400',
          },
          {
            label: 'Phone Coverage',
            val: `${metrics?.leads_with_phone ?? 0}`,
            sub: 'Direct telephone lines',
            icon: Phone,
            color: 'text-sky-600 dark:text-sky-400',
          },
          {
            label: 'Decision Makers',
            val: metrics?.decision_maker_rate ?? '0.0%',
            sub: `${metrics?.leads_with_decision_maker ?? 0} executive names`,
            icon: ShieldCheck,
            color: 'text-amber-600 dark:text-amber-400',
          },
        ].map((card, i) => (
          <div key={i} className="p-5 rounded-2xl border border-slate-200 dark:border-[#273449] bg-white dark:bg-[#111827]">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">{card.label}</span>
              <card.icon className={`w-4 h-4 ${card.color}`} />
            </div>
            <div className={`text-2xl font-black mt-2 ${card.color}`}>{card.val}</div>
            <div className="text-[11px] text-slate-400 mt-0.5">{card.sub}</div>
          </div>
        ))}
      </div>

      {/* Distributions */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="p-6 rounded-2xl border border-slate-200 dark:border-[#273449] bg-white dark:bg-[#111827] space-y-4">
          <div className="flex items-center space-x-2 border-b border-slate-200 dark:border-[#273449] pb-3">
            <Layers className="w-4 h-4 text-[#635BDB] dark:text-[#7567F8]" />
            <h3 className="text-xs font-bold uppercase tracking-wider">Leads by Category</h3>
          </div>
          {industryDist.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-400">No category data yet.</div>
          ) : (
            <div className="space-y-3">
              {industryDist.map((item, idx) => {
                const max = industryDist[0]?.count || 1;
                const pct = Math.round((item.count / max) * 100);
                return (
                  <div key={idx} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="font-medium truncate max-w-[240px]">{item.category}</span>
                      <span className="font-mono text-slate-500">{item.count}</span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-[#182235] overflow-hidden">
                      <div className="h-full rounded-full bg-[#635BDB] dark:bg-[#7567F8]" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="p-6 rounded-2xl border border-slate-200 dark:border-[#273449] bg-white dark:bg-[#111827] space-y-4">
          <div className="flex items-center space-x-2 border-b border-slate-200 dark:border-[#273449] pb-3">
            <MapPin className="w-4 h-4 text-rose-500" />
            <h3 className="text-xs font-bold uppercase tracking-wider">Leads by City</h3>
          </div>
          {locationDist.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-400">No location data yet.</div>
          ) : (
            <div className="space-y-3">
              {locationDist.map((item, idx) => {
                const max = locationDist[0]?.count || 1;
                const pct = Math.round((item.count / max) * 100);
                return (
                  <div key={idx} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="font-medium truncate">{item.city}</span>
                      <span className="font-mono text-slate-500">{item.count}</span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-[#182235] overflow-hidden">
                      <div className="h-full rounded-full bg-rose-500 dark:bg-rose-400" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* History Table */}
      <div className="p-6 rounded-2xl border border-slate-200 dark:border-[#273449] bg-white dark:bg-[#111827] space-y-4">
        <div className="flex items-center space-x-2 border-b border-slate-200 dark:border-[#273449] pb-3">
          <Calendar className="w-4 h-4 text-[#635BDB] dark:text-[#7567F8]" />
          <h3 className="text-xs font-bold uppercase tracking-wider">Prospecting Run History</h3>
        </div>

        {searchHistory.length === 0 ? (
          <div className="p-6 text-center text-xs text-slate-400">No historical runs recorded yet.</div>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-[#273449]">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-slate-50 dark:bg-[#090D18] text-[10px] uppercase font-bold text-slate-500 tracking-wider border-b border-slate-200 dark:border-[#273449]">
                <tr>
                  <th className="p-3">Job ID</th>
                  <th className="p-3">Target Market</th>
                  <th className="p-3">Status</th>
                  <th className="p-3">Created</th>
                  {onInspectJob && <th className="p-3 text-right">Action</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-[#273449]/60">
                {searchHistory.map(job => (
                  <tr key={job.job_id} className="hover:bg-slate-50/80 dark:hover:bg-[#182235]/50">
                    <td className="p-3 font-mono font-semibold">{job.job_id}</td>
                    <td className="p-3 text-slate-600 dark:text-[#94A3B8]">
                      {job.city}{job.state ? `, ${job.state}` : ''}{job.country ? `, ${job.country}` : ''}
                    </td>
                    <td className="p-3">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase ${
                        job.status === 'Completed' ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400' :
                        job.status === 'Running' ? 'bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400' :
                        job.status === 'Failed' || job.status === 'Cancelled' ? 'bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400' :
                        'bg-slate-100 dark:bg-[#182235] text-slate-500'
                      }`}>
                        {job.status}
                      </span>
                    </td>
                    <td className="p-3 font-mono text-slate-400 text-[11px]">
                      {job.created_at ? new Date(job.created_at).toLocaleString() : '—'}
                    </td>
                    {onInspectJob && (
                      <td className="p-3 text-right">
                        <button
                          onClick={() => onInspectJob(job.job_id)}
                          className="px-2.5 py-1 rounded bg-slate-100 dark:bg-[#182235] hover:bg-indigo-50 dark:hover:bg-[#273449] text-[11px] font-medium"
                        >
                          Inspect
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

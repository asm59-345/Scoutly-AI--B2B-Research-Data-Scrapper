import React, { useState, useEffect } from 'react';
import { User, BarChart3, Layers, RefreshCw, LogOut } from 'lucide-react';
import { apiFetch } from '../api/client';

export default function DashboardPage({ authUser, onRequireAuth, onLogout, onInspectJob, onNavigate }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const load = async () => {
    const token = localStorage.getItem('scoutly_auth_token');
    if (!token) return;
    setLoading(true);
    setError('');
    try {
      const res = await apiFetch('/api/v1/dashboard/me', {
        headers: { Authorization: `Bearer ${token}` },
      });
      setData(res);
    } catch (e) {
      setError(e.message || 'Unable to load dashboard.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (authUser) load();
  }, [authUser]);

  if (!authUser) {
    return (
      <div className="max-w-xl mx-auto py-16 text-center space-y-4">
        <User className="w-8 h-8 mx-auto text-slate-400" />
        <h1 className="text-xl font-semibold">Sign in to view your dashboard</h1>
        <p className="text-sm text-slate-500 dark:text-[#94A3B8]">
          Track your personal scraping jobs, lead quota usage, and active plan tier.
        </p>
        <button
          onClick={onRequireAuth}
          className="px-5 py-2.5 rounded-lg bg-[#635BDB] dark:bg-[#7567F8] text-white text-sm font-medium"
        >
          Sign in / Sign up
        </button>
      </div>
    );
  }

  const u = data?.usage;

  return (
    <div className="max-w-5xl mx-auto space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 dark:border-[#273449] pb-4">
        <div>
          <h1 className="text-2xl font-semibold">{authUser.full_name || authUser.email}</h1>
          <p className="text-sm text-slate-500 dark:text-[#94A3B8]">
            Plan: <strong>{data?.user?.plan_name || authUser.plan_name}</strong> ({data?.user?.billing_cycle || 'annual'}) · {authUser.email}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={load} className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-[#273449] text-xs font-medium inline-flex items-center space-x-1">
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
          <button onClick={() => onNavigate('pricing')} className="px-3 py-1.5 rounded-lg bg-[#635BDB] dark:bg-[#7567F8] text-white text-xs font-medium">
            Manage plan
          </button>
          <button onClick={onLogout} className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-[#273449] text-xs font-medium inline-flex items-center space-x-1">
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign out</span>
          </button>
        </div>
      </div>

      {error && <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 text-xs text-rose-700 dark:text-rose-300">{error}</div>}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="p-5 rounded-xl border border-slate-200 dark:border-[#273449] bg-white dark:bg-[#111827]">
          <div className="text-xs font-medium text-slate-400">Your Jobs</div>
          <div className="text-2xl font-semibold mt-1">{u ? `${u.jobs_used} / ${u.job_quota}` : '—'}</div>
        </div>
        <div className="p-5 rounded-xl border border-slate-200 dark:border-[#273449] bg-white dark:bg-[#111827]">
          <div className="text-xs font-medium text-slate-400">Your Leads</div>
          <div className="text-2xl font-semibold mt-1">{u ? `${u.leads_used} / ${u.lead_quota}` : '—'}</div>
          <div className="mt-2 h-1.5 rounded-full bg-slate-100 dark:bg-[#182235] overflow-hidden">
            <div className="h-full bg-[#635BDB] dark:bg-[#7567F8]" style={{ width: `${u?.lead_quota_percent || 0}%` }} />
          </div>
        </div>
        <div className="p-5 rounded-xl border border-slate-200 dark:border-[#273449] bg-white dark:bg-[#111827]">
          <div className="text-xs font-medium text-slate-400">Workspace Total Leads</div>
          <div className="text-2xl font-semibold mt-1">{u?.workspace_total_leads ?? '—'}</div>
        </div>
      </div>

      <div className="p-5 rounded-xl border border-slate-200 dark:border-[#273449] bg-white dark:bg-[#111827] space-y-4">
        <div className="flex items-center space-x-2">
          <Layers className="w-4 h-4 text-slate-400" />
          <h2 className="text-sm font-semibold">Your Recent Scraping Jobs</h2>
        </div>

        {!data?.recent_jobs?.length ? (
          <div className="p-8 text-center text-sm text-slate-400">
            No personal jobs yet. Launch a search from the Workspace to populate your dashboard.
          </div>
        ) : (
          <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-[#273449]">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-slate-50 dark:bg-[#090D18] text-[11px] text-slate-500 border-b border-slate-200 dark:border-[#273449]">
                <tr>
                  <th className="p-3">Job ID</th>
                  <th className="p-3">Location</th>
                  <th className="p-3">Status</th>
                  <th className="p-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-[#273449]/60">
                {data.recent_jobs.map((j) => (
                  <tr key={j.job_id}>
                    <td className="p-3 font-mono font-semibold">{j.job_id}</td>
                    <td className="p-3 text-slate-500 dark:text-[#94A3B8]">{j.city}{j.state ? `, ${j.state}` : ''}</td>
                    <td className="p-3 uppercase text-[11px] font-semibold">{j.status}</td>
                    <td className="p-3 text-right">
                      <button onClick={() => onInspectJob(j.job_id)} className="text-[#635BDB] dark:text-[#7567F8] hover:underline font-medium">
                        Inspect
                      </button>
                    </td>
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

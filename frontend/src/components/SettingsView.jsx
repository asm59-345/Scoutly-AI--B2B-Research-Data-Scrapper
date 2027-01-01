import React, { useState, useEffect } from 'react';
import { Shield, RefreshCw, Sun, Moon, Monitor, FileSpreadsheet, Download } from 'lucide-react';
import { apiFetch, apiUrl, getApiBaseLabel } from '../api/client';

export default function SettingsView({
  themePref,
  onChangeTheme,
  systemHealth,
  onRefreshHealth,
  defaults,
  onSaveDefaults,
  onShowToast,
}) {
  const [exportsList, setExportsList] = useState([]);
  const [loadingExports, setLoadingExports] = useState(false);
  const [defaultLimit, setDefaultLimit] = useState(defaults.limit);
  const [defaultCity, setDefaultCity] = useState(defaults.city);

  const loadExports = async () => {
    setLoadingExports(true);
    try {
      const data = await apiFetch('/api/v1/exports');
      setExportsList(Array.isArray(data) ? data : []);
    } catch {
      setExportsList([]);
    } finally {
      setLoadingExports(false);
    }
  };

  useEffect(() => {
    loadExports();
  }, []);

  const isHealthy = systemHealth?.status === 'healthy';
  const dbOk = Boolean(systemHealth?.database && systemHealth.database.endsWith('_connected'));

  return (
    <div className="space-y-6 max-w-5xl mx-auto animate-fade-in">
      {/* System Health */}
      <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-[#273449] rounded-2xl p-6 space-y-4">
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-[#273449] pb-3">
          <div className="flex items-center space-x-2">
            <Shield className="w-4 h-4 text-[#635BDB] dark:text-[#7567F8]" />
            <h2 className="text-sm font-bold text-[#0F172A] dark:text-[#F8FAFC]">System Health Diagnostics</h2>
          </div>
          <button
            onClick={() => { onRefreshHealth(); loadExports(); }}
            className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-[#273449] text-xs font-semibold flex items-center space-x-1.5 hover:bg-slate-50 dark:hover:bg-[#182235]"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Check Status</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="p-4 rounded-xl bg-slate-50 dark:bg-[#182235] border border-slate-200 dark:border-[#273449]">
            <div className="text-[10px] font-bold uppercase text-slate-400">API Engine</div>
            <div className="text-base font-bold mt-1">{systemHealth?.service || 'Scoutly AI Engine'}</div>
            <div className={`text-xs font-mono mt-1 ${isHealthy ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-500'}`}>
              Status: {systemHealth?.status || 'checking...'} {systemHealth?.version ? `(v${systemHealth.version})` : ''}
            </div>
          </div>

          <div className="p-4 rounded-xl bg-slate-50 dark:bg-[#182235] border border-slate-200 dark:border-[#273449]">
            <div className="text-[10px] font-bold uppercase text-slate-400">Database Connectivity</div>
            <div className="text-base font-bold mt-1">
              {systemHealth?.database?.startsWith('postgresql') ? 'PostgreSQL' : systemHealth?.database?.startsWith('sqlite') ? 'SQLite' : 'Database'}
            </div>
            <div className={`text-xs font-mono mt-1 ${dbOk ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-500'}`}>
              Status: {systemHealth?.database || 'unreachable'}
              {systemHealth?.environment === 'production' && systemHealth?.storage_persistent === false ? ' (ephemeral!)' : ''}
            </div>
            <div className="text-[10px] text-slate-400 font-mono mt-2 truncate" title={getApiBaseLabel()}>
              API: {getApiBaseLabel()}
            </div>
          </div>
        </div>
      </div>

      {/* Appearance & Defaults */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-[#273449] rounded-2xl p-6 space-y-4">
          <h2 className="text-sm font-bold border-b border-slate-200 dark:border-[#273449] pb-3">Appearance</h2>
          <div className="grid grid-cols-3 gap-2">
            {[
              { id: 'dark', label: 'Dark', icon: Moon },
              { id: 'light', label: 'Light', icon: Sun },
              { id: 'system', label: 'System', icon: Monitor },
            ].map(opt => (
              <button
                key={opt.id}
                onClick={() => onChangeTheme(opt.id)}
                className={`py-2.5 px-3 rounded-xl border text-xs font-semibold flex items-center justify-center space-x-1.5 transition ${
                  themePref === opt.id
                    ? 'bg-indigo-50 dark:bg-[#182235] border-[#635BDB] dark:border-[#7567F8] text-[#635BDB] dark:text-[#7567F8]'
                    : 'border-slate-200 dark:border-[#273449] text-slate-600 dark:text-[#94A3B8]'
                }`}
              >
                <opt.icon className="w-3.5 h-3.5" />
                <span>{opt.label}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-[#273449] rounded-2xl p-6 space-y-4">
          <h2 className="text-sm font-bold border-b border-slate-200 dark:border-[#273449] pb-3">Default Prospecting Scope</h2>
          <div className="grid grid-cols-2 gap-3 text-xs">
            <div>
              <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">Default City</label>
              <input
                type="text"
                value={defaultCity}
                onChange={(e) => setDefaultCity(e.target.value)}
                className="w-full p-2 rounded-lg bg-slate-50 dark:bg-[#182235] border border-slate-200 dark:border-[#273449]"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">Default Limit</label>
              <input
                type="number"
                min="1"
                max="100"
                value={defaultLimit}
                onChange={(e) => setDefaultLimit(Math.max(1, Math.min(100, Number(e.target.value) || 20)))}
                className="w-full p-2 rounded-lg bg-slate-50 dark:bg-[#182235] border border-slate-200 dark:border-[#273449]"
              />
            </div>
          </div>
          <button
            onClick={() => {
              onSaveDefaults({ city: defaultCity.trim() || 'Lucknow', limit: defaultLimit });
              onShowToast('Workspace defaults saved');
            }}
            className="px-4 py-2 rounded-lg bg-[#635BDB] dark:bg-[#7567F8] hover:bg-[#6655E8] text-white text-xs font-semibold"
          >
            Save Defaults
          </button>
        </div>
      </div>

      {/* Generated Excel Workbooks */}
      <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-[#273449] rounded-2xl p-6 space-y-4">
        <div className="flex items-center space-x-2 border-b border-slate-200 dark:border-[#273449] pb-3">
          <FileSpreadsheet className="w-4 h-4 text-emerald-500" />
          <h2 className="text-sm font-bold">Excel Export Artifacts (.xlsx)</h2>
        </div>

        {loadingExports ? (
          <div className="text-xs text-slate-400">Checking generated files...</div>
        ) : exportsList.length === 0 ? (
          <div className="text-xs text-slate-400">No Excel workbooks generated yet.</div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-[#273449]/60">
            {exportsList.map(file => (
              <div key={file.filename} className="py-2.5 flex items-center justify-between gap-4 text-xs">
                <div className="min-w-0">
                  <div className="font-medium truncate">{file.filename}</div>
                  <div className="text-[11px] text-slate-400 font-mono">
                    {(file.size_bytes / 1024).toFixed(1)} kB · {new Date(file.modified_at).toLocaleString()}
                  </div>
                </div>
                <a
                  href={apiUrl(`/api/v1/exports/${encodeURIComponent(file.filename)}`)}
                  download={file.filename}
                  className="px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-[#182235] hover:bg-indigo-50 dark:hover:bg-[#273449] font-semibold flex items-center space-x-1 shrink-0"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download</span>
                </a>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Security Controls Summary */}
      <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-[#273449] rounded-2xl p-6 space-y-2.5">
        <h2 className="text-sm font-bold border-b border-slate-200 dark:border-[#273449] pb-3">Security &amp; Compliance Controls</h2>
        <ul className="text-xs text-slate-600 dark:text-[#94A3B8] space-y-1.5 list-disc pl-5">
          <li><strong>SSRF Guard:</strong> Website enrichment routes requests through <code>safe_requests_get</code> (TLS verified, private/loopback/metadata IPs blocked).</li>
          <li><strong>CWE-1236 Sanitization:</strong> Both CSV downloads and backend Excel exports neutralize leading formula symbols (<code>=</code>, <code>+</code>, <code>-</code>, <code>@</code>).</li>
          <li><strong>Evidence Grounding:</strong> Summaries and outreach templates avoid fabricated company metrics.</li>
        </ul>
      </div>
    </div>
  );
}

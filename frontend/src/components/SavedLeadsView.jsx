import React, { useState, useEffect, useMemo } from 'react';
import {
  Search,
  RefreshCw,
  Download,
  Bookmark,
  Trash2,
  Tag,
  ExternalLink,
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { apiFetch, exportLeadsToCsv, getInitials } from '../api/client';

const PAGE_SIZE = 15;

export default function SavedLeadsView({ onOpenLead, onShowToast, refreshSignal }) {
  const [leads, setLeads] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [pinnedOnly, setPinnedOnly] = useState(false);
  const [hasEmailOnly, setHasEmailOnly] = useState(false);
  const [sortBy, setSortBy] = useState('newest');
  const [page, setPage] = useState(1);
  const [selectedIds, setSelectedIds] = useState(new Set());
  const [tagPrompt, setTagPrompt] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busyBulk, setBusyBulk] = useState(false);

  const loadLeads = async () => {
    setLoading(true);
    setError('');
    try {
      const data = await apiFetch('/api/v1/leads/saved?limit=500');
      setLeads(Array.isArray(data) ? data : []);
      setSelectedIds(new Set());
    } catch (e) {
      setError(e.message || 'Unable to load saved leads.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadLeads();
  }, [refreshSignal]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = leads.filter(r => {
      if (pinnedOnly && !r.is_pinned) return false;
      if (hasEmailOnly && !(r['Contact Email'] || '').trim()) return false;
      if (!q) return true;
      return (
        (r['Firm Name'] || '').toLowerCase().includes(q) ||
        (r['Contact Email'] || '').toLowerCase().includes(q) ||
        (r['Contact Number'] || '').toLowerCase().includes(q) ||
        (r['Address'] || '').toLowerCase().includes(q) ||
        (r.category || '').toLowerCase().includes(q) ||
        (r.city || '').toLowerCase().includes(q) ||
        (r.tags || '').toLowerCase().includes(q)
      );
    });
    if (sortBy === 'score') {
      list.sort((a, b) => (b.confidence_score ?? 0) - (a.confidence_score ?? 0));
    } else if (sortBy === 'name') {
      list.sort((a, b) => (a['Firm Name'] || '').localeCompare(b['Firm Name'] || ''));
    } else {
      list.sort((a, b) => (b.is_pinned ? 1 : 0) - (a.is_pinned ? 1 : 0));
    }
    return list;
  }, [leads, search, pinnedOnly, hasEmailOnly, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageItems = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  useEffect(() => {
    setPage(1);
  }, [search, pinnedOnly, hasEmailOnly, sortBy]);

  const toggleSelect = (id) => {
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleSelectPage = () => {
    const allSelected = pageItems.length > 0 && pageItems.every(r => selectedIds.has(r.id));
    setSelectedIds(prev => {
      const next = new Set(prev);
      pageItems.forEach(r => {
        if (allSelected) next.delete(r.id);
        else next.add(r.id);
      });
      return next;
    });
  };

  const handleTogglePin = async (lead) => {
    try {
      const data = await apiFetch(`/api/v1/leads/${lead.id}/pin`, { method: 'POST' });
      setLeads(prev => prev.map(l => (l.id === lead.id ? { ...l, is_pinned: data.is_pinned } : l)));
      onShowToast(data.is_pinned ? 'Lead pinned' : 'Lead unpinned');
    } catch (e) {
      onShowToast(`Pin failed: ${e.message}`, 'error');
    }
  };

  const runBulkAction = async (action, tagValue = '') => {
    if (selectedIds.size === 0) return;
    if (action === 'tag' && !tagValue.trim()) {
      onShowToast('Enter a tag label first', 'error');
      return;
    }
    setBusyBulk(true);
    try {
      await apiFetch('/api/v1/leads/bulk-action', {
        method: 'POST',
        body: JSON.stringify({
          lead_ids: Array.from(selectedIds),
          action,
          tag_value: tagValue.trim(),
        }),
      });
      onShowToast(`Applied "${action}" to ${selectedIds.size} lead(s)`);
      setTagPrompt('');
      setConfirmDelete(false);
      await loadLeads();
    } catch (e) {
      onShowToast(`Bulk action failed: ${e.message}`, 'error');
    } finally {
      setBusyBulk(false);
    }
  };

  const handleExport = () => {
    const rows = selectedIds.size > 0 ? filtered.filter(r => selectedIds.has(r.id)) : filtered;
    const count = exportLeadsToCsv(rows, 'Scoutly_Saved_Leads');
    if (count > 0) onShowToast(`Exported ${count} lead(s) to CSV`);
  };

  return (
    <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-[#273449] rounded-2xl p-6 space-y-5 max-w-6xl mx-auto animate-fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 dark:border-[#273449] pb-4">
        <div>
          <h1 className="text-lg font-bold text-[#0F172A] dark:text-[#F8FAFC]">Saved Leads</h1>
          <p className="text-xs text-slate-500 dark:text-[#94A3B8] mt-0.5">
            {filtered.length} matching of {leads.length} persisted record(s)
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={loadLeads}
            className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-[#273449] text-xs font-semibold hover:bg-slate-50 dark:hover:bg-[#182235] flex items-center space-x-1.5"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
          <button
            onClick={handleExport}
            disabled={filtered.length === 0}
            className="px-3 py-1.5 rounded-lg bg-[#635BDB] dark:bg-[#7567F8] hover:bg-[#6655E8] disabled:opacity-50 text-white text-xs font-semibold flex items-center space-x-1.5"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV{selectedIds.size > 0 ? ` (${selectedIds.size})` : ''}</span>
          </button>
        </div>
      </div>

      {/* Filters Toolbar */}
      <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search firm, email, phone, category, city, or tag..."
            className="w-full pl-9 pr-3 py-2 rounded-lg bg-slate-50 dark:bg-[#182235] border border-slate-200 dark:border-[#273449] text-xs focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setPinnedOnly(!pinnedOnly)}
            className={`px-2.5 py-1.5 rounded-lg text-xs font-medium border flex items-center space-x-1 transition ${
              pinnedOnly
                ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-300 dark:border-amber-800 text-amber-700 dark:text-amber-300'
                : 'bg-slate-50 dark:bg-[#182235] border-slate-200 dark:border-[#273449] text-slate-600 dark:text-[#94A3B8]'
            }`}
          >
            <Bookmark className="w-3 h-3" />
            <span>Pinned</span>
          </button>

          <button
            onClick={() => setHasEmailOnly(!hasEmailOnly)}
            className={`px-2.5 py-1.5 rounded-lg text-xs font-medium border transition ${
              hasEmailOnly
                ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-300 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300'
                : 'bg-slate-50 dark:bg-[#182235] border-slate-200 dark:border-[#273449] text-slate-600 dark:text-[#94A3B8]'
            }`}
          >
            Has Email
          </button>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            aria-label="Sort saved leads"
            className="px-2.5 py-1.5 rounded-lg text-xs bg-slate-50 dark:bg-[#182235] border border-slate-200 dark:border-[#273449] focus:outline-none"
          >
            <option value="newest">Pinned &amp; Newest</option>
            <option value="score">Highest Score</option>
            <option value="name">Company Name</option>
          </select>
        </div>
      </div>

      {/* Bulk Action Bar */}
      {selectedIds.size > 0 && (
        <div className="p-3 rounded-xl bg-indigo-50/70 dark:bg-[#182235] border border-indigo-200 dark:border-[#273449] flex flex-wrap items-center justify-between gap-3 text-xs">
          <span className="font-semibold text-[#635BDB] dark:text-[#7567F8]">
            {selectedIds.size} selected
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <button
              disabled={busyBulk}
              onClick={() => runBulkAction('pin')}
              className="px-2.5 py-1 rounded-lg bg-white dark:bg-[#111827] border border-slate-200 dark:border-[#273449] font-medium"
            >
              Pin
            </button>
            <button
              disabled={busyBulk}
              onClick={() => runBulkAction('unpin')}
              className="px-2.5 py-1 rounded-lg bg-white dark:bg-[#111827] border border-slate-200 dark:border-[#273449] font-medium"
            >
              Unpin
            </button>
            <div className="flex items-center gap-1">
              <input
                type="text"
                value={tagPrompt}
                onChange={(e) => setTagPrompt(e.target.value)}
                placeholder="Tag..."
                className="w-24 px-2 py-1 rounded-lg bg-white dark:bg-[#111827] border border-slate-200 dark:border-[#273449] text-xs"
              />
              <button
                disabled={busyBulk || !tagPrompt.trim()}
                onClick={() => runBulkAction('tag', tagPrompt)}
                className="px-2.5 py-1 rounded-lg bg-[#635BDB] dark:bg-[#7567F8] text-white font-medium disabled:opacity-50 flex items-center space-x-1"
              >
                <Tag className="w-3 h-3" />
                <span>Add</span>
              </button>
            </div>
            <button
              disabled={busyBulk}
              onClick={() => setConfirmDelete(true)}
              className="px-2.5 py-1 rounded-lg bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-900 font-medium flex items-center space-x-1"
            >
              <Trash2 className="w-3 h-3" />
              <span>Delete</span>
            </button>
          </div>
        </div>
      )}

      {/* Delete Confirmation */}
      {confirmDelete && (
        <div className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
          <div className="flex items-center space-x-2 text-rose-700 dark:text-rose-300">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>Permanently delete {selectedIds.size} lead(s) from the database?</span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => setConfirmDelete(false)}
              className="px-3 py-1 rounded-lg border border-slate-300 dark:border-[#273449] bg-white dark:bg-[#111827] font-medium"
            >
              Cancel
            </button>
            <button
              disabled={busyBulk}
              onClick={() => runBulkAction('delete')}
              className="px-3 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-semibold"
            >
              Confirm Delete
            </button>
          </div>
        </div>
      )}

      {/* Error State */}
      {error && (
        <div className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-xs text-rose-700 dark:text-rose-300 flex items-center justify-between">
          <span>{error}</span>
          <button onClick={loadLeads} className="underline font-semibold">Retry</button>
        </div>
      )}

      {/* Table */}
      {loading ? (
        <div className="space-y-2 py-4">
          {[...Array(5)].map((_, i) => (
            <div key={i} className="h-10 rounded-lg bg-slate-100 dark:bg-[#182235] animate-pulse" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="p-12 text-center text-xs text-slate-400 border border-dashed border-slate-200 dark:border-[#273449] rounded-xl">
          No saved leads match your current filters.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-[#273449]">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-slate-50 dark:bg-[#090D18] text-[10px] uppercase font-bold text-slate-500 tracking-wider border-b border-slate-200 dark:border-[#273449]">
              <tr>
                <th className="p-3 w-8">
                  <input
                    type="checkbox"
                    aria-label="Select page"
                    checked={pageItems.length > 0 && pageItems.every(r => selectedIds.has(r.id))}
                    onChange={toggleSelectPage}
                    className="w-3.5 h-3.5 rounded text-[#635BDB]"
                  />
                </th>
                <th className="p-3">Company</th>
                <th className="p-3">Score</th>
                <th className="p-3">Phone</th>
                <th className="p-3">Email</th>
                <th className="p-3">Tags</th>
                <th className="p-3">Website</th>
                <th className="p-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-[#273449]/60">
              {pageItems.map(r => {
                const score = r.confidence_score ?? 0;
                const isSelected = selectedIds.has(r.id);
                return (
                  <tr
                    key={r.id}
                    className={isSelected ? 'bg-indigo-50/50 dark:bg-[#182235]' : 'hover:bg-slate-50/80 dark:hover:bg-[#182235]/50'}
                  >
                    <td className="p-3">
                      <input
                        type="checkbox"
                        aria-label={`Select ${r['Firm Name']}`}
                        checked={isSelected}
                        onChange={() => toggleSelect(r.id)}
                        className="w-3.5 h-3.5 rounded text-[#635BDB]"
                      />
                    </td>
                    <td className="p-3 font-medium max-w-[220px]">
                      <div className="flex items-center space-x-2.5">
                        <div className="w-6 h-6 rounded-md bg-slate-100 dark:bg-[#182235] text-[10px] font-bold text-slate-600 dark:text-[#94A3B8] flex items-center justify-center shrink-0">
                          {getInitials(r['Firm Name'])}
                        </div>
                        <span className="truncate">{r['Firm Name']}</span>
                      </div>
                    </td>
                    <td className="p-3">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                        score >= 75
                          ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400'
                          : score >= 50
                          ? 'bg-indigo-50 dark:bg-indigo-950/60 text-[#635BDB] dark:text-[#7567F8]'
                          : 'bg-slate-100 dark:bg-[#182235] text-slate-500'
                      }`}>
                        {score}%
                      </span>
                    </td>
                    <td className="p-3 font-mono text-slate-600 dark:text-[#94A3B8] whitespace-nowrap">{r['Contact Number'] || '—'}</td>
                    <td className="p-3 font-mono text-[#635BDB] dark:text-[#7567F8] truncate max-w-[160px]">{r['Contact Email'] || '—'}</td>
                    <td className="p-3 text-[11px] text-slate-500 dark:text-[#94A3B8] truncate max-w-[120px]">{r.tags || '—'}</td>
                    <td className="p-3">
                      {r['Website URL'] ? (
                        <a
                          href={r['Website URL']}
                          target="_blank"
                          rel="noreferrer"
                          className="text-[#635BDB] dark:text-[#7567F8] hover:underline inline-flex items-center space-x-1"
                        >
                          <span>Visit</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      ) : '—'}
                    </td>
                    <td className="p-3 text-right whitespace-nowrap space-x-1">
                      <button
                        onClick={() => handleTogglePin(r)}
                        title={r.is_pinned ? 'Unpin' : 'Pin'}
                        className={`p-1 rounded hover:bg-slate-100 dark:hover:bg-[#273449] ${r.is_pinned ? 'text-amber-500' : 'text-slate-400'}`}
                      >
                        <Bookmark className="w-3.5 h-3.5" fill={r.is_pinned ? 'currentColor' : 'none'} />
                      </button>
                      <button
                        onClick={() => onOpenLead(r)}
                        className="px-2 py-1 rounded bg-slate-100 dark:bg-[#182235] hover:bg-indigo-50 dark:hover:bg-[#273449] text-[11px] font-medium"
                      >
                        Details
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between text-xs text-slate-500 dark:text-[#94A3B8]">
          <span>Page {safePage} of {totalPages}</span>
          <div className="flex items-center space-x-1">
            <button
              disabled={safePage <= 1}
              onClick={() => setPage(p => Math.max(1, p - 1))}
              className="p-1.5 rounded-lg border border-slate-200 dark:border-[#273449] disabled:opacity-40"
              aria-label="Previous page"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              disabled={safePage >= totalPages}
              onClick={() => setPage(p => Math.min(totalPages, p + 1))}
              className="p-1.5 rounded-lg border border-slate-200 dark:border-[#273449] disabled:opacity-40"
              aria-label="Next page"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

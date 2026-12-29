import React, { useState, useEffect } from 'react';
import {
  Phone,
  Mail,
  User,
  MapPin,
  Globe,
  ExternalLink,
  Sparkles,
  Send,
  Tag,
  Copy,
  Check,
  X,
  RefreshCw,
  Bookmark,
} from 'lucide-react';
import { apiFetch, formatLeadSummary, getInitials } from '../api/client';

export default function LeadDrawer({ lead, onClose, onShowToast, onLeadUpdated }) {
  const [activeTab, setActiveTab] = useState('overview');
  const [summary, setSummary] = useState(null);
  const [isSummarizing, setIsSummarizing] = useState(false);
  const [notes, setNotes] = useState('');
  const [tags, setTags] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [outreachType, setOutreachType] = useState('partnership');
  const [outreachDraft, setOutreachDraft] = useState(null);
  const [isDrafting, setIsDrafting] = useState(false);
  const [isPinning, setIsPinning] = useState(false);

  useEffect(() => {
    if (!lead) return;
    setActiveTab('overview');
    setSummary(null);
    setOutreachDraft(null);
    setNotes(lead.notes || '');
    setTags(lead.tags || '');
  }, [lead]);

  if (!lead) return null;

  const score = lead.confidence_score ?? 0;

  const handleSummarize = async () => {
    setIsSummarizing(true);
    try {
      const data = await apiFetch('/api/v1/leads/summarize', {
        method: 'POST',
        body: JSON.stringify({
          firm_name: lead['Firm Name'],
          website_url: lead['Website URL'] || '',
          address: lead['Address'] || '',
          category: lead.category || '',
          snippets: [lead['Contact Person Name'] ? `Key Personnel: ${lead['Contact Person Name']}` : ''],
        }),
      });
      setSummary(data);
    } catch (e) {
      onShowToast(`Summary failed: ${e.message}`, 'error');
    } finally {
      setIsSummarizing(false);
    }
  };

  const handleDraftOutreach = async (type = outreachType) => {
    setOutreachType(type);
    setIsDrafting(true);
    try {
      const data = await apiFetch('/api/v1/leads/draft-outreach', {
        method: 'POST',
        body: JSON.stringify({
          firm_name: lead['Firm Name'],
          contact_person: lead['Contact Person Name'] || '',
          category: lead.category || '',
          website_url: lead['Website URL'] || '',
          pitch_type: type,
        }),
      });
      setOutreachDraft(data);
    } catch (e) {
      onShowToast(`Draft failed: ${e.message}`, 'error');
    } finally {
      setIsDrafting(false);
    }
  };

  const handleSaveNotes = async () => {
    setIsSaving(true);
    try {
      if (lead.id) {
        await apiFetch(`/api/v1/leads/${lead.id}/notes`, {
          method: 'PUT',
          body: JSON.stringify({ notes, tags }),
        });
        onLeadUpdated?.({ ...lead, notes, tags });
        onShowToast('Lead notes saved to database');
      } else {
        onLeadUpdated?.({ ...lead, notes, tags });
        onShowToast('Notes saved in current session');
      }
    } catch (e) {
      onShowToast(`Could not save notes: ${e.message}`, 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const handleTogglePin = async () => {
    if (!lead.id) return;
    setIsPinning(true);
    try {
      const data = await apiFetch(`/api/v1/leads/${lead.id}/pin`, { method: 'POST' });
      onLeadUpdated?.({ ...lead, is_pinned: data.is_pinned });
      onShowToast(data.is_pinned ? 'Lead pinned' : 'Lead unpinned');
    } catch (e) {
      onShowToast(`Pin failed: ${e.message}`, 'error');
    } finally {
      setIsPinning(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-sm flex justify-end"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`Details for ${lead['Firm Name']}`}
    >
      <div
        className="w-full max-w-xl bg-white dark:bg-[#111827] border-l border-slate-200 dark:border-[#273449] p-6 shadow-2xl flex flex-col justify-between overflow-y-auto space-y-6 animate-fade-in"
        onClick={(e) => e.stopPropagation()}
      >
        <div>
          {/* Header */}
          <div className="flex items-start justify-between pb-4 border-b border-slate-200 dark:border-[#273449]">
            <div className="flex items-center space-x-3 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-indigo-50 dark:bg-[#182235] text-[#635BDB] dark:text-[#7567F8] font-bold text-xs flex items-center justify-center shrink-0">
                {getInitials(lead['Firm Name'])}
              </div>
              <div className="min-w-0">
                <h3 className="text-base font-bold text-[#0F172A] dark:text-[#F8FAFC] truncate">
                  {lead['Firm Name']}
                </h3>
                <div className="flex items-center space-x-2 mt-0.5 text-[11px]">
                  <span className="font-semibold text-[#635BDB] dark:text-[#7567F8]">{score}% Score</span>
                  <span className="text-slate-400">·</span>
                  <span className="text-slate-500 dark:text-[#94A3B8] capitalize">
                    {(lead.verification_status || 'unverified').replace(/_/g, ' ')}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex items-center space-x-1 shrink-0">
              {lead.id && (
                <button
                  onClick={handleTogglePin}
                  disabled={isPinning}
                  title={lead.is_pinned ? 'Unpin lead' : 'Pin lead'}
                  className={`p-1.5 rounded-lg transition ${
                    lead.is_pinned
                      ? 'text-amber-500 bg-amber-50 dark:bg-amber-950/40'
                      : 'text-slate-400 hover:bg-slate-100 dark:hover:bg-[#182235]'
                  }`}
                >
                  <Bookmark className="w-4 h-4" fill={lead.is_pinned ? 'currentColor' : 'none'} />
                </button>
              )}
              <button
                onClick={onClose}
                aria-label="Close drawer"
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Tabs */}
          <div className="flex border-b border-slate-200 dark:border-[#273449] mt-4 space-x-5 text-xs font-semibold">
            {[
              { id: 'overview', label: 'Overview' },
              { id: 'outreach', label: 'Outreach', icon: Send },
              { id: 'notes', label: 'Notes & Tags', icon: Tag },
            ].map(tab => (
              <button
                key={tab.id}
                onClick={() => {
                  setActiveTab(tab.id);
                  if (tab.id === 'outreach' && !outreachDraft) handleDraftOutreach();
                }}
                className={`pb-2.5 flex items-center space-x-1.5 border-b-2 transition ${
                  activeTab === tab.id
                    ? 'border-[#635BDB] dark:border-[#7567F8] text-[#635BDB] dark:text-[#7567F8]'
                    : 'border-transparent text-slate-500 dark:text-[#94A3B8] hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {tab.icon && <tab.icon className="w-3.5 h-3.5" />}
                <span>{tab.label}</span>
              </button>
            ))}
          </div>

          {/* Overview Tab */}
          {activeTab === 'overview' && (
            <div className="mt-5 space-y-5">
              <div className="p-4 bg-[#F1F5F9] dark:bg-[#182235] rounded-xl space-y-2.5 text-xs">
                <div className="flex items-center space-x-2.5">
                  <Phone className="w-3.5 h-3.5 text-[#635BDB] dark:text-[#7567F8] shrink-0" />
                  {lead['Contact Number'] ? (
                    <a href={`tel:${lead['Contact Number']}`} className="font-mono hover:underline">
                      {lead['Contact Number']}
                    </a>
                  ) : (
                    <span className="text-slate-400">No telephone listed</span>
                  )}
                </div>
                <div className="flex items-center space-x-2.5">
                  <Mail className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                  {lead['Contact Email'] ? (
                    <a href={`mailto:${lead['Contact Email']}`} className="font-mono text-[#635BDB] dark:text-[#7567F8] hover:underline truncate">
                      {lead['Contact Email']}
                    </a>
                  ) : (
                    <span className="text-slate-400">No public email indexed</span>
                  )}
                </div>
                <div className="flex items-center space-x-2.5">
                  <User className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span>{lead['Contact Person Name'] || 'Decision maker unconfirmed'}</span>
                </div>
                <div className="flex items-start space-x-2.5">
                  <MapPin className="w-3.5 h-3.5 text-rose-500 shrink-0 mt-0.5" />
                  <span>{lead['Address'] || 'Address unlisted'}</span>
                </div>
                {lead['Website URL'] && (
                  <div className="flex items-center space-x-2.5 pt-2 border-t border-slate-200 dark:border-[#273449]">
                    <Globe className="w-3.5 h-3.5 text-sky-500 shrink-0" />
                    <a
                      href={lead['Website URL']}
                      target="_blank"
                      rel="noreferrer"
                      className="text-[#635BDB] dark:text-[#7567F8] hover:underline flex items-center space-x-1 truncate"
                    >
                      <span className="truncate">{lead['Website URL']}</span>
                      <ExternalLink className="w-3 h-3 shrink-0" />
                    </a>
                  </div>
                )}
              </div>

              {(lead.category || lead.city) && (
                <div className="flex flex-wrap gap-2 text-[11px]">
                  {lead.category && (
                    <span className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-[#182235] text-slate-600 dark:text-[#94A3B8]">
                      Category: <strong className="text-[#0F172A] dark:text-white">{lead.category}</strong>
                    </span>
                  )}
                  {lead.city && (
                    <span className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-[#182235] text-slate-600 dark:text-[#94A3B8]">
                      City: <strong className="text-[#0F172A] dark:text-white">{lead.city}</strong>
                    </span>
                  )}
                </div>
              )}

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-[#94A3B8]">
                    Grounded Profile Summary
                  </span>
                  <button
                    onClick={handleSummarize}
                    disabled={isSummarizing}
                    className="text-xs text-[#635BDB] dark:text-[#7567F8] font-semibold hover:underline flex items-center space-x-1"
                  >
                    <Sparkles className="w-3 h-3" />
                    <span>{isSummarizing ? 'Generating...' : 'Generate Summary'}</span>
                  </button>
                </div>
                {summary ? (
                  <div className="p-3.5 bg-indigo-50/50 dark:bg-[#182235] border border-indigo-200 dark:border-[#273449] rounded-xl text-xs leading-relaxed">
                    {summary.summary}
                  </div>
                ) : (
                  <div className="p-3.5 bg-slate-50 dark:bg-[#182235]/50 border border-slate-200 dark:border-[#273449] rounded-xl text-xs text-slate-400">
                    Click &ldquo;Generate Summary&rdquo; to compile an evidence-only overview from available fields.
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Outreach Tab */}
          {activeTab === 'outreach' && (
            <div className="mt-5 space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-semibold text-slate-500 dark:text-[#94A3B8]">Style:</span>
                {['partnership', 'sales', 'introduction'].map(t => (
                  <button
                    key={t}
                    onClick={() => handleDraftOutreach(t)}
                    className={`px-3 py-1 rounded-lg text-xs font-medium capitalize transition ${
                      outreachType === t
                        ? 'bg-[#635BDB] dark:bg-[#7567F8] text-white'
                        : 'bg-slate-100 dark:bg-[#182235] text-slate-600 dark:text-[#94A3B8]'
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>

              {isDrafting ? (
                <div className="p-8 text-center text-xs text-slate-400">
                  <RefreshCw className="w-4 h-4 animate-spin mx-auto mb-2 text-[#7567F8]" />
                  Composing draft...
                </div>
              ) : outreachDraft ? (
                <div className="space-y-3">
                  <div>
                    <label className="block text-[10px] uppercase font-bold text-slate-400 mb-1">Subject</label>
                    <div className="p-2.5 bg-slate-50 dark:bg-[#182235] border border-slate-200 dark:border-[#273449] rounded-lg text-xs font-medium flex items-center justify-between gap-2">
                      <span className="truncate">{outreachDraft.subject}</span>
                      <button
                        onClick={() => { navigator.clipboard.writeText(outreachDraft.subject); onShowToast('Subject copied'); }}
                        className="text-slate-400 hover:text-slate-700 dark:hover:text-white shrink-0"
                        aria-label="Copy subject"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  <div>
                    <label className="block text-[10px] uppercase font-bold text-slate-400 mb-1">Body</label>
                    <textarea
                      rows={8}
                      value={outreachDraft.body}
                      readOnly
                      className="w-full p-3 bg-slate-50 dark:bg-[#182235] border border-slate-200 dark:border-[#273449] rounded-xl text-xs focus:outline-none"
                    />
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => {
                        navigator.clipboard.writeText(`${outreachDraft.subject}\n\n${outreachDraft.body}`);
                        onShowToast('Outreach pitch copied');
                      }}
                      className="flex-1 py-2 bg-[#635BDB] dark:bg-[#7567F8] hover:bg-[#6655E8] text-white rounded-lg text-xs font-semibold flex items-center justify-center space-x-1.5"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copy Pitch</span>
                    </button>
                    {lead['Contact Email'] && (
                      <a
                        href={`mailto:${lead['Contact Email']}?subject=${encodeURIComponent(outreachDraft.subject)}&body=${encodeURIComponent(outreachDraft.body)}`}
                        className="px-4 py-2 bg-slate-100 dark:bg-[#182235] rounded-lg text-xs font-semibold flex items-center space-x-1.5"
                      >
                        <Send className="w-3.5 h-3.5" />
                        <span>Open Mail</span>
                      </a>
                    )}
                  </div>
                </div>
              ) : null}
            </div>
          )}

          {/* Notes Tab */}
          {activeTab === 'notes' && (
            <div className="mt-5 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-[#94A3B8] mb-1">
                  Tags (comma separated)
                </label>
                <input
                  type="text"
                  value={tags}
                  onChange={(e) => setTags(e.target.value)}
                  placeholder="Hot Prospect, Follow-up, Enterprise"
                  className="w-full p-2.5 bg-slate-50 dark:bg-[#182235] border border-slate-200 dark:border-[#273449] rounded-lg text-xs focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-[#94A3B8] mb-1">
                  Research Notes
                </label>
                <textarea
                  rows={5}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Observations, call notes, or qualification context..."
                  className="w-full p-3 bg-slate-50 dark:bg-[#182235] border border-slate-200 dark:border-[#273449] rounded-xl text-xs focus:outline-none"
                />
              </div>
              <button
                onClick={handleSaveNotes}
                disabled={isSaving}
                className="w-full py-2.5 bg-[#635BDB] dark:bg-[#7567F8] hover:bg-[#6655E8] disabled:opacity-50 text-white rounded-lg text-xs font-semibold flex items-center justify-center space-x-1.5"
              >
                <Check className="w-3.5 h-3.5" />
                <span>{isSaving ? 'Saving...' : lead.id ? 'Save Notes & Tags' : 'Save to Session'}</span>
              </button>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="pt-4 border-t border-slate-200 dark:border-[#273449] flex items-center justify-between">
          <button
            onClick={() => { navigator.clipboard.writeText(formatLeadSummary(lead)); onShowToast('Lead summary copied'); }}
            className="px-4 py-2 bg-slate-100 dark:bg-[#182235] hover:bg-slate-200 dark:hover:bg-[#273449] rounded-xl text-xs font-semibold flex items-center space-x-1.5"
          >
            <Copy className="w-3.5 h-3.5" />
            <span>Copy Summary</span>
          </button>
          <button
            onClick={onClose}
            className="px-5 py-2 bg-[#0F172A] text-white dark:bg-[#F8FAFC] dark:text-[#0F172A] rounded-xl text-xs font-semibold"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}

import React, { useState, useEffect, useMemo } from 'react';
import {
  Search,
  Terminal,
  Bookmark,
  BarChart3,
  Settings,
  Home,
  Sun,
  Moon,
  Info,
  Layers,
  HelpCircle,
} from 'lucide-react';

export default function CommandPalette({ isOpen, onClose, onNavigate, onToggleTheme, isDark }) {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);

  const actions = useMemo(
    () => [
      { id: 'workspace', label: 'Prospecting Workspace', group: 'Workspace', icon: Search, run: () => onNavigate('workspace') },
      { id: 'live', label: 'Live Engine Stream', group: 'Workspace', icon: Terminal, run: () => onNavigate('live') },
      { id: 'saved', label: 'Saved Leads Store', group: 'Workspace', icon: Bookmark, run: () => onNavigate('saved') },
      { id: 'analytics', label: 'Analytics & History', group: 'Workspace', icon: BarChart3, run: () => onNavigate('analytics') },
      { id: 'settings', label: 'Settings & System Health', group: 'Workspace', icon: Settings, run: () => onNavigate('settings') },
      { id: 'home', label: 'Public Home Page', group: 'Pages', icon: Home, run: () => onNavigate('home') },
      { id: 'about', label: 'About Scoutly AI', group: 'Pages', icon: Info, run: () => onNavigate('about') },
      { id: 'services', label: 'Services Overview', group: 'Pages', icon: Layers, run: () => onNavigate('services') },
      { id: 'how-it-works', label: 'How It Works Guide', group: 'Pages', icon: HelpCircle, run: () => onNavigate('how-it-works') },
      { id: 'pricing', label: 'Pricing Plans', group: 'Pages', icon: Layers, run: () => onNavigate('pricing') },
      { id: 'reviews', label: 'Reviews & Feedback', group: 'Pages', icon: Info, run: () => onNavigate('reviews') },
      { id: 'theme', label: `Switch to ${isDark ? 'Light' : 'Dark'} Mode`, group: 'Preferences', icon: isDark ? Sun : Moon, run: onToggleTheme },
    ],
    [isDark, onNavigate, onToggleTheme]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return actions;
    return actions.filter(a => a.label.toLowerCase().includes(q) || a.group.toLowerCase().includes(q));
  }, [actions, query]);

  useEffect(() => {
    if (isOpen) {
      setQuery('');
      setActiveIndex(0);
    }
  }, [isOpen]);

  useEffect(() => {
    if (activeIndex >= filtered.length) setActiveIndex(0);
  }, [filtered.length, activeIndex]);

  if (!isOpen) return null;

  const handleKeyDown = (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex(prev => (filtered.length ? (prev + 1) % filtered.length : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex(prev => (filtered.length ? (prev - 1 + filtered.length) % filtered.length : 0));
    } else if (e.key === 'Enter' && filtered[activeIndex]) {
      e.preventDefault();
      filtered[activeIndex].run();
      onClose();
    } else if (e.key === 'Escape') {
      onClose();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-start justify-center pt-20 p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Command palette"
    >
      <div
        className="w-full max-w-lg bg-white dark:bg-[#111827] rounded-2xl border border-slate-200 dark:border-[#273449] shadow-2xl overflow-hidden animate-slide-up"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-3 border-b border-slate-200 dark:border-[#273449] flex items-center space-x-3">
          <Search className="w-4 h-4 text-slate-400 shrink-0" />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => { setQuery(e.target.value); setActiveIndex(0); }}
            onKeyDown={handleKeyDown}
            placeholder="Jump to page or action..."
            className="w-full bg-transparent text-sm text-[#0F172A] dark:text-[#F8FAFC] focus:outline-none"
          />
          <button
            onClick={onClose}
            className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-100 dark:bg-[#182235] text-slate-500 dark:text-[#94A3B8]"
          >
            ESC
          </button>
        </div>

        <div className="p-2 max-h-80 overflow-y-auto space-y-1 text-xs">
          {filtered.length === 0 ? (
            <div className="p-6 text-center text-slate-400">No matching commands.</div>
          ) : (
            filtered.map((item, idx) => (
              <button
                key={item.id}
                onMouseEnter={() => setActiveIndex(idx)}
                onClick={() => { item.run(); onClose(); }}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-left transition ${
                  idx === activeIndex
                    ? 'bg-indigo-50 dark:bg-[#182235] text-[#635BDB] dark:text-[#F8FAFC]'
                    : 'text-slate-700 dark:text-[#94A3B8] hover:bg-slate-100 dark:hover:bg-[#182235]'
                }`}
              >
                <span className="flex items-center space-x-2.5">
                  <item.icon className="w-4 h-4 shrink-0" />
                  <span className="font-medium">{item.label}</span>
                </span>
                <span className="text-[10px] text-slate-400 uppercase tracking-wider">{item.group}</span>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

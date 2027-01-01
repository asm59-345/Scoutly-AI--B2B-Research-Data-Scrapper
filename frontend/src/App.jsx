import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import {
  Sparkles,
  Search,
  MapPin,
  Download,
  CheckCircle,
  AlertTriangle,
  Clock,
  Terminal,
  Sun,
  Moon,
  RefreshCw,
  Command,
  Menu,
  X,
  Bookmark,
  Trash2,
  StopCircle,
  Mail,
  User,
  Building,
  Copy,
} from 'lucide-react';

import {
  apiFetch,
  apiUrl,
  isApiConfigured,
  getLeadKey,
  exportLeadsToCsv,
  formatLeadSummary,
  getInitials,
} from './api/client';

import HomePage from './pages/HomePage';
import AboutPage from './pages/AboutPage';
import ServicesPage from './pages/ServicesPage';
import HowItWorksPage from './pages/HowItWorksPage';
import PricingPage from './pages/PricingPage';
import ReviewsPage from './pages/ReviewsPage';
import FAQPage from './pages/FAQPage';
import DashboardPage from './pages/DashboardPage';
import AnalyticsPage from './pages/AnalyticsPage';
import WorkspaceSidebar from './components/WorkspaceSidebar';
import CommandPalette from './components/CommandPalette';
import LeadDrawer from './components/LeadDrawer';
import SavedLeadsView from './components/SavedLeadsView';
import SettingsView from './components/SettingsView';
import SiteFooter from './components/SiteFooter';
import AIAgentPanel from './components/AIAgentPanel';
import AuthModal from './components/AuthModal';
import SupportChatWidget from './components/SupportChatWidget';

const PUBLIC_ROUTES = new Set(['home', 'about', 'services', 'how-it-works', 'pricing', 'reviews', 'faq']);
const APP_ROUTES = new Set(['dashboard', 'workspace', 'live', 'saved', 'analytics', 'settings']);

function parseHashRoute() {
  const hash = window.location.hash.replace(/^#\/?/, '').trim();
  if (PUBLIC_ROUTES.has(hash)) return { mode: 'public', route: hash };
  if (APP_ROUTES.has(hash)) return { mode: 'app', route: hash };
  return { mode: 'public', route: 'home' };
}

function loadDefaults() {
  try {
    const saved = JSON.parse(localStorage.getItem('scoutly_defaults') || '{}');
    return { city: saved.city || 'Lucknow', limit: saved.limit || 20 };
  } catch {
    return { city: 'Lucknow', limit: 20 };
  }
}

export default function App() {
  // Theme preference: 'dark' | 'light' | 'system'
  const [themePref, setThemePref] = useState(() => localStorage.getItem('scoutly_theme') || 'dark');
  const [isDark, setIsDark] = useState(true);

  useEffect(() => {
    const apply = () => {
      const dark =
        themePref === 'dark' ||
        (themePref === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
      setIsDark(dark);
      document.documentElement.classList.toggle('dark', dark);
    };
    apply();
    localStorage.setItem('scoutly_theme', themePref);
    if (themePref === 'system') {
      const mq = window.matchMedia('(prefers-color-scheme: dark)');
      mq.addEventListener?.('change', apply);
      return () => mq.removeEventListener?.('change', apply);
    }
  }, [themePref]);

  const toggleTheme = useCallback(() => {
    setThemePref(prev => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  // Routing (hash-based for Back/Forward support without server rewrites)
  const initialRoute = useMemo(() => parseHashRoute(), []);
  const [mainMode, setMainMode] = useState(initialRoute.mode);
  const [publicRoute, setPublicRoute] = useState(initialRoute.mode === 'public' ? initialRoute.route : 'home');
  const [activeTab, setActiveTab] = useState(initialRoute.mode === 'app' ? initialRoute.route : 'workspace');
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isCommandOpen, setIsCommandOpen] = useState(false);
  const [isAuthOpen, setIsAuthOpen] = useState(false);
  const [authUser, setAuthUser] = useState(null);

  // Restore persisted auth session
  useEffect(() => {
    const token = localStorage.getItem('scoutly_auth_token');
    if (!token) return;
    apiFetch('/api/v1/auth/me', { headers: { Authorization: `Bearer ${token}` } })
      .then(setAuthUser)
      .catch(() => localStorage.removeItem('scoutly_auth_token'));
  }, []);

  const handleLogout = async () => {
    const token = localStorage.getItem('scoutly_auth_token');
    if (token) {
      await apiFetch('/api/v1/auth/logout', { method: 'POST', headers: { Authorization: `Bearer ${token}` } }).catch(() => { });
    }
    localStorage.removeItem('scoutly_auth_token');
    setAuthUser(null);
    showToast('Signed out');
  };

  const navigate = useCallback((target) => {
    setIsMobileMenuOpen(false);
    if (PUBLIC_ROUTES.has(target)) {
      setMainMode('public');
      setPublicRoute(target);
      window.location.hash = `#/${target === 'home' ? '' : target}`;
    } else if (APP_ROUTES.has(target)) {
      setMainMode('app');
      setActiveTab(target);
      window.location.hash = `#/${target}`;
    }
  }, []);

  useEffect(() => {
    const onHash = () => {
      const parsed = parseHashRoute();
      setMainMode(parsed.mode);
      if (parsed.mode === 'public') setPublicRoute(parsed.route);
      else setActiveTab(parsed.route);
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  // Keyboard shortcuts
  useEffect(() => {
    const onKey = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsCommandOpen(prev => !prev);
      } else if (e.key === 'Escape') {
        setIsCommandOpen(false);
        setIsMobileMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Toast notifications
  const [toast, setToast] = useState(null);
  const toastTimer = useRef(null);
  const showToast = useCallback((msg, type = 'success') => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
    setToast({ msg, type });
    toastTimer.current = setTimeout(() => setToast(null), 3200);
  }, []);

  // Defaults & Health
  const [defaults, setDefaults] = useState(loadDefaults);
  const saveDefaults = (next) => {
    setDefaults(next);
    localStorage.setItem('scoutly_defaults', JSON.stringify(next));
    setGeoInput(g => ({ ...g, city: next.city }));
    setMaxLimit(next.limit);
  };

  const [systemHealth, setSystemHealth] = useState(null);
  const fetchHealth = useCallback(async () => {
    if (!isApiConfigured()) {
      setSystemHealth({
        status: 'not_configured',
        database: 'unreachable',
        message: 'VITE_API_BASE_URL is not set in Vercel Environment Variables.',
      });
      return;
    }
    try {
      const data = await apiFetch('/api/health');
      setSystemHealth(data);
    } catch (err) {
      setSystemHealth({
        status: 'offline',
        database: 'unreachable',
        message: err.message || 'Backend API is unreachable.',
      });
    }
  }, []);

  useEffect(() => {
    fetchHealth();
  }, [fetchHealth]);

  // Taxonomy & Search State
  const [taxonomy, setTaxonomy] = useState({});
  const [taxonomyError, setTaxonomyError] = useState('');
  const [selectedGroup, setSelectedGroup] = useState('');
  const [subCategories, setSubCategories] = useState([]);
  const [chosenSubs, setChosenSubs] = useState([]);
  const [nlPrompt, setNlPrompt] = useState('');
  const [isParsingPrompt, setIsParsingPrompt] = useState(false);
  const [aiNotice, setAiNotice] = useState(null);
  const [geoInput, setGeoInput] = useState({
    country: 'India',
    state: 'Uttar Pradesh',
    city: defaults.city,
  });
  const [maxLimit, setMaxLimit] = useState(defaults.limit);
  const [engineHeadless, setEngineHeadless] = useState(true);

  // Saved Searches
  const [savedSearches, setSavedSearches] = useState([]);
  const [saveSearchName, setSaveSearchName] = useState('');

  const loadSavedSearches = useCallback(async () => {
    try {
      const rows = await apiFetch('/api/v1/saved-searches');
      setSavedSearches(Array.isArray(rows) ? rows : []);
    } catch {
      // backend may be offline
    }
  }, []);

  const loadTaxonomy = useCallback(async () => {
    setTaxonomyError('');
    try {
      const data = await apiFetch('/api/categories');
      setTaxonomy(data || {});
    } catch (err) {
      setTaxonomy({});
      setTaxonomyError(err.message || 'Unable to load categories from backend.');
    }
  }, []);

  useEffect(() => {
    loadTaxonomy();
    loadSavedSearches();
  }, [loadTaxonomy, loadSavedSearches]);

  // Active Job & Polling (persisted across refresh)
  const [activeJobId, setActiveJobId] = useState(() => localStorage.getItem('scoutly_active_job') || null);
  const [jobStatusText, setJobStatusText] = useState('');
  const [terminalLogs, setTerminalLogs] = useState([]);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [scrapedRecords, setScrapedRecords] = useState([]);
  const [savedRefreshSignal, setSavedRefreshSignal] = useState(0);

  // Live Table Filters & Selection (keyed by stable lead key!)
  const [searchFilterText, setSearchFilterText] = useState('');
  const [filterHasEmail, setFilterHasEmail] = useState(false);
  const [filterHasDM, setFilterHasDM] = useState(false);
  const [sortBy, setSortBy] = useState('default');
  const [selectedKeys, setSelectedKeys] = useState(new Set());

  // Drawer
  const [selectedLead, setSelectedLead] = useState(null);
  const consoleBottomRef = useRef(null);

  useEffect(() => {
    if (activeJobId) localStorage.setItem('scoutly_active_job', activeJobId);
    else localStorage.removeItem('scoutly_active_job');
  }, [activeJobId]);

  useEffect(() => {
    consoleBottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [terminalLogs]);

  // Runtime elapsed timer
  useEffect(() => {
    if (!activeJobId || (jobStatusText !== 'Running' && jobStatusText !== 'Queued')) return;
    const t = setInterval(() => setElapsedSeconds(s => s + 1), 1000);
    return () => clearInterval(t);
  }, [activeJobId, jobStatusText]);

  // Job polling
  useEffect(() => {
    if (!activeJobId) return;
    let stopped = false;

    const poll = async () => {
      try {
        const data = await apiFetch(`/api/scrape/status/${encodeURIComponent(activeJobId)}`);
        if (stopped) return;
        setJobStatusText(data.status || '');
        if (Array.isArray(data.logs)) setTerminalLogs(data.logs);
        if (Array.isArray(data.records)) setScrapedRecords(data.records);
        if (['Completed', 'Failed', 'Cancelled', 'Not Found'].includes(data.status)) {
          if (data.status === 'Completed') setSavedRefreshSignal(s => s + 1);
          return true;
        }
      } catch {
        return true;
      }
      return false;
    };

    let timer = null;
    poll().then(done => {
      if (!done && !stopped) {
        timer = setInterval(async () => {
          const isDone = await poll();
          if (isDone && timer) clearInterval(timer);
        }, 2500);
      }
    });

    return () => {
      stopped = true;
      if (timer) clearInterval(timer);
    };
  }, [activeJobId]);

  // Handlers
  const handleParsePrompt = async (promptOverride) => {
    const text = (promptOverride ?? nlPrompt).trim();
    if (!text) return;
    setIsParsingPrompt(true);
    setAiNotice(null);
    try {
      const data = await apiFetch('/api/v1/research/parse-prompt', {
        method: 'POST',
        body: JSON.stringify({ prompt: text }),
      });
      setSelectedGroup(data.category_group_id);
      if (taxonomy[data.category_group_id]) setSubCategories(taxonomy[data.category_group_id].sub);
      setChosenSubs(data.selected_subcategories || []);
      setGeoInput({
        country: data.country ?? '',
        state: data.state ?? '',
        city: data.city || defaults.city,
      });
      if (data.limit) setMaxLimit(data.limit);
      setAiNotice({
        confidence: Math.round((data.confidence || 0) * 100),
        category: data.category_name,
        subs: data.selected_subcategories || [],
      });
      showToast('Search intent parsed against taxonomy');
    } catch (e) {
      showToast(`Parser failed: ${e.message}`, 'error');
    } finally {
      setIsParsingPrompt(false);
    }
  };

  const handleGroupChange = (e) => {
    const gid = e.target.value;
    setSelectedGroup(gid);
    setAiNotice(null);
    if (gid === 'ALL_CATEGORIES') {
      const all = Object.values(taxonomy).flatMap(g => g.sub || []);
      setSubCategories(all);
      setChosenSubs(all);
    } else if (taxonomy[gid]) {
      setSubCategories(taxonomy[gid].sub);
      setChosenSubs(taxonomy[gid].sub);
    } else {
      setSubCategories([]);
      setChosenSubs([]);
    }
  };

  const handleSaveSearch = async () => {
    const name = saveSearchName.trim() || `${geoInput.city || 'Search'} · ${chosenSubs[0] || 'Leads'}`;
    try {
      await apiFetch('/api/v1/saved-searches', {
        method: 'POST',
        body: JSON.stringify({
          name,
          prompt: nlPrompt,
          search_parameters: {
            category_group_id: selectedGroup,
            selected_subcategories: chosenSubs,
            ...geoInput,
            limit: Number(maxLimit) || 20,
          },
        }),
      });
      setSaveSearchName('');
      loadSavedSearches();
      showToast('Search preset saved');
    } catch (e) {
      showToast(`Save failed: ${e.message}`, 'error');
    }
  };

  const applySavedSearch = (item) => {
    const p = item.search_parameters || {};
    setNlPrompt(item.prompt || '');
    if (p.category_group_id) {
      setSelectedGroup(p.category_group_id);
      if (taxonomy[p.category_group_id]) setSubCategories(taxonomy[p.category_group_id].sub);
    }
    if (Array.isArray(p.selected_subcategories)) setChosenSubs(p.selected_subcategories);
    setGeoInput({
      country: p.country ?? '',
      state: p.state ?? '',
      city: p.city || defaults.city,
    });
    if (p.limit) setMaxLimit(p.limit);
    showToast(`Loaded "${item.name}"`);
  };

  const deleteSavedSearch = async (id) => {
    try {
      await apiFetch(`/api/v1/saved-searches/${id}`, { method: 'DELETE' });
      setSavedSearches(prev => prev.filter(s => s.id !== id));
    } catch (e) {
      showToast(`Delete failed: ${e.message}`, 'error');
    }
  };

  const launchJob = async () => {
    if (!selectedGroup || chosenSubs.length === 0 || !geoInput.city.trim()) return;
    const token = localStorage.getItem('scoutly_auth_token');
    if (!authUser || !token) {
      setIsAuthOpen(true);
      showToast('Please sign in to launch scraping jobs', 'error');
      return;
    }
    setJobStatusText('Queued');
    setScrapedRecords([]);
    setSelectedKeys(new Set());
    setElapsedSeconds(0);
    setTerminalLogs(['[SYSTEM] Initiating Scoutly AI research pipeline...']);
    navigate('live');
    try {
      const data = await apiFetch('/api/scrape/start', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          category_group_id: selectedGroup,
          selected_subcategories: chosenSubs,
          country: geoInput.country,
          state: geoInput.state,
          city: geoInput.city.trim(),
          limit: parseInt(maxLimit, 10) || 20,
          headless: engineHeadless,
        }),
      });
      setActiveJobId(data.job_id);
      showToast(`Job ${data.job_id} dispatched`);
    } catch (e) {
      setJobStatusText('Failed');
      setTerminalLogs(prev => [...prev, `[ERROR] ${e.message}`]);
      showToast(`Launch failed: ${e.message}`, 'error');
    }
  };

  const handleCancelJob = async () => {
    if (!activeJobId) return;
    try {
      await apiFetch(`/api/v1/jobs/${encodeURIComponent(activeJobId)}/cancel`, { method: 'POST' });
      showToast('Cancellation requested');
    } catch (e) {
      showToast(`Cancel failed: ${e.message}`, 'error');
    }
  };

  const inspectHistoricalJob = (jobId) => {
    setActiveJobId(jobId);
    setElapsedSeconds(0);
    navigate('live');
  };

  // Filtered + Sorted live records with stable keys
  const filteredRecords = useMemo(() => {
    const q = searchFilterText.trim().toLowerCase();
    const list = scrapedRecords
      .map((rec, idx) => ({ rec, key: getLeadKey(rec, idx) }))
      .filter(({ rec }) => {
        if (filterHasEmail && !(rec['Contact Email'] || '').trim()) return false;
        if (filterHasDM && !(rec['Contact Person Name'] || '').trim()) return false;
        if (!q) return true;
        return (
          (rec['Firm Name'] || '').toLowerCase().includes(q) ||
          (rec['Contact Email'] || '').toLowerCase().includes(q) ||
          (rec['Address'] || '').toLowerCase().includes(q) ||
          (rec['Contact Person Name'] || '').toLowerCase().includes(q)
        );
      });
    if (sortBy === 'score') {
      list.sort((a, b) => (b.rec.confidence_score ?? 0) - (a.rec.confidence_score ?? 0));
    } else if (sortBy === 'name') {
      list.sort((a, b) => (a.rec['Firm Name'] || '').localeCompare(b.rec['Firm Name'] || ''));
    }
    return list;
  }, [scrapedRecords, searchFilterText, filterHasEmail, filterHasDM, sortBy]);

  const toggleSelectKey = (key) => {
    setSelectedKeys(prev => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const toggleSelectAllFiltered = () => {
    const allSelected = filteredRecords.length > 0 && filteredRecords.every(x => selectedKeys.has(x.key));
    if (allSelected) {
      setSelectedKeys(new Set());
    } else {
      setSelectedKeys(new Set(filteredRecords.map(x => x.key)));
    }
  };

  const exportLiveCsv = (onlySelected = false) => {
    const rows = onlySelected
      ? filteredRecords.filter(x => selectedKeys.has(x.key)).map(x => x.rec)
      : filteredRecords.map(x => x.rec);
    const n = exportLeadsToCsv(rows, 'Scoutly_Live_Leads');
    if (n > 0) showToast(`Exported ${n} lead(s) to CSV`);
  };

  const copySelectedEmails = () => {
    const emails = filteredRecords
      .filter(x => selectedKeys.has(x.key))
      .map(x => x.rec['Contact Email'])
      .filter(Boolean);
    if (emails.length === 0) {
      showToast('No emails found in selected rows', 'error');
      return;
    }
    navigator.clipboard.writeText(emails.join(', '));
    showToast(`Copied ${emails.length} email(s)`);
  };

  const handleLeadUpdated = (updated) => {
    setSelectedLead(updated);
    const targetKey = getLeadKey(updated);
    setScrapedRecords(prev => prev.map((r, i) => (getLeadKey(r, i) === targetKey ? { ...r, ...updated } : r)));
    setSavedRefreshSignal(s => s + 1);
  };

  const isJobActive = activeJobId && (jobStatusText === 'Running' || jobStatusText === 'Queued');

  return (
    <div className="min-h-screen bg-[#FAF9F6] dark:bg-[#0B0D12] text-[#111318] dark:text-[#F4F5F7] font-sans flex flex-col">
      {/* Toast */}
      {toast && (
        <div
          role="status"
          className={`fixed bottom-6 right-6 z-50 px-4 py-2.5 rounded-xl text-xs font-semibold shadow-xl flex items-center space-x-2 animate-slide-up ${toast.type === 'error'
              ? 'bg-rose-600 text-white'
              : 'bg-[#0F172A] text-white dark:bg-[#F8FAFC] dark:text-[#0F172A]'
            }`}
        >
          {toast.type === 'error' ? <AlertTriangle className="w-4 h-4" /> : <CheckCircle className="w-4 h-4 text-emerald-400 dark:text-emerald-600" />}
          <span>{toast.msg}</span>
        </div>
      )}

      {/* Command Palette */}
      <CommandPalette
        isOpen={isCommandOpen}
        onClose={() => setIsCommandOpen(false)}
        onNavigate={navigate}
        onToggleTheme={toggleTheme}
        isDark={isDark}
      />

      {/* Global Header */}
      <header className="border-b border-slate-200 dark:border-[#273449] bg-white/85 dark:bg-[#090D18]/90 backdrop-blur-md sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between">
          <div className="flex items-center space-x-8">
            <button
              onClick={() => navigate('home')}
              className="flex items-center space-x-2.5 group"
            >
              <div className="w-8 h-8 rounded-lg bg-[#635BDB] dark:bg-[#7567F8] text-white flex items-center justify-center font-bold text-sm">
                S
              </div>
              <span className="font-bold text-sm tracking-tight">Scoutly AI</span>
            </button>

            <nav className="hidden md:flex items-center space-x-6 text-xs font-semibold" aria-label="Primary navigation">
              {[
                { id: 'home', label: 'Home' },
                { id: 'about', label: 'About' },
                { id: 'services', label: 'Services' },
                { id: 'how-it-works', label: 'How It Works' },
                { id: 'pricing', label: 'Pricing' },
                { id: 'reviews', label: 'Reviews' },
                { id: 'faq', label: 'Q&A' },
              ].map(link => (
                <button
                  key={link.id}
                  onClick={() => navigate(link.id)}
                  className={`transition ${mainMode === 'public' && publicRoute === link.id
                      ? 'text-[#635BDB] dark:text-[#7567F8]'
                      : 'text-slate-600 dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-white'
                    }`}
                >
                  {link.label}
                </button>
              ))}
            </nav>
          </div>

          <div className="flex items-center space-x-2">
            <button
              onClick={() => setIsCommandOpen(true)}
              className="hidden lg:flex items-center space-x-2 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-[#273449] bg-slate-50 dark:bg-[#111827] text-xs text-slate-400 hover:text-slate-700 dark:hover:text-white"
            >
              <Command className="w-3.5 h-3.5" />
              <span>Ctrl+K</span>
            </button>

            <button
              onClick={() => (authUser ? navigate('dashboard') : setIsAuthOpen(true))}
              className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-[#273449] text-xs font-medium hover:bg-slate-100 dark:hover:bg-[#111827] hidden sm:inline-flex items-center"
            >
              {authUser ? authUser.full_name?.split(' ')[0] || 'Account' : 'Sign in'}
            </button>

            <button
              onClick={() => navigate('workspace')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition flex items-center space-x-1.5 ${mainMode === 'app'
                  ? 'bg-slate-100 dark:bg-[#182235] text-[#0F172A] dark:text-[#F8FAFC] border border-slate-200 dark:border-[#273449]'
                  : 'bg-[#0F172A] dark:bg-[#F8FAFC] text-white dark:text-[#0F172A] hover:opacity-90'
                }`}
            >
              <span>Workspace</span>
            </button>

            <button
              onClick={toggleTheme}
              aria-label="Toggle theme"
              className="p-2 rounded-lg border border-slate-200 dark:border-[#273449] text-slate-500 dark:text-[#94A3B8] hover:bg-slate-100 dark:hover:bg-[#111827]"
            >
              {isDark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
            </button>

            <button
              onClick={() => setIsMobileMenuOpen(v => !v)}
              aria-label="Toggle navigation menu"
              className="md:hidden p-2 rounded-lg border border-slate-200 dark:border-[#273449] text-slate-500 dark:text-[#94A3B8]"
            >
              {isMobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {isMobileMenuOpen && (
          <div className="md:hidden border-t border-slate-200 dark:border-[#273449] bg-white dark:bg-[#111827] px-4 py-3 space-y-1 text-xs font-semibold">
            {['home', 'about', 'services', 'how-it-works', 'pricing', 'reviews', 'faq', 'dashboard', 'workspace', 'live', 'saved', 'analytics', 'settings'].map(id => (
              <button
                key={id}
                onClick={() => navigate(id)}
                className="block w-full text-left px-3 py-2 rounded-lg hover:bg-slate-100 dark:hover:bg-[#182235] capitalize"
              >
                {id.replace(/-/g, ' ')}
              </button>
            ))}
          </div>
        )}
      </header>

      {/* Main Layout */}
      <div className="flex-1 flex overflow-hidden">
        {mainMode === 'public' ? (
          <div className="flex-1 overflow-y-auto">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
              {publicRoute === 'home' && (
                <HomePage
                  onLaunchWorkspace={() => navigate('workspace')}
                  onNavigate={navigate}
                  onQuickSearch={(q) => {
                    setNlPrompt(q);
                    navigate('workspace');
                    handleParsePrompt(q);
                  }}
                />
              )}
              {publicRoute === 'about' && <AboutPage onLaunchWorkspace={() => navigate('workspace')} />}
              {publicRoute === 'services' && <ServicesPage onLaunchWorkspace={() => navigate('workspace')} />}
              {publicRoute === 'how-it-works' && <HowItWorksPage onLaunchWorkspace={() => navigate('workspace')} />}
              {publicRoute === 'pricing' && (
                <PricingPage
                  authUser={authUser}
                  onRequireAuth={() => setIsAuthOpen(true)}
                  onPlanUpdated={(u) => setAuthUser(u)}
                  onShowToast={showToast}
                />
              )}
              {publicRoute === 'reviews' && <ReviewsPage />}
              {publicRoute === 'faq' && <FAQPage />}
            </div>
            <SiteFooter onNavigate={navigate} />
          </div>
        ) : (
          <div className="flex-1 flex overflow-hidden">
            <WorkspaceSidebar
              activeTab={activeTab}
              setActiveTab={(tab) => navigate(tab)}
              isCollapsed={isSidebarCollapsed}
              setIsCollapsed={setIsSidebarCollapsed}
              activeJobId={activeJobId}
              jobStatusText={jobStatusText}
              systemHealth={systemHealth}
            />

            <main className="flex-1 overflow-y-auto p-5 lg:p-8 space-y-6">
              {/* Disconnected / Unconfigured Banner */}
              {(systemHealth?.status === 'offline' || systemHealth?.status === 'not_configured') && (
                  <div className="max-w-6xl mx-auto p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs text-amber-800 dark:text-amber-300 flex items-center justify-between gap-3">
                    <span className="flex items-center space-x-2">
                      <AlertTriangle className="w-4 h-4 shrink-0" />
                      <span>
                        {systemHealth.status === 'not_configured'
                          ? 'Backend URL not configured. Deploy backend/ on Render or Railway, then set VITE_API_BASE_URL in Vercel and redeploy.'
                          : (systemHealth.message || 'Backend API is unreachable.')}
                      </span>
                    </span>
                    <button
                      onClick={() => { fetchHealth(); loadTaxonomy(); loadSavedSearches(); }}
                      className="underline font-semibold shrink-0"
                    >
                      Retry
                    </button>
                  </div>
              )}

                  {/* TAB 0: PERSONAL DASHBOARD */}
                  {activeTab === 'dashboard' && (
                    <DashboardPage
                      authUser={authUser}
                      onRequireAuth={() => setIsAuthOpen(true)}
                      onLogout={handleLogout}
                      onInspectJob={inspectHistoricalJob}
                      onNavigate={navigate}
                    />
                  )}

                  {/* TAB 1: WORKSPACE */}
                  {activeTab === 'workspace' && (
                    <div className="space-y-6 max-w-6xl mx-auto animate-fade-in">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 dark:border-[#273449] pb-4">
                        <div>
                          <h1 className="text-xl font-bold">Prospecting Workspace</h1>
                          <p className="text-xs text-slate-500 dark:text-[#94A3B8] mt-0.5">
                            Describe your target market or configure validated verticals and geography.
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => {
                              setNlPrompt('');
                              setSelectedGroup('');
                              setSubCategories([]);
                              setChosenSubs([]);
                              setAiNotice(null);
                              showToast('Inputs cleared');
                            }}
                            className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-[#273449] text-xs font-semibold hover:bg-slate-100 dark:hover:bg-[#182235]"
                          >
                            Reset
                          </button>
                          <button
                            onClick={() => navigate('analytics')}
                            className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-[#273449] text-xs font-semibold hover:bg-slate-100 dark:hover:bg-[#182235]"
                          >
                            History
                          </button>
                        </div>
                      </div>

                      {/* Autonomous AI Agent Panel */}
                      <AIAgentPanel
                        onShowToast={showToast}
                        onApplyParsedPlan={(plan) => {
                          if (plan.category_group_id) {
                            setSelectedGroup(plan.category_group_id);
                            if (taxonomy[plan.category_group_id]) setSubCategories(taxonomy[plan.category_group_id].sub);
                          }
                          if (Array.isArray(plan.selected_subcategories)) setChosenSubs(plan.selected_subcategories);
                          setGeoInput({
                            country: plan.country ?? '',
                            state: plan.state ?? '',
                            city: plan.city || defaults.city,
                          });
                          if (plan.limit) setMaxLimit(plan.limit);
                          showToast('Applied agent plan to workspace form');
                        }}
                      />

                      {/* Saved Search Chips */}
                      {savedSearches.length > 0 && (
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className="text-[11px] text-slate-400 font-medium flex items-center space-x-1">
                            <Bookmark className="w-3 h-3" />
                            <span>Saved:</span>
                          </span>
                          {savedSearches.map(item => (
                            <span
                              key={item.id}
                              className="inline-flex items-center rounded-lg border border-slate-200 dark:border-[#273449] bg-white dark:bg-[#111827] overflow-hidden"
                            >
                              <button
                                onClick={() => applySavedSearch(item)}
                                className="px-2.5 py-1 hover:bg-slate-50 dark:hover:bg-[#182235] font-medium"
                              >
                                {item.name}
                              </button>
                              <button
                                onClick={() => deleteSavedSearch(item.id)}
                                aria-label={`Delete ${item.name}`}
                                className="px-1.5 py-1 text-slate-400 hover:text-rose-500 border-l border-slate-200 dark:border-[#273449]"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            </span>
                          ))}
                        </div>
                      )}

                      {/* NL Search Card */}
                      <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-[#273449] rounded-2xl p-6 space-y-4">
                        <div className="flex items-center space-x-2">
                          <Search className="w-4 h-4 text-slate-400" />
                          <h2 className="text-sm font-semibold">Describe your search</h2>
                        </div>

                        <div className="flex flex-col sm:flex-row gap-3">
                          <input
                            type="text"
                            value={nlPrompt}
                            onChange={(e) => setNlPrompt(e.target.value)}
                            onKeyDown={(e) => e.key === 'Enter' && handleParsePrompt()}
                            placeholder="e.g. Find 25 dental clinics in New Delhi, Delhi, India"
                            className="flex-1 px-4 py-2.5 rounded-xl bg-slate-50 dark:bg-[#182235] border border-slate-200 dark:border-[#273449] text-sm focus:outline-none"
                          />
                          <button
                            onClick={() => handleParsePrompt()}
                            disabled={isParsingPrompt || !nlPrompt.trim()}
                            className="px-5 py-2.5 rounded-xl bg-[#0F172A] dark:bg-[#F8FAFC] hover:opacity-90 disabled:opacity-50 text-white dark:text-[#0F172A] text-xs font-medium flex items-center justify-center space-x-2"
                          >
                            {isParsingPrompt ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Search className="w-3.5 h-3.5" />}
                            <span>Parse</span>
                          </button>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-[11px] text-slate-400">Examples:</span>
                          {[
                            'Find independent automotive service businesses in Lucknow',
                            'Search 10 software companies and startups in Bengaluru',
                            'Locate 15 dental clinics in New Delhi, Delhi, India',
                          ].map((ex, i) => (
                            <button
                              key={i}
                              onClick={() => { setNlPrompt(ex); handleParsePrompt(ex); }}
                              className="text-[11px] px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-[#182235] text-slate-600 dark:text-[#94A3B8] hover:text-[#635BDB] dark:hover:text-[#7567F8] border border-slate-200 dark:border-[#273449]"
                            >
                              {ex}
                            </button>
                          ))}
                        </div>

                        {aiNotice && (
                          <div className="p-3 rounded-xl bg-indigo-50/70 dark:bg-[#182235] border border-indigo-200 dark:border-[#273449] flex flex-wrap items-center justify-between gap-2 text-xs">
                            <span>
                              Grounded: <strong>{aiNotice.category}</strong> ({aiNotice.subs.join(', ')})
                            </span>
                            <span className="font-mono font-semibold text-[#635BDB] dark:text-[#7567F8]">
                              {aiNotice.confidence}% match
                            </span>
                          </div>
                        )}
                      </div>

                      {/* Structured Matrix */}
                      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                        <div className="lg:col-span-2 bg-white dark:bg-[#111827] border border-slate-200 dark:border-[#273449] rounded-2xl p-6 space-y-5">
                          <div>
                            <div className="flex items-center justify-between mb-2">
                              <label className="text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-[#94A3B8]">
                                Target Industry Vertical
                              </label>
                              {taxonomyError && (
                                <span className="text-[10px] text-rose-500 font-semibold">Unavailable — backend disconnected</span>
                              )}
                            </div>
                            <select
                              value={selectedGroup}
                              onChange={handleGroupChange}
                              className="w-full p-3 rounded-xl bg-slate-50 dark:bg-[#182235] border border-slate-200 dark:border-[#273449] text-sm focus:outline-none"
                            >
                              <option value="">-- Choose Target Industry Vertical --</option>
                              <option value="ALL_CATEGORIES">All Verticals ({Object.keys(taxonomy).length})</option>
                              {Object.keys(taxonomy).map(k => (
                                <option key={k} value={k}>{taxonomy[k].name}</option>
                              ))}
                            </select>
                          </div>

                          {subCategories.length > 0 && (
                            <div className="space-y-3">
                              <div className="flex items-center justify-between text-xs">
                                <span className="font-semibold uppercase tracking-wider text-slate-500">
                                  Sub-Sectors ({chosenSubs.length}/{subCategories.length})
                                </span>
                                <div className="space-x-2">
                                  <button onClick={() => setChosenSubs([...subCategories])} className="text-[#635BDB] dark:text-[#7567F8] hover:underline">Select All</button>
                                  <span className="text-slate-400">·</span>
                                  <button onClick={() => setChosenSubs([])} className="text-slate-500 hover:underline">Clear</button>
                                </div>
                              </div>
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-52 overflow-y-auto p-1">
                                {subCategories.map(sub => {
                                  const checked = chosenSubs.includes(sub);
                                  return (
                                    <label
                                      key={sub}
                                      className={`flex items-center space-x-2.5 p-2.5 rounded-xl border text-xs cursor-pointer transition ${checked
                                          ? 'bg-indigo-50/70 dark:bg-[#182235] border-indigo-300 dark:border-[#7567F8] font-medium'
                                          : 'border-slate-200 dark:border-[#273449] text-slate-600 dark:text-[#94A3B8]'
                                        }`}
                                    >
                                      <input
                                        type="checkbox"
                                        checked={checked}
                                        onChange={() => setChosenSubs(prev => (prev.includes(sub) ? prev.filter(x => x !== sub) : [...prev, sub]))}
                                        className="w-4 h-4 rounded text-[#635BDB]"
                                      />
                                      <span className="truncate">{sub}</span>
                                    </label>
                                  );
                                })}
                              </div>
                            </div>
                          )}
                        </div>

                        {/* Geo & Limits */}
                        <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-[#273449] rounded-2xl p-6 space-y-4">
                          <div className="flex items-center space-x-2 border-b border-slate-200 dark:border-[#273449] pb-3">
                            <MapPin className="w-4 h-4 text-[#635BDB] dark:text-[#7567F8]" />
                            <h3 className="text-xs font-semibold uppercase tracking-wider">Geographic Scope</h3>
                          </div>

                          <div className="space-y-3 text-xs">
                            {[
                              { key: 'city', label: 'City (Required)' },
                              { key: 'state', label: 'State / Province' },
                              { key: 'country', label: 'Country' },
                            ].map(f => (
                              <div key={f.key}>
                                <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">{f.label}</label>
                                <input
                                  type="text"
                                  value={geoInput[f.key]}
                                  onChange={(e) => setGeoInput(g => ({ ...g, [f.key]: e.target.value }))}
                                  className="w-full p-2.5 rounded-lg bg-slate-50 dark:bg-[#182235] border border-slate-200 dark:border-[#273449] focus:outline-none"
                                />
                              </div>
                            ))}
                          </div>

                          <div className="pt-3 border-t border-slate-200 dark:border-[#273449] space-y-3 text-xs">
                            <div className="flex items-center justify-between">
                              <span className="text-slate-500 dark:text-[#94A3B8]">Result Limit</span>
                              <input
                                type="number"
                                min="1"
                                max="100"
                                value={maxLimit}
                                onChange={(e) => setMaxLimit(Math.max(1, Math.min(100, Number(e.target.value) || 20)))}
                                className="w-16 p-1.5 rounded-lg bg-slate-50 dark:bg-[#182235] border border-slate-200 dark:border-[#273449] text-center font-bold text-[#635BDB] dark:text-[#7567F8]"
                              />
                            </div>
                            <label className="flex items-center space-x-2 text-slate-600 dark:text-[#94A3B8] cursor-pointer">
                              <input
                                type="checkbox"
                                checked={engineHeadless}
                                onChange={(e) => setEngineHeadless(e.target.checked)}
                                className="w-4 h-4 rounded text-[#635BDB]"
                              />
                              <span>Run browser silently (headless)</span>
                            </label>
                          </div>
                        </div>
                      </div>

                      {/* Launch + Save Preset Bar */}
                      <div className="flex flex-col sm:flex-row gap-3">
                        <button
                          onClick={launchJob}
                          disabled={!selectedGroup || chosenSubs.length === 0 || !geoInput.city.trim() || isJobActive}
                          className="flex-1 py-3.5 px-6 rounded-xl bg-[#635BDB] dark:bg-[#7567F8] hover:bg-[#6655E8] disabled:opacity-50 text-white text-xs font-semibold uppercase tracking-wider flex items-center justify-center space-x-2 transition"
                        >
                          <Search className="w-4 h-4" />
                          <span>
                            {isJobActive
                              ? 'Pipeline Running...'
                              : `Launch Pipeline (${chosenSubs.length} sub-sector${chosenSubs.length === 1 ? '' : 's'} in ${geoInput.city || '...'})`}
                          </span>
                        </button>

                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            value={saveSearchName}
                            onChange={(e) => setSaveSearchName(e.target.value)}
                            placeholder="Preset name..."
                            className="w-36 px-3 py-3 rounded-xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-[#273449] text-xs"
                          />
                          <button
                            onClick={handleSaveSearch}
                            disabled={!selectedGroup || chosenSubs.length === 0}
                            className="px-4 py-3 rounded-xl border border-slate-200 dark:border-[#273449] bg-white dark:bg-[#111827] hover:bg-slate-50 dark:hover:bg-[#182235] disabled:opacity-50 text-xs font-semibold flex items-center space-x-1.5"
                          >
                            <Bookmark className="w-3.5 h-3.5" />
                            <span>Save</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* TAB 2: LIVE ENGINE */}
                  {activeTab === 'live' && (
                    <div className="space-y-6 max-w-6xl mx-auto animate-fade-in">
                      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                        <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-[#273449] rounded-xl p-4">
                          <div className="text-[10px] font-bold uppercase text-slate-400">Leads Found</div>
                          <div className="text-2xl font-bold mt-1">{scrapedRecords.length}</div>
                        </div>
                        <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-[#273449] rounded-xl p-4">
                          <div className="text-[10px] font-bold uppercase text-slate-400">With Email</div>
                          <div className="text-2xl font-bold text-emerald-600 dark:text-emerald-400 mt-1">
                            {scrapedRecords.filter(r => (r['Contact Email'] || '').trim()).length}
                          </div>
                        </div>
                        <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-[#273449] rounded-xl p-4">
                          <div className="text-[10px] font-bold uppercase text-slate-400">Decision Makers</div>
                          <div className="text-2xl font-bold text-[#635BDB] dark:text-[#7567F8] mt-1">
                            {scrapedRecords.filter(r => (r['Contact Person Name'] || '').trim()).length}
                          </div>
                        </div>
                        <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-[#273449] rounded-xl p-4">
                          <div className="text-[10px] font-bold uppercase text-slate-400">Status</div>
                          <div className="flex items-center justify-between mt-1.5">
                            <span className={`px-2 py-0.5 text-[11px] font-mono font-bold rounded-md uppercase ${jobStatusText === 'Running' ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400' :
                                jobStatusText === 'Completed' ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400' :
                                  jobStatusText === 'Failed' ? 'bg-rose-100 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400' :
                                    'bg-slate-100 dark:bg-[#182235] text-slate-500'
                              }`}>
                              {jobStatusText || 'Idle'}
                            </span>
                            <span className="text-xs font-mono text-slate-400 flex items-center space-x-1">
                              <Clock className="w-3 h-3" />
                              <span>{elapsedSeconds}s</span>
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Active Job Controls */}
                      {activeJobId && (
                        <div className="flex items-center justify-between text-xs text-slate-500 dark:text-[#94A3B8]">
                          <span className="font-mono">Job: <strong className="text-[#0F172A] dark:text-white">{activeJobId}</strong></span>
                          {isJobActive && (
                            <button
                              onClick={handleCancelJob}
                              className="px-3 py-1 rounded-lg bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-900 font-semibold flex items-center space-x-1.5"
                            >
                              <StopCircle className="w-3.5 h-3.5" />
                              <span>Cancel Job</span>
                            </button>
                          )}
                        </div>
                      )}

                      {/* Results Card */}
                      <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-[#273449] rounded-2xl p-5 space-y-4">
                        <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-3">
                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              onClick={() => setFilterHasEmail(v => !v)}
                              className={`px-2.5 py-1 rounded-lg text-xs font-medium border flex items-center space-x-1 ${filterHasEmail ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-300 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300' : 'border-slate-200 dark:border-[#273449] text-slate-500'
                                }`}
                            >
                              <Mail className="w-3 h-3" />
                              <span>Has Email</span>
                            </button>
                            <button
                              onClick={() => setFilterHasDM(v => !v)}
                              className={`px-2.5 py-1 rounded-lg text-xs font-medium border flex items-center space-x-1 ${filterHasDM ? 'bg-indigo-50 dark:bg-[#182235] border-[#635BDB] dark:border-[#7567F8] text-[#635BDB] dark:text-[#7567F8]' : 'border-slate-200 dark:border-[#273449] text-slate-500'
                                }`}
                            >
                              <User className="w-3 h-3" />
                              <span>Has Decision Maker</span>
                            </button>
                            <select
                              value={sortBy}
                              onChange={(e) => setSortBy(e.target.value)}
                              aria-label="Sort live results"
                              className="px-2.5 py-1 rounded-lg text-xs bg-slate-50 dark:bg-[#182235] border border-slate-200 dark:border-[#273449]"
                            >
                              <option value="default">Discovery Order</option>
                              <option value="score">Highest Score</option>
                              <option value="name">Company Name</option>
                            </select>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 w-full lg:w-auto">
                            <input
                              type="text"
                              placeholder="Filter results..."
                              value={searchFilterText}
                              onChange={(e) => setSearchFilterText(e.target.value)}
                              className="px-3 py-1.5 rounded-lg bg-slate-50 dark:bg-[#182235] border border-slate-200 dark:border-[#273449] text-xs w-full sm:w-44 focus:outline-none"
                            />
                            {selectedKeys.size > 0 && (
                              <>
                                <button
                                  onClick={copySelectedEmails}
                                  className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-[#273449] text-xs font-medium"
                                >
                                  Copy Emails ({selectedKeys.size})
                                </button>
                                <button
                                  onClick={() => exportLiveCsv(true)}
                                  className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-[#273449] text-xs font-medium"
                                >
                                  Export Selected
                                </button>
                              </>
                            )}
                            <button
                              onClick={() => exportLiveCsv(false)}
                              disabled={filteredRecords.length === 0}
                              className="px-3 py-1.5 rounded-lg bg-[#635BDB] dark:bg-[#7567F8] hover:bg-[#6655E8] disabled:opacity-50 text-white text-xs font-semibold flex items-center space-x-1.5"
                            >
                              <Download className="w-3.5 h-3.5" />
                              <span>Export CSV</span>
                            </button>
                          </div>
                        </div>

                        <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-[#273449] max-h-96">
                          <table className="w-full text-left text-xs border-collapse">
                            <thead className="bg-slate-50 dark:bg-[#090D18] text-[10px] uppercase font-bold text-slate-500 tracking-wider border-b border-slate-200 dark:border-[#273449] sticky top-0">
                              <tr>
                                <th className="p-3 w-8">
                                  <input
                                    type="checkbox"
                                    aria-label="Select all filtered rows"
                                    checked={filteredRecords.length > 0 && filteredRecords.every(x => selectedKeys.has(x.key))}
                                    onChange={toggleSelectAllFiltered}
                                    className="w-3.5 h-3.5 rounded text-[#635BDB]"
                                  />
                                </th>
                                <th className="p-3">Company</th>
                                <th className="p-3">Score</th>
                                <th className="p-3">Phone</th>
                                <th className="p-3">Email</th>
                                <th className="p-3">Decision Maker</th>
                                <th className="p-3">Address</th>
                                <th className="p-3 text-right">Actions</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 dark:divide-[#273449]/60">
                              {filteredRecords.length === 0 ? (
                                <tr>
                                  <td colSpan="8" className="p-10 text-center text-slate-400">
                                    {isJobActive ? (
                                      <div className="flex flex-col items-center space-y-2">
                                        <RefreshCw className="w-5 h-5 text-[#7567F8] animate-spin" />
                                        <span>Pipeline active — discovered leads will appear here.</span>
                                      </div>
                                    ) : (
                                      <div className="flex flex-col items-center space-y-2">
                                        <Building className="w-6 h-6 text-slate-300 dark:text-slate-600" />
                                        <span>No leads match the current view. Launch a search from Workspace.</span>
                                      </div>
                                    )}
                                  </td>
                                </tr>
                              ) : (
                                filteredRecords.map(({ rec, key }) => {
                                  const score = rec.confidence_score ?? 0;
                                  const isSelected = selectedKeys.has(key);
                                  return (
                                    <tr
                                      key={key}
                                      className={isSelected ? 'bg-indigo-50/50 dark:bg-[#182235]' : 'hover:bg-slate-50/80 dark:hover:bg-[#182235]/50'}
                                    >
                                      <td className="p-3">
                                        <input
                                          type="checkbox"
                                          checked={isSelected}
                                          onChange={() => toggleSelectKey(key)}
                                          className="w-3.5 h-3.5 rounded text-[#635BDB]"
                                        />
                                      </td>
                                      <td className="p-3 font-medium max-w-[200px]">
                                        <div className="flex items-center space-x-2">
                                          <div className="w-6 h-6 rounded-md bg-slate-100 dark:bg-[#182235] text-[10px] font-bold text-slate-600 dark:text-[#94A3B8] flex items-center justify-center shrink-0">
                                            {getInitials(rec['Firm Name'])}
                                          </div>
                                          <span className="truncate">{rec['Firm Name']}</span>
                                        </div>
                                      </td>
                                      <td className="p-3">
                                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${score >= 75 ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400' :
                                            score >= 50 ? 'bg-indigo-50 dark:bg-indigo-950/60 text-[#635BDB] dark:text-[#7567F8]' :
                                              'bg-slate-100 dark:bg-[#182235] text-slate-500'
                                          }`}>
                                          {score}%
                                        </span>
                                      </td>
                                      <td className="p-3 font-mono text-slate-600 dark:text-[#94A3B8] whitespace-nowrap">{rec['Contact Number'] || '—'}</td>
                                      <td className="p-3 font-mono text-[#635BDB] dark:text-[#7567F8] truncate max-w-[150px]">{rec['Contact Email'] || '—'}</td>
                                      <td className="p-3 truncate max-w-[130px]">{rec['Contact Person Name'] || '—'}</td>
                                      <td className="p-3 text-slate-500 truncate max-w-[180px]" title={rec['Address']}>{rec['Address'] || '—'}</td>
                                      <td className="p-3 text-right whitespace-nowrap space-x-1">
                                        <button
                                          onClick={() => setSelectedLead(rec)}
                                          className="px-2 py-1 rounded bg-slate-100 dark:bg-[#182235] hover:bg-indigo-50 dark:hover:bg-[#273449] text-[10px] font-medium"
                                        >
                                          Details
                                        </button>
                                        <button
                                          onClick={() => { navigator.clipboard.writeText(formatLeadSummary(rec)); showToast('Copied lead summary'); }}
                                          className="p-1 rounded bg-slate-100 dark:bg-[#182235] hover:bg-slate-200 dark:hover:bg-[#273449]"
                                          aria-label="Copy lead summary"
                                        >
                                          <Copy className="w-3 h-3" />
                                        </button>
                                      </td>
                                    </tr>
                                  );
                                })
                              )}
                            </tbody>
                          </table>
                        </div>
                      </div>

                      {/* Terminal Logs */}
                      {terminalLogs.length > 0 && (
                        <div className="border border-slate-200 dark:border-[#273449] bg-slate-950 rounded-2xl p-4">
                          <div className="flex items-center justify-between mb-2 border-b border-slate-800 pb-2">
                            <div className="flex items-center space-x-2">
                              <Terminal className="w-4 h-4 text-emerald-400" />
                              <h4 className="text-xs font-mono font-bold uppercase tracking-wider text-slate-300">Execution Log</h4>
                            </div>
                            {isJobActive && <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />}
                          </div>
                          <div className="h-36 overflow-y-auto font-mono text-[11px] leading-relaxed text-emerald-400 p-2 space-y-1 bg-slate-900/60 rounded-xl">
                            {terminalLogs.map((log, i) => (
                              <div key={i} className={log.includes('[ERROR]') ? 'text-rose-400 font-bold' : log.includes('[SYSTEM]') ? 'text-cyan-400' : ''}>
                                {log}
                              </div>
                            ))}
                            <div ref={consoleBottomRef} />
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {/* TAB 3: SAVED LEADS */}
                  {activeTab === 'saved' && (
                    <SavedLeadsView
                      onOpenLead={setSelectedLead}
                      onShowToast={showToast}
                      refreshSignal={savedRefreshSignal}
                    />
                  )}

                  {/* TAB 4: ANALYTICS */}
                  {activeTab === 'analytics' && (
                    <div className="max-w-6xl mx-auto">
                      <AnalyticsPage
                        onInspectJob={inspectHistoricalJob}
                        onUseRecommendation={(rec) => {
                          setSelectedGroup(rec.category_group_id);
                          if (taxonomy[rec.category_group_id]) setSubCategories(taxonomy[rec.category_group_id].sub);
                          setChosenSubs(rec.suggested_subcategories || []);
                          setGeoInput(g => ({ ...g, city: rec.suggested_city || g.city }));
                          navigate('workspace');
                          showToast(`Loaded "${rec.category_name}" in ${rec.suggested_city}`);
                        }}
                      />
                    </div>
                  )}

                  {/* TAB 5: SETTINGS */}
                  {activeTab === 'settings' && (
                    <SettingsView
                      themePref={themePref}
                      onChangeTheme={setThemePref}
                      systemHealth={systemHealth}
                      onRefreshHealth={fetchHealth}
                      defaults={defaults}
                      onSaveDefaults={saveDefaults}
                      onShowToast={showToast}
                    />
                  )}
                </main>
          </div>
        )}
      </div>

      {/* Auth Modal */}
      <AuthModal
        isOpen={isAuthOpen}
        onClose={() => setIsAuthOpen(false)}
        onAuthenticated={(u) => {
          setAuthUser(u);
          showToast(`Welcome, ${u.full_name || u.email}`);
        }}
      />

      {/* RAG Support Chatbot */}
      <SupportChatWidget />

      {/* Lead Profile Drawer */}
      <LeadDrawer
        lead={selectedLead}
        onClose={() => setSelectedLead(null)}
        onShowToast={showToast}
        onLeadUpdated={handleLeadUpdated}
      />
    </div>
  );
}

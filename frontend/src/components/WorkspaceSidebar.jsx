import React from 'react';
import {
  Search,
  Terminal,
  Bookmark,
  BarChart3,
  Settings,
  ChevronLeft,
  ChevronRight,
  User,
} from 'lucide-react';

export default function WorkspaceSidebar({
  activeTab,
  setActiveTab,
  isCollapsed,
  setIsCollapsed,
  activeJobId,
  jobStatusText,
  systemHealth,
}) {
  const menuItems = [
    { id: 'dashboard', label: 'My Dashboard', icon: User },
    { id: 'workspace', label: 'Prospecting', icon: Search },
    { id: 'live', label: 'Live Engine', icon: Terminal, badge: activeJobId && (jobStatusText === 'Running' || jobStatusText === 'Queued') },
    { id: 'saved', label: 'Saved Leads', icon: Bookmark },
    { id: 'analytics', label: 'Analytics & ML', icon: BarChart3 },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

  const isHealthy = systemHealth?.status === 'healthy';
  const statusLabel = !systemHealth
    ? 'Checking'
    : isHealthy
    ? 'Online'
    : systemHealth.status === 'not_configured'
    ? 'No API URL'
    : 'Offline';
  const dotColor = !systemHealth ? 'bg-amber-400' : isHealthy ? 'bg-emerald-500' : 'bg-rose-500';

  return (
    <aside
      className={`border-r border-slate-200 dark:border-[#273449] bg-white dark:bg-[#090D18] flex flex-col justify-between transition-all duration-200 shrink-0 ${
        isCollapsed ? 'w-16' : 'w-60'
      }`}
    >
      <div className="p-3 space-y-5">
        <div className="flex items-center justify-between px-1.5 pt-1">
          {!isCollapsed && (
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Workspace
            </span>
          )}
          <button
            onClick={() => setIsCollapsed(!isCollapsed)}
            className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-[#182235] text-slate-400 hover:text-slate-700 dark:hover:text-white transition mx-auto"
            title={isCollapsed ? 'Expand Sidebar' : 'Collapse Sidebar'}
            aria-label={isCollapsed ? 'Expand Sidebar' : 'Collapse Sidebar'}
          >
            {isCollapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          </button>
        </div>

        <nav className="space-y-1" aria-label="Workspace navigation">
          {menuItems.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center rounded-xl p-2.5 text-xs font-semibold transition group ${
                  isActive
                    ? 'bg-indigo-50 dark:bg-[#182235] text-[#635BDB] dark:text-[#7567F8]'
                    : 'text-slate-600 dark:text-[#94A3B8] hover:bg-slate-100 dark:hover:bg-[#111827] hover:text-[#0F172A] dark:hover:text-white'
                } ${isCollapsed ? 'justify-center' : 'justify-between'}`}
                title={isCollapsed ? item.label : undefined}
              >
                <div className="flex items-center space-x-2.5 truncate">
                  <item.icon className="w-4 h-4 shrink-0" />
                  {!isCollapsed && <span className="truncate">{item.label}</span>}
                </div>
                {!isCollapsed && item.badge && (
                  <span className="w-2 h-2 rounded-full bg-emerald-500" />
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {!isCollapsed && (
        <div className="p-3.5 border border-slate-200 dark:border-[#273449] m-3 rounded-xl bg-slate-50 dark:bg-[#111827] space-y-1">
          <div className="flex items-center justify-between text-[11px] font-semibold">
            <span>Engine Core</span>
            <span className="inline-flex items-center space-x-1.5 font-mono text-[10px]">
              <span className={`w-1.5 h-1.5 rounded-full ${dotColor}`} />
              <span className={isHealthy ? 'text-emerald-600 dark:text-emerald-400' : !systemHealth ? 'text-amber-500' : 'text-rose-500'}>
                {statusLabel}
              </span>
            </span>
          </div>
          <p className="text-[10px] text-slate-400">
            {systemHealth?.database === 'sqlite_connected' ? 'SQLite connected' : 'FastAPI + SQLite'}
          </p>
        </div>
      )}
    </aside>
  );
}

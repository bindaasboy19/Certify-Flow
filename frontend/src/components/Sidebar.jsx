import {
  LayoutDashboard,
  PlusCircle,
  FolderKanban,
  Award,
  Users,
  Send,
  BarChart3,
  Settings,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  Mail,
  X,
} from 'lucide-react';

export const NAV_ITEMS = [
  { id: 'dashboard', label: 'Dashboard', Icon: LayoutDashboard },
  { id: 'studio', label: 'Create Project', Icon: PlusCircle },
  { id: 'projects', label: 'My Projects', Icon: FolderKanban },
  { id: 'templates', label: 'Certificate Templates', Icon: Award },
  { id: 'recipients', label: 'Recipients', Icon: Users },
  { id: 'campaigns', label: 'Email Campaigns', Icon: Send },
  { id: 'analytics', label: 'Analytics', Icon: BarChart3 },
  { id: 'settings', label: 'Settings', Icon: Settings },
];

export default function Sidebar({
  activeView,
  onNavigate,
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
  health,
  campaignsCount,
  templatesCount,
}) {
  const renderNavContent = (isMobile = false) => (
    <div className="flex h-full flex-col bg-[#172554] text-white select-none">
      {/* Brand Header */}
      <div className="flex items-center justify-between px-4 py-5 border-b border-white/10">
        <button
          type="button"
          onClick={() => {
            onNavigate('dashboard');
            if (isMobile) onCloseMobile();
          }}
          className="flex items-center gap-3 text-left min-w-0"
        >
          <div className="h-9 w-9 shrink-0 rounded-xl bg-gradient-to-br from-[#3B5BDB] to-[#2740A6] border border-[#D6B56D]/40 flex items-center justify-center shadow-sm">
            <Award className="w-5 h-5 text-[#D6B56D]" />
          </div>
          {(!collapsed || isMobile) && (
            <div className="min-w-0">
              <span className="font-serif-display text-lg font-semibold tracking-tight text-white block leading-none">
                Certify
              </span>
              <span className="text-[10px] uppercase tracking-widest text-[#D6B56D] font-semibold mt-1 block">
                Certificate Studio
              </span>
            </div>
          )}
        </button>

        {isMobile ? (
          <button
            type="button"
            onClick={onCloseMobile}
            className="rounded-lg p-1.5 text-slate-300 hover:bg-white/10 hover:text-white"
            aria-label="Close navigation menu"
          >
            <X className="w-5 h-5" />
          </button>
        ) : (
          <button
            type="button"
            onClick={onToggleCollapse}
            className="hidden lg:inline-flex rounded-lg p-1.5 text-slate-300 hover:bg-white/10 hover:text-white transition"
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          </button>
        )}
      </div>

      {/* Navigation Links */}
      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
        {NAV_ITEMS.map(({ id, label, Icon }) => {
          const active = activeView === id;
          let badge = null;
          if (id === 'projects' && campaignsCount > 0) badge = campaignsCount;
          if (id === 'templates' && templatesCount > 0) badge = templatesCount;

          return (
            <button
              key={id}
              type="button"
              title={collapsed && !isMobile ? label : undefined}
              onClick={() => {
                onNavigate(id);
                if (isMobile) onCloseMobile();
              }}
              className={`group relative w-full flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all duration-200 ${
                active
                  ? 'bg-[#3B5BDB] text-white shadow-[0_4px_14px_rgba(59,91,219,0.45)]'
                  : 'text-slate-300 hover:bg-white/8 hover:text-white'
              } ${collapsed && !isMobile ? 'justify-center px-2' : ''}`}
            >
              {active && (
                <span className="absolute left-0 top-2 bottom-2 w-1 rounded-r-full bg-[#D6B56D]" />
              )}
              <Icon
                className={`w-[18px] h-[18px] shrink-0 transition-transform duration-200 group-hover:scale-105 ${
                  active ? 'text-[#D6B56D]' : 'text-slate-300 group-hover:text-white'
                }`}
              />
              {(!collapsed || isMobile) && (
                <>
                  <span className="flex-1 text-left truncate">{label}</span>
                  {badge !== null && (
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-semibold tabular-nums ${
                        active ? 'bg-white/20 text-white' : 'bg-white/10 text-slate-200'
                      }`}
                    >
                      {badge}
                    </span>
                  )}
                </>
              )}
            </button>
          );
        })}
      </nav>

      {/* Bottom Simple Status */}
      <div className="p-3 border-t border-white/10">
        <div
          className={`rounded-xl bg-white/5 border border-white/10 p-2.5 text-[11px] ${
            collapsed && !isMobile ? 'flex flex-col items-center gap-2' : 'space-y-1.5'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-slate-300">
              <CheckCircle2 className="w-3.5 h-3.5 text-[#D6B56D]" />
              {(!collapsed || isMobile) && <span>System Online</span>}
            </span>
            <span
              className={`h-2 w-2 rounded-full ${
                health?.db?.readyState === 1 ? 'bg-emerald-400' : 'bg-rose-400'
              }`}
            />
          </div>

          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-slate-300">
              <Mail className="w-3.5 h-3.5 text-[#D6B56D]" />
              {(!collapsed || isMobile) && (
                <span>{health?.mail?.smtpConfigured ? 'Email Ready' : 'Test Mode'}</span>
              )}
            </span>
            <span
              className={`h-2 w-2 rounded-full ${
                health?.mail?.smtpConfigured ? 'bg-emerald-400' : 'bg-amber-400'
              }`}
            />
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <>
      <aside
        className={`hidden lg:block shrink-0 transition-all duration-300 ease-out sticky top-0 h-screen z-30 ${
          collapsed ? 'w-[78px]' : 'w-64'
        }`}
      >
        {renderNavContent(false)}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-[#172554]/50 backdrop-blur-xs"
            onClick={onCloseMobile}
          />
          <aside className="relative w-64 max-w-[82vw] h-full shadow-2xl z-10">
            {renderNavContent(true)}
          </aside>
        </div>
      )}
    </>
  );
}

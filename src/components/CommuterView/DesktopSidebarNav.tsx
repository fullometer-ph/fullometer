import React from 'react';
import { useApp } from '../../context/AppContext';
import { getCommuterCopy } from '../../utils/i18n';
import { Bus, GitBranch, Map as MapIcon, Bookmark, ArrowLeftRight } from 'lucide-react';

export const DesktopSidebarNav: React.FC = () => {
  const {
    commuterTab,
    setCommuterTab,
    selectedTerminalId,
    setSelectedTerminalId,
    terminals,
    favoriteRouteIds,
    favoriteStopIds,
    language,
    playChime,
  } = useApp();

  const t = getCommuterCopy(language);
  const savedCount = favoriteRouteIds.length + favoriteStopIds.length;

  const tabs: Array<{
    id: 'rides' | 'routes' | 'map' | 'saved';
    label: string;
    icon: React.ReactNode;
    badge?: number;
  }> = [
    { id: 'rides', label: t.tabRides, icon: <Bus className="w-5 h-5 shrink-0" aria-hidden="true" /> },
    { id: 'routes', label: t.tabRoutes, icon: <GitBranch className="w-5 h-5 shrink-0" aria-hidden="true" /> },
    { id: 'map', label: t.tabMap, icon: <MapIcon className="w-5 h-5 shrink-0" aria-hidden="true" /> },
    {
      id: 'saved',
      label: t.tabSaved,
      icon: <Bookmark className="w-5 h-5 shrink-0" aria-hidden="true" />,
      badge: savedCount > 0 ? savedCount : undefined,
    },
  ];

  return (
    <aside
      aria-label="Commuter navigation"
      className="hidden lg:flex lg:flex-col lg:w-60 lg:shrink-0 gap-4 sticky top-20 self-start"
    >
      <nav className="bg-[var(--surface)] border border-[var(--line)] rounded-2xl p-2 space-y-1">
        {tabs.map((tab) => {
          const isActive = commuterTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                playChime('click');
                setCommuterTab(tab.id);
              }}
              aria-current={isActive ? 'page' : undefined}
              className={`w-full min-h-[44px] px-3.5 rounded-xl flex items-center justify-between gap-2 text-[15px] font-semibold transition cursor-pointer ${
                isActive
                  ? 'bg-[var(--brand-700)] text-white'
                  : 'text-[var(--ink)] hover:bg-[var(--accent-soft)]'
              }`}
            >
              <span className="flex items-center gap-3 min-w-0">
                {tab.icon}
                <span className="truncate">{tab.label}</span>
              </span>
              {tab.badge !== undefined && (
                <span
                  className={`text-[12px] font-semibold tabular-nums px-2 py-0.5 rounded-md ${
                    isActive
                      ? 'bg-white/20 text-white'
                      : 'bg-[var(--accent-soft)] text-[var(--ink)]'
                  }`}
                >
                  {tab.badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Direction Quick Switch */}
      <div className="bg-[var(--surface)] border border-[var(--line)] rounded-2xl p-3.5 space-y-2.5">
        <div className="flex items-center gap-2 text-[14px] font-semibold text-[var(--ink-muted)]">
          <ArrowLeftRight className="w-4 h-4 text-[var(--accent)] shrink-0" aria-hidden="true" />
          <span>Direction</span>
        </div>
        <div className="space-y-1.5">
          {terminals.map((term) => {
            const isActive = term.terminal_id === selectedTerminalId;
            const label =
              term.terminal_id === 'term-bauan-pob'
                ? 'Bauan → Batangas'
                : 'Batangas → Bauan';
            return (
              <button
                key={term.terminal_id}
                type="button"
                onClick={() => {
                  playChime('click');
                  setSelectedTerminalId(term.terminal_id);
                }}
                aria-pressed={isActive}
                className={`w-full min-h-[44px] px-3 rounded-xl text-left text-[14px] font-semibold border transition cursor-pointer ${
                  isActive
                    ? 'bg-[var(--accent-soft)] border-[var(--accent)] text-[var(--ink)]'
                    : 'bg-transparent border-[var(--line)] text-[var(--ink-muted)] hover:text-[var(--ink)]'
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>
      </div>
    </aside>
  );
};

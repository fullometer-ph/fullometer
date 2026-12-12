import React from 'react';
import { useApp } from '../../context/AppContext';
import { getCommuterCopy } from '../../utils/i18n';
import { Bus, GitBranch, Map as MapIcon, Bookmark } from 'lucide-react';

export const MobileBottomNav: React.FC = () => {
  const {
    commuterTab,
    setCommuterTab,
    favoriteRouteIds,
    favoriteStopIds,
    language,
    triggerHaptic,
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
    <nav
      aria-label="Mobile navigation"
      className="lg:hidden fixed bottom-0 left-0 right-0 z-30 h-14 bg-[var(--surface)] border-t border-[var(--line)] px-2 flex items-center justify-around gap-1 shadow-[0_-2px_10px_rgba(5,60,78,0.08)]"
    >
      {tabs.map((tab) => {
        const isActive = commuterTab === tab.id;
        return (
          <button
            key={tab.id}
            type="button"
            onClick={() => {
              triggerHaptic(8);
              playChime('click');
              setCommuterTab(tab.id);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            aria-current={isActive ? 'page' : undefined}
            className={`relative flex-1 min-h-[44px] px-2 rounded-xl flex flex-col items-center justify-center gap-0.5 text-[12px] font-semibold transition cursor-pointer ${
              isActive
                ? 'text-[var(--accent)] bg-[var(--accent-soft)]'
                : 'text-[var(--ink-muted)] hover:bg-[var(--accent-soft)]/50'
            }`}
          >
            <span className="relative">
              {tab.icon}
              {tab.badge !== undefined && (
                <span className="absolute -top-1 -right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-[var(--accent)] text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                  {tab.badge}
                </span>
              )}
            </span>
            <span className="leading-none whitespace-nowrap">{tab.label}</span>
          </button>
        );
      })}
    </nav>
  );
};

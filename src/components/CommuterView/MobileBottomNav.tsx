import React from 'react';
import { useApp } from '../../context/AppContext';
import { getCommuterCopy } from '../../utils/i18n';
import { Bus, Map as MapIcon, Flame, Star } from 'lucide-react';

export const MobileBottomNav: React.FC = () => {
  const {
    commuterTab,
    setCommuterTab,
    language,
    triggerHaptic,
    playChime,
  } = useApp();

  const t = getCommuterCopy(language);

  const tabs: Array<{
    id: 'rides' | 'map' | 'hotspots' | 'favorites';
    label: string;
    icon: React.ReactNode;
  }> = [
    { id: 'rides', label: t.tabRides, icon: <Bus className="w-5 h-5 shrink-0" aria-hidden="true" /> },
    { id: 'map', label: t.tabMap, icon: <MapIcon className="w-5 h-5 shrink-0" aria-hidden="true" /> },
    { id: 'hotspots', label: t.tabHotspots, icon: <Flame className="w-5 h-5 shrink-0" aria-hidden="true" /> },
    { id: 'favorites', label: t.tabFavorites, icon: <Star className="w-5 h-5 shrink-0" aria-hidden="true" /> },
  ];

  return (
    <nav
      aria-label="Mobile navigation"
      className="sm:hidden fixed bottom-0 left-0 right-0 z-30 h-14 bg-white border-t border-[#E3EEF1] px-2 flex items-center justify-around gap-1 shadow-[0_-2px_10px_rgba(11,60,76,0.06)]"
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
            className={`flex-1 min-h-[44px] px-2 rounded-xl flex flex-col items-center justify-center gap-0.5 text-[12px] font-medium transition cursor-pointer ${
              isActive
                ? 'text-[#0A5A70] bg-[#EAF6F8] font-semibold'
                : 'text-[#3F5F6B] hover:bg-[#F6FAFB]'
            }`}
          >
            {tab.icon}
            <span className="leading-none">{tab.label}</span>
          </button>
        );
      })}
    </nav>
  );
};

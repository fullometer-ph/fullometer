import React from 'react';
import { useApp } from '../../context/AppContext';
import { Search, Map as MapIcon, LayoutList, PlusCircle } from 'lucide-react';

export const MobileBottomNav: React.FC = () => {
  const {
    commuterViewMode,
    setCommuterViewMode,
    setIsSearchSheetOpen,
    setIsQuickReportSheetOpen,
    triggerHaptic,
    playChime,
  } = useApp();

  return (
    <nav
      aria-label="Mobile quick actions"
      className="sm:hidden fixed bottom-0 left-0 right-0 z-30 h-14 bg-white/95 backdrop-blur-md border-t border-slate-200 px-2.5 flex items-center justify-between gap-2 shadow-[0_-4px_16px_rgba(10,90,112,0.08)]"
    >
      <button
        type="button"
        onClick={() => {
          triggerHaptic(10);
          playChime('click');
          setIsSearchSheetOpen(true);
        }}
        className="flex-1 min-h-[44px] px-2.5 rounded-xl text-[#0A5A70] hover:bg-[#EAF6F8] active:scale-[0.98] text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer"
      >
        <Search className="w-4 h-4 shrink-0" />
        <span>Search</span>
      </button>

      <button
        type="button"
        onClick={() => {
          triggerHaptic(10);
          playChime('click');
          setCommuterViewMode(commuterViewMode === 'list' ? 'map' : 'list');
        }}
        className="flex-1 min-h-[44px] px-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 active:scale-[0.98] text-slate-800 text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer"
      >
        {commuterViewMode === 'list' ? (
          <>
            <MapIcon className="w-4 h-4 text-[#0A5A70] shrink-0" />
            <span>Map View</span>
          </>
        ) : (
          <>
            <LayoutList className="w-4 h-4 text-[#0A5A70] shrink-0" />
            <span>List View</span>
          </>
        )}
      </button>

      <button
        type="button"
        onClick={() => {
          triggerHaptic(12);
          playChime('click');
          setIsQuickReportSheetOpen(true);
        }}
        className="flex-[1.2] min-h-[44px] px-3 rounded-xl bg-[#0A5A70] hover:bg-[#08485A] active:scale-[0.98] text-white text-xs font-extrabold flex items-center justify-center gap-1.5 transition shadow-xs cursor-pointer"
      >
        <PlusCircle className="w-4 h-4 text-[#19D3A2] shrink-0" />
        <span>Quick Report</span>
      </button>
    </nav>
  );
};

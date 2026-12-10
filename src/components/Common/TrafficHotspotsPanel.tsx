import React, { useMemo, useState } from 'react';
import { useApp } from '../../context/AppContext';
import {
  TRAFFIC_LEVEL_META,
  formatLastUpdatedAgo,
  getBestTimeToLeaveSummary,
} from '../../utils/trafficEngine';
import { getCommuterCopy } from '../../utils/i18n';
import {
  Clock,
  MapPin,
  RefreshCw,
  ChevronDown,
  ChevronUp,
  WifiOff,
  AlertTriangle,
} from 'lucide-react';

interface TrafficHotspotsPanelProps {
  compact?: boolean;
  initialExpanded?: boolean;
  onHotspotSelect?: (hotspotId: string) => void;
}

export const TrafficHotspotsPanel: React.FC<TrafficHotspotsPanelProps> = ({
  compact = false,
  initialExpanded = false,
  onHotspotSelect,
}) => {
  const {
    hotspotsLive,
    selectedHotspotId,
    setSelectedHotspotId,
    focusHotspotOnMap,
    trafficUpdatedAtMs,
    currentTimeMs,
    trafficApiStatus,
    trafficSimMode,
    trafficError,
    forceRefreshTraffic,
    language,
    playChime,
  } = useApp();

  const t = getCommuterCopy(language);
  const [showAllHotspots, setShowAllHotspots] = useState<boolean>(initialExpanded);
  const [expandedRowId, setExpandedRowId] = useState<string | null>(null);

  const isOffline = typeof navigator !== 'undefined' && !navigator.onLine;
  const lastUpdatedLabel = formatLastUpdatedAgo(trafficUpdatedAtMs, currentTimeMs);

  const selectedHotspot = useMemo(
    () => hotspotsLive.find((h) => h.id === selectedHotspotId) || hotspotsLive[0],
    [hotspotsLive, selectedHotspotId]
  );

  const leaveTip = useMemo(() => getBestTimeToLeaveSummary(hotspotsLive), [hotspotsLive]);

  const visibleHotspots = showAllHotspots ? hotspotsLive : hotspotsLive.slice(0, 3);
  const maxDelay = Math.max(2.5, ...hotspotsLive.map((h) => h.delayMinsPerKm));

  const dataModeLabel =
    trafficSimMode !== 'auto'
      ? t.demoDataLabel
      : trafficApiStatus === 'live'
      ? t.liveLabel
      : t.estimatedLabel;

  const handleSelectHotspot = (hotspotId: string) => {
    playChime('click');
    setSelectedHotspotId(hotspotId);
    setExpandedRowId((prev) => (prev === hotspotId ? null : hotspotId));
    if (onHotspotSelect) {
      onHotspotSelect(hotspotId);
    }
  };

  return (
    <section
      aria-label={t.trafficTitle}
      className="bg-white rounded-2xl border border-[#E3EEF1] p-4 sm:p-5 space-y-4"
    >
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-[18px] font-semibold text-[#0B3C4C]">
              {t.trafficTitle}
            </h2>
            <span
              className={`px-2.5 py-0.5 rounded-full text-[12px] font-medium border ${
                trafficApiStatus === 'live' && trafficSimMode === 'auto'
                  ? 'bg-[#EAFBF0] text-[#166534] border-[#BBF7D0]'
                  : 'bg-[#F6FAFB] text-[#3F5F6B] border-[#E3EEF1]'
              }`}
            >
              {dataModeLabel}
            </span>
          </div>
          <p className="text-[13px] text-[#3F5F6B] tabular-nums">
            Last updated {lastUpdatedLabel}
          </p>
        </div>

        <button
          type="button"
          onClick={forceRefreshTraffic}
          aria-label="Refresh traffic hotspots"
          className="min-h-[44px] px-3.5 rounded-xl border border-[#E3EEF1] hover:border-[#0A5A70] text-[13px] font-semibold text-[#0B3C4C] inline-flex items-center gap-1.5 cursor-pointer transition shrink-0"
        >
          <RefreshCw
            className={`w-4 h-4 text-[#0A5A70] shrink-0 ${
              trafficApiStatus === 'loading' ? 'animate-spin' : ''
            }`}
            aria-hidden="true"
          />
          <span>Refresh</span>
        </button>
      </div>

      {/* Offline / Friendly Error Banner with Try again */}
      {(isOffline || trafficError) && (
        <div
          role="alert"
          className="p-3 rounded-xl bg-[#FEF7E6] border border-[#FDE68A] text-[#92400E] text-[13px] flex flex-wrap items-center justify-between gap-2"
        >
          <div className="flex items-start gap-2 min-w-0">
            {isOffline ? (
              <WifiOff className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            ) : (
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            )}
            <span>
              {isOffline
                ? 'Offline — showing saved corridor estimates.'
                : 'Live traffic data is temporarily unavailable. Using recent estimates.'}
            </span>
          </div>
          <button
            type="button"
            onClick={forceRefreshTraffic}
            className="min-h-[36px] px-3 rounded-lg border border-[#92400E] text-[#92400E] font-semibold text-[13px] hover:bg-black/5 cursor-pointer shrink-0"
          >
            {t.tryAgain}
          </button>
        </div>
      )}

      {/* Consistent Leave-Window Tip */}
      <div className="p-3.5 rounded-xl bg-[#F6FAFB] border border-[#E3EEF1] flex items-start gap-2.5">
        <Clock className="w-4 h-4 text-[#0A5A70] shrink-0 mt-0.5" aria-hidden="true" />
        <div className="min-w-0 space-y-0.5">
          <p className="text-[14px] font-semibold text-[#0B3C4C]">{leaveTip.headline}</p>
          <p className="text-[13px] text-[#3F5F6B] leading-snug">{leaveTip.detail}</p>
        </div>
      </div>

      {/* Ranked Hotspots + Time-of-Day Chart */}
      {hotspotsLive.length === 0 ? (
        <div className="p-6 text-center rounded-xl bg-[#F6FAFB] border border-[#E3EEF1] space-y-2">
          <p className="text-[14px] text-[#3F5F6B]">No traffic hotspot estimates yet.</p>
          <button
            type="button"
            onClick={forceRefreshTraffic}
            className="min-h-[40px] px-4 rounded-xl border border-[#0A5A70] text-[#0A5A70] text-[13px] font-semibold cursor-pointer"
          >
            {t.tryAgain}
          </button>
        </div>
      ) : (
        <div className={`grid gap-4 ${compact ? 'grid-cols-1' : 'grid-cols-1 lg:grid-cols-12'}`}>
          {/* Left: Top 3 Hotspots (or All) — No Nested Scroll Box */}
          <div className={compact ? 'space-y-2.5' : 'lg:col-span-7 space-y-2.5'}>
            <div className="divide-y divide-[#E3EEF1] border border-[#E3EEF1] rounded-2xl overflow-hidden">
              {visibleHotspots.map((h, index) => {
                const isSelected = selectedHotspot?.id === h.id;
                const isRowExpanded = expandedRowId === h.id;
                const isWorseThanNormal = h.level !== 'smooth';
                const delayBarPct = Math.min(100, Math.round((h.delayMinsPerKm / maxDelay) * 100));

                return (
                  <div
                    key={h.id}
                    className={`p-3.5 transition-colors ${
                      isSelected ? 'bg-[#F6FAFB]' : 'bg-white'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => handleSelectHotspot(h.id)}
                      aria-expanded={isRowExpanded}
                      className="w-full text-left flex items-center justify-between gap-3 cursor-pointer"
                    >
                      <div className="min-w-0 flex-1 space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-[13px] font-semibold text-[#3F5F6B] tabular-nums">
                            #{index + 1}
                          </span>
                          <span className="text-[15px] font-semibold text-[#0B3C4C] truncate">
                            {h.name}
                          </span>
                          {isWorseThanNormal && (
                            <span
                              className={`px-2 py-0.5 rounded-lg border text-[12px] font-semibold ${
                                h.level === 'heavy' || h.level === 'standstill'
                                  ? 'bg-[#FDECEC] text-[#991B1B] border-[#FECACA]'
                                  : 'bg-[#FEF7E6] text-[#92400E] border-[#FDE68A]'
                              }`}
                            >
                              {TRAFFIC_LEVEL_META[h.level].label}
                            </span>
                          )}
                        </div>

                        {/* Delay text + thin neutral bar */}
                        <div className="flex items-center gap-3">
                          <div className="w-28 h-1.5 rounded-full bg-[#E3EEF1] overflow-hidden shrink-0">
                            <div
                              className="h-full bg-[#3F5F6B] rounded-full"
                              style={{ width: `${Math.max(8, delayBarPct)}%` }}
                            />
                          </div>
                          <span className="text-[13px] font-medium text-[#3F5F6B] tabular-nums">
                            +{h.delayMinsPerKm.toFixed(1)} min/km
                          </span>
                        </div>
                      </div>

                      <span className="text-[#3F5F6B] shrink-0">
                        {isRowExpanded ? (
                          <ChevronUp className="w-4 h-4" aria-hidden="true" />
                        ) : (
                          <ChevronDown className="w-4 h-4" aria-hidden="true" />
                        )}
                      </span>
                    </button>

                    {/* Expanded Row Details */}
                    {isRowExpanded && (
                      <div className="mt-3 pt-2.5 border-t border-[#E3EEF1] flex flex-wrap items-center justify-between gap-2 text-[13px] text-[#3F5F6B] tabular-nums">
                        <span>
                          {h.currentSpeedKph}/{h.freeFlowSpeedKph} km/h · {h.nearbyPunoCount} Puno ·{' '}
                          {h.nearbyQueueCount} bays
                        </span>
                        <button
                          type="button"
                          onClick={() => focusHotspotOnMap(h.id)}
                          className="min-h-[36px] px-3 rounded-lg border border-[#0A5A70] text-[#0A5A70] text-[13px] font-semibold inline-flex items-center gap-1 cursor-pointer hover:bg-[#EAF6F8]"
                        >
                          <MapPin className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span>View on Map</span>
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {hotspotsLive.length > 3 && (
              <button
                type="button"
                onClick={() => setShowAllHotspots((s) => !s)}
                className="min-h-[44px] px-3 rounded-xl text-[14px] font-semibold text-[#0A5A70] hover:bg-[#EAF6F8] cursor-pointer transition"
              >
                {showAllHotspots
                  ? t.hideHotspots
                  : `${t.seeAllHotspots} (${hotspotsLive.length})`}
              </button>
            )}
          </div>

          {/* Right: 3-Color Hourly Chart (No top gap, current hour highlighted, consistent window tip) */}
          {selectedHotspot && (
            <div
              className={`${
                compact ? '' : 'lg:col-span-5'
              } rounded-2xl border border-[#E3EEF1] bg-[#F6FAFB] p-4 space-y-3 flex flex-col justify-between`}
            >
              <div className="space-y-1">
                <span className="text-[12px] font-semibold text-[#3F5F6B]">
                  Hourly pattern
                </span>
                <h3 className="text-[16px] font-semibold text-[#0B3C4C] leading-snug">
                  {selectedHotspot.shortName}
                </h3>
                <p className="text-[13px] text-[#3F5F6B]">
                  Peak hours: {leaveTip.peakWindowText}
                </p>
              </div>

              {/* Direct-height 3-color bar chart */}
              <div className="bg-white p-3 rounded-xl border border-[#E3EEF1] space-y-2">
                <div className="h-24 w-full flex items-end gap-1">
                  {selectedHotspot.hourlyProfile.map((pt) => {
                    const isCurrentHr = pt.hour === new Date(currentTimeMs).getHours();
                    const barColor =
                      pt.level === 'heavy' || pt.level === 'standstill'
                        ? '#E5533D'
                        : pt.level === 'slow'
                        ? '#F5B53D'
                        : '#16A34A';
                    return (
                      <div
                        key={pt.hour}
                        className="flex-1 h-full flex flex-col items-center justify-end"
                        title={`${pt.label}: ${TRAFFIC_LEVEL_META[pt.level].label}`}
                      >
                        <div className="w-full h-full flex items-end">
                          <div
                            className={`w-full rounded-t-sm transition-all ${
                              isCurrentHr ? 'ring-2 ring-[#0B3C4C]' : ''
                            }`}
                            style={{
                              height: `${Math.max(12, pt.score)}%`,
                              backgroundColor: barColor,
                            }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* X-axis labels every 3 hours */}
                <div className="flex items-center gap-1 text-[11px] text-[#3F5F6B] tabular-nums">
                  {selectedHotspot.hourlyProfile.map((pt) => {
                    const isCurrentHr = pt.hour === new Date(currentTimeMs).getHours();
                    const showLabel = pt.hour % 3 === 2 || isCurrentHr;
                    return (
                      <span
                        key={pt.hour}
                        className={`flex-1 text-center leading-none ${
                          isCurrentHr ? 'font-semibold text-[#0B3C4C]' : ''
                        }`}
                      >
                        {showLabel ? pt.label : ''}
                      </span>
                    );
                  })}
                </div>
              </div>

              <p className="text-[13px] font-medium text-[#166534] bg-[#EAFBF0] border border-[#BBF7D0] px-3 py-2 rounded-xl">
                {selectedHotspot.bestTimeToLeave}
              </p>
            </div>
          )}
        </div>
      )}
    </section>
  );
};

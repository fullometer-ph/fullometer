import React, { useMemo } from 'react';
import { useApp } from '../../context/AppContext';
import {
  TRAFFIC_LEVEL_META,
  formatLastUpdatedAgo,
  getBestTimeToLeaveSummary,
} from '../../utils/trafficEngine';
import {
  Activity,
  AlertTriangle,
  Clock,
  Compass,
  Gauge,
  MapPin,
  RefreshCw,
  TrendingUp,
  WifiOff,
} from 'lucide-react';

interface TrafficHotspotsPanelProps {
  compact?: boolean;
  onHotspotSelect?: (hotspotId: string) => void;
}

export const TrafficHotspotsPanel: React.FC<TrafficHotspotsPanelProps> = ({
  compact = false,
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
    playChime,
  } = useApp();

  const isOffline = typeof navigator !== 'undefined' && !navigator.onLine;
  const lastUpdatedLabel = formatLastUpdatedAgo(trafficUpdatedAtMs, currentTimeMs);

  const selectedHotspot = useMemo(
    () => hotspotsLive.find((h) => h.id === selectedHotspotId) || hotspotsLive[0],
    [hotspotsLive, selectedHotspotId]
  );

  const leaveTip = useMemo(() => getBestTimeToLeaveSummary(hotspotsLive), [hotspotsLive]);

  const handleSelectHotspot = (hotspotId: string, panMap = false) => {
    playChime('click');
    setSelectedHotspotId(hotspotId);
    if (onHotspotSelect) {
      onHotspotSelect(hotspotId);
    } else if (panMap) {
      focusHotspotOnMap(hotspotId);
    }
  };

  return (
    <section
      aria-label="Traffic and Congestion Hotspots"
      className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden"
    >
      {/* Header */}
      <div className="p-3.5 sm:p-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2.5 bg-gradient-to-r from-cyan-950 to-cyan-900 text-white">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <Activity className="w-4 h-4 text-emerald-300 shrink-0" />
            <h3 className="text-sm sm:text-base font-black tracking-tight">
              Traffic &amp; Congestion Hotspots (BW Line)
            </h3>
            <span className="px-2 py-0.5 rounded-md bg-cyan-800 border border-cyan-600/60 text-[10px] font-bold text-cyan-100 uppercase">
              {trafficSimMode !== 'auto'
                ? `Simulated: ${trafficSimMode}`
                : trafficApiStatus === 'live'
                ? 'Routes API Live'
                : trafficApiStatus === 'cached'
                ? 'Routes Cached'
                : 'Live Corridor Model'}
            </span>
          </div>
          <p className="text-[11px] text-cyan-200 mt-0.5 flex flex-wrap items-center gap-2">
            <span>Last updated {lastUpdatedLabel}</span>
            <span className="text-cyan-500" aria-hidden="true">
              ·
            </span>
            <span>Auto-refreshes every 60s</span>
          </p>
        </div>

        <button
          type="button"
          onClick={forceRefreshTraffic}
          className="w-full sm:w-auto px-3 py-2 min-h-[44px] rounded-xl bg-cyan-800 hover:bg-cyan-700 text-cyan-50 border border-cyan-600/70 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition shrink-0"
        >
          <RefreshCw
            className={`w-3.5 h-3.5 shrink-0 ${
              trafficApiStatus === 'loading' ? 'animate-spin' : ''
            }`}
          />
          <span>Refresh</span>
        </button>
      </div>

      {/* Offline / Error Non-Blocking Status Banner */}
      {(isOffline || trafficError) && (
        <div className="px-3.5 py-2.5 bg-amber-50 border-b border-amber-200 text-amber-950 text-xs flex items-start gap-2">
          {isOffline ? (
            <WifiOff className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
          ) : (
            <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
          )}
          <div className="min-w-0">
            <p className="font-bold">
              {isOffline
                ? 'Offline Mode — Showing saved corridor congestion snapshots'
                : 'Live Routes Traffic Unavailable — Using cached speeds & Puno reports'}
            </p>
            {trafficError && (
              <p className="text-[11px] text-amber-900 break-words mt-0.5">{trafficError}</p>
            )}
          </div>
        </div>
      )}

      {/* Best Time to Leave Guidance */}
      <div className="mx-3.5 sm:mx-4 mt-3.5 p-3 rounded-xl bg-cyan-50 border border-cyan-200 flex items-start gap-2.5">
        <Clock className="w-4 h-4 text-cyan-700 shrink-0 mt-0.5" />
        <div className="min-w-0 text-xs">
          <p className="font-extrabold text-cyan-950">{leaveTip.headline}</p>
          <p className="text-[11px] text-cyan-900/80 mt-0.5 leading-snug">{leaveTip.detail}</p>
        </div>
      </div>

      {/* Content Split: Ranked Most Congested Now + Selected Hotspot Hour-by-Hour Pattern */}
      {hotspotsLive.length === 0 ? (
        <div className="p-8 text-center text-xs text-slate-500">
          No traffic hotspot telemetry available yet. Tap Refresh or enable Traffic on the map.
        </div>
      ) : (
        <div className={`p-3.5 sm:p-4 grid gap-4 ${compact ? 'grid-cols-1' : 'grid-cols-1 lg:grid-cols-12'}`}>
          {/* Ranked Most Congested Now */}
          <div className={compact ? 'space-y-2' : 'lg:col-span-7 space-y-2'}>
            <div className="flex items-center justify-between gap-2 pb-1">
              <h4 className="text-xs font-black uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                <TrendingUp className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                <span>Most Congested Now (Ranked 0–100)</span>
              </h4>
              <span className="text-[11px] text-slate-500 font-medium">
                Tap to inspect &amp; zoom map
              </span>
            </div>

            <div className="space-y-2 max-h-[340px] overflow-y-auto no-scrollbar pr-0.5">
              {hotspotsLive.map((h, index) => {
                const meta = TRAFFIC_LEVEL_META[h.level];
                const isSelected = selectedHotspot?.id === h.id;
                return (
                  <div
                    key={h.id}
                    className={`rounded-xl border p-2.5 sm:p-3 transition ${
                      isSelected
                        ? 'bg-cyan-50/70 border-cyan-500 ring-1 ring-cyan-500/40'
                        : 'bg-white border-slate-200 hover:border-cyan-300'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => handleSelectHotspot(h.id, true)}
                        className="flex items-start gap-2.5 text-left min-w-0 flex-1 cursor-pointer"
                      >
                        <span
                          className={`w-6 h-6 rounded-lg text-[11px] font-black flex items-center justify-center shrink-0 mt-0.5 ${
                            index === 0 && h.congestionScore >= 60
                              ? 'bg-red-600 text-white'
                              : 'bg-slate-100 text-slate-800'
                          }`}
                        >
                          #{index + 1}
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-extrabold text-xs sm:text-sm text-slate-900 break-words">
                              {h.name}
                            </span>
                            <span
                              className={`px-1.5 py-0.5 rounded-md border text-[10px] font-extrabold ${meta.badgeClass}`}
                            >
                              {meta.label}
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-600 mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono tabular-nums">
                            <span>
                              {h.currentSpeedKph}/{h.freeFlowSpeedKph} km/h
                            </span>
                            <span className="text-slate-300" aria-hidden="true">
                              ·
                            </span>
                            <span>+{h.delayMinsPerKm.toFixed(1)} min/km</span>
                            <span className="text-slate-300" aria-hidden="true">
                              ·
                            </span>
                            <span className="font-sans">
                              {h.nearbyPunoCount} Puno · {h.nearbyQueueCount} bays
                            </span>
                          </div>
                        </div>
                      </button>

                      <div className="flex flex-col items-end gap-1 shrink-0">
                        <span
                          className="font-mono tabular-nums font-black text-base leading-none"
                          style={{ color: meta.colorHex }}
                        >
                          {h.congestionScore}
                        </span>
                        <button
                          type="button"
                          onClick={() => focusHotspotOnMap(h.id)}
                          className="inline-flex items-center gap-1 text-[10px] font-bold text-cyan-700 hover:text-cyan-950 cursor-pointer py-0.5 px-1.5 rounded bg-cyan-50 hover:bg-cyan-100 transition"
                        >
                          <MapPin className="w-3 h-3 shrink-0" />
                          <span>Map</span>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Selected Hotspot Pattern & Hour-by-Hour Bar Chart */}
          {selectedHotspot && (
            <div
              className={`${
                compact ? '' : 'lg:col-span-5'
              } rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-3 flex flex-col justify-between`}
            >
              <div className="space-y-1.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <span className="text-[10px] font-black uppercase tracking-wider text-cyan-700 block">
                      Time-of-Day Pattern
                    </span>
                    <h4 className="font-black text-sm text-cyan-950 leading-snug">
                      {selectedHotspot.name}
                    </h4>
                  </div>
                  <button
                    type="button"
                    onClick={() => focusHotspotOnMap(selectedHotspot.id)}
                    className="px-2.5 py-1.5 min-h-[34px] rounded-lg bg-cyan-700 hover:bg-cyan-800 text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer shrink-0"
                  >
                    <Compass className="w-3.5 h-3.5 shrink-0" />
                    <span>Center Map</span>
                  </button>
                </div>

                <p className="text-xs font-bold text-amber-900 bg-amber-50 border border-amber-200 px-2.5 py-1.5 rounded-lg">
                  {selectedHotspot.recurringPeakLabel}
                </p>

                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-slate-600">
                  <span className="inline-flex items-center gap-1 font-semibold text-slate-800">
                    <Gauge className="w-3.5 h-3.5 text-cyan-600 shrink-0" />
                    Score {selectedHotspot.congestionScore}/100
                  </span>
                  <span className="text-slate-300" aria-hidden="true">
                    ·
                  </span>
                  <span>Routes: {selectedHotspot.routes.join(', ')}</span>
                </div>
              </div>

              {/* Hour-by-Hour Bar Chart (5 AM - 9 PM) */}
              <div className="space-y-1.5 pt-1">
                <div className="flex items-center justify-between text-[10px] font-bold text-slate-500">
                  <span>Hourly Congestion Profile (5a – 9p)</span>
                  <span>Last updated {lastUpdatedLabel}</span>
                </div>

                <div className="h-32 w-full flex items-end gap-1 bg-white p-2.5 rounded-xl border border-slate-200">
                  {selectedHotspot.hourlyProfile.map((pt) => {
                    const barColor = TRAFFIC_LEVEL_META[pt.level].colorHex;
                    const isCurrentHr = pt.hour === new Date(currentTimeMs).getHours();
                    return (
                      <div
                        key={pt.hour}
                        className="flex-1 flex flex-col items-center justify-end h-full group relative"
                        title={`${pt.label}: ${pt.score}/100 (${TRAFFIC_LEVEL_META[pt.level].label})`}
                      >
                        <div className="w-full flex items-end justify-center h-[88px]">
                          <div
                            className={`w-full rounded-t-sm transition-all duration-300 ${
                              isCurrentHr ? 'ring-2 ring-cyan-950' : ''
                            }`}
                            style={{
                              height: `${Math.max(10, pt.score)}%`,
                              backgroundColor: barColor,
                            }}
                          />
                        </div>
                        <span
                          className={`text-[8px] font-mono mt-1 leading-none ${
                            isCurrentHr
                              ? 'font-black text-cyan-950'
                              : pt.isPeak
                              ? 'font-bold text-rose-700'
                              : 'text-slate-400'
                          }`}
                        >
                          {pt.hour % 2 === 1 ? pt.label : ''}
                        </span>
                      </div>
                    );
                  })}
                </div>

                <p className="text-[11px] font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 px-2.5 py-1.5 rounded-lg">
                  {selectedHotspot.bestTimeToLeave}
                </p>
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
};

import React, { useMemo, useState } from 'react';
import { useApp } from '../../context/AppContext';
import {
  TRAFFIC_LEVEL_META,
  computeHotspotAddedMinutes,
  formatLastUpdatedAgo,
  getCorridorTrafficSummary,
} from '../../utils/trafficEngine';
import { getCommuterCopy } from '../../utils/i18n';
import {
  Clock,
  MapPin,
  RefreshCw,
  WifiOff,
  AlertTriangle,
  CheckCircle2,
} from 'lucide-react';

interface TrafficCardProps {
  selectedRouteCode?: string;
  compact?: boolean;
  initialExpanded?: boolean;
  onHotspotSelect?: (hotspotId: string) => void;
}

export const TrafficCard: React.FC<TrafficCardProps> = ({
  selectedRouteCode,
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
    trafficError,
    forceRefreshTraffic,
    language,
    playChime,
  } = useApp();

  const t = getCommuterCopy(language);
  const [showAllHotspots, setShowAllHotspots] = useState<boolean>(initialExpanded);

  const isOffline = typeof navigator !== 'undefined' && !navigator.onLine;
  const lastUpdatedLabel = formatLastUpdatedAgo(trafficUpdatedAtMs, currentTimeMs);

  const selectedHotspot = useMemo(
    () => hotspotsLive.find((h) => h.id === selectedHotspotId) || hotspotsLive[0],
    [hotspotsLive, selectedHotspotId]
  );

  // Headline, hotspot list, chart, and "best time" all derive from the same unified dataset
  const summary = useMemo(
    () => getCorridorTrafficSummary(hotspotsLive, selectedRouteCode, currentTimeMs),
    [hotspotsLive, selectedRouteCode, currentTimeMs]
  );

  const visibleHotspots = showAllHotspots ? hotspotsLive : hotspotsLive.slice(0, 4);
  const currentHour = new Date(currentTimeMs).getHours();

  const handleSelectHotspot = (hotspotId: string) => {
    playChime('click');
    setSelectedHotspotId(hotspotId);
    if (onHotspotSelect) {
      onHotspotSelect(hotspotId);
    }
  };

  return (
    <section
      aria-label={t.trafficTitle}
      className="bg-[var(--surface)] rounded-2xl border border-[var(--line)] p-4 sm:p-5 space-y-4"
    >
      {/* Unified Headline derived directly from live hotspot data */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 space-y-1 flex-1">
          <p className="text-[14px] font-semibold text-[var(--ink-muted)]">
            {t.trafficTitle} · Updated {lastUpdatedLabel}
          </p>
          <h2 className="text-[18px] sm:text-[20px] font-bold text-[var(--ink)] leading-snug">
            {summary.headline}
          </h2>
          <p className="text-[14px] text-[var(--ink-muted)] leading-snug">
            {summary.detail}
          </p>
        </div>

        <button
          type="button"
          onClick={forceRefreshTraffic}
          aria-label="Refresh traffic hotspots"
          className="min-h-[44px] px-3.5 rounded-xl border border-[var(--line)] hover:border-[var(--accent)] text-[14px] font-semibold text-[var(--ink)] inline-flex items-center gap-1.5 cursor-pointer transition shrink-0"
        >
          <RefreshCw
            className={`w-4 h-4 text-[var(--accent)] shrink-0 ${
              trafficApiStatus === 'loading' ? 'animate-spin' : ''
            }`}
            aria-hidden="true"
          />
          <span>Refresh</span>
        </button>
      </div>

      {/* Offline / Error State with Retry */}
      {(isOffline || trafficError) && (
        <div
          role="alert"
          className="p-3 rounded-xl bg-[var(--warn-bg)] border border-[var(--warn)]/30 text-[var(--warn-text)] text-[14px] flex flex-wrap items-center justify-between gap-2"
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
                : 'Live traffic temporarily unavailable. Using recent estimates.'}
            </span>
          </div>
          <button
            type="button"
            onClick={forceRefreshTraffic}
            className="min-h-[40px] px-3 rounded-lg border border-current font-semibold text-[14px] hover:bg-black/5 cursor-pointer shrink-0"
          >
            {t.tryAgain}
          </button>
        </div>
      )}

      {hotspotsLive.length === 0 ? (
        <div className="p-6 text-center rounded-xl bg-[var(--surface-subtle)] border border-[var(--line)] space-y-2">
          <p className="text-[14px] text-[var(--ink-muted)]">No traffic data available right now.</p>
          <button
            type="button"
            onClick={forceRefreshTraffic}
            className="min-h-[44px] px-4 rounded-xl border border-[var(--accent)] text-[var(--accent)] text-[14px] font-semibold cursor-pointer"
          >
            {t.tryAgain}
          </button>
        </div>
      ) : (
        <div className={`grid gap-4 ${compact ? 'grid-cols-1' : 'grid-cols-1 lg:grid-cols-12'}`}>
          {/* Hotspot List (Minutes Added + On Your Route tag) */}
          <div className={compact ? 'space-y-2.5' : 'lg:col-span-6 space-y-2.5'}>
            <div className="divide-y divide-[var(--line)] border border-[var(--line)] rounded-2xl overflow-hidden">
              {visibleHotspots.map((h) => {
                const isSelected = selectedHotspot?.id === h.id;
                const addedMins = computeHotspotAddedMinutes(h);
                const isOnUserRoute = Boolean(
                  selectedRouteCode && h.routes.includes(selectedRouteCode)
                );

                const statusBadgeStyle =
                  h.level === 'heavy' || h.level === 'standstill'
                    ? 'bg-[var(--bad-bg)] text-[var(--bad-text)] border-[var(--bad)]/30'
                    : h.level === 'slow'
                    ? 'bg-[var(--warn-bg)] text-[var(--warn-text)] border-[var(--warn)]/30'
                    : 'bg-[var(--ok-bg)] text-[var(--ok-text)] border-[var(--ok)]/30';

                const statusIcon =
                  h.level === 'heavy' || h.level === 'standstill' ? (
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  ) : h.level === 'slow' ? (
                    <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  ) : (
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  );

                return (
                  <button
                    key={h.id}
                    type="button"
                    onClick={() => handleSelectHotspot(h.id)}
                    aria-pressed={isSelected}
                    className={`w-full text-left p-3.5 min-h-[56px] flex items-center justify-between gap-3 transition cursor-pointer ${
                      isSelected
                        ? 'bg-[var(--accent-soft)]'
                        : 'bg-[var(--surface)] hover:bg-[var(--surface-subtle)]'
                    }`}
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[15px] font-semibold text-[var(--ink)] truncate">
                          {h.shortName}
                        </span>
                        {isOnUserRoute && (
                          <span className="px-2 py-0.5 rounded-md bg-[var(--brand-700)] text-white text-[12px] font-semibold whitespace-nowrap">
                            {t.onYourRoute}
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2 text-[14px]">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[12px] font-semibold ${statusBadgeStyle}`}
                        >
                          {statusIcon}
                          <span>
                            {h.level === 'smooth'
                              ? 'Smooth'
                              : h.level === 'slow'
                              ? 'Slow'
                              : 'Heavy'}
                          </span>
                        </span>
                        <span className="text-[var(--ink-muted)] tabular-nums">
                          {addedMins > 0 ? `+${addedMins} min` : 'No delay'}
                        </span>
                      </div>
                    </div>

                    <span className="text-[14px] font-semibold text-[var(--accent)] shrink-0">
                      {isSelected ? 'Viewing' : 'Chart'}
                    </span>
                  </button>
                );
              })}
            </div>

            {hotspotsLive.length > 4 && (
              <button
                type="button"
                onClick={() => setShowAllHotspots((s) => !s)}
                className="min-h-[44px] px-3 rounded-xl text-[14px] font-semibold text-[var(--accent)] hover:bg-[var(--accent-soft)] cursor-pointer transition"
              >
                {showAllHotspots
                  ? t.hideHotspots
                  : `${t.seeAllHotspots} (${hotspotsLive.length})`}
              </button>
            )}
          </div>

          {/* Interactive Hourly Chart with Legend, "Now" Marker & Labeled Hours */}
          {selectedHotspot && (
            <div
              className={`${
                compact ? '' : 'lg:col-span-6'
              } rounded-2xl border border-[var(--line)] bg-[var(--surface-subtle)] p-4 space-y-3 flex flex-col justify-between`}
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <h3 className="text-[16px] font-bold text-[var(--ink)] leading-snug">
                    {selectedHotspot.shortName}
                  </h3>
                  <p className="text-[14px] text-[var(--ink-muted)]">
                    {selectedHotspot.bestTimeToLeave}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => focusHotspotOnMap(selectedHotspot.id)}
                  className="min-h-[40px] px-3 rounded-xl border border-[var(--line)] bg-[var(--surface)] hover:border-[var(--accent)] text-[14px] font-semibold text-[var(--accent)] inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                >
                  <MapPin className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{t.viewOnMap}</span>
                </button>
              </div>

              {/* Legend: Smooth, Slow, Heavy */}
              <div className="flex flex-wrap items-center gap-4 text-[12px] font-semibold text-[var(--ink-muted)]">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-sm bg-[var(--ok)]" aria-hidden="true" />
                  <span>Smooth</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-sm bg-[var(--warn)]" aria-hidden="true" />
                  <span>Slow</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-sm bg-[var(--bad)]" aria-hidden="true" />
                  <span>Heavy</span>
                </span>
              </div>

              {/* Bar Chart */}
              <div className="bg-[var(--surface)] p-3 rounded-xl border border-[var(--line)] space-y-1.5">
                <div className="h-28 w-full flex items-end gap-1 pt-5">
                  {selectedHotspot.hourlyProfile.map((pt) => {
                    const isCurrentHr = pt.hour === currentHour;
                    const barColor =
                      pt.level === 'heavy' || pt.level === 'standstill'
                        ? 'var(--bad)'
                        : pt.level === 'slow'
                        ? 'var(--warn)'
                        : 'var(--ok)';
                    return (
                      <div
                        key={pt.hour}
                        className="relative flex-1 h-full flex flex-col items-center justify-end"
                        title={`${pt.label}: ${TRAFFIC_LEVEL_META[pt.level].label}`}
                      >
                        {isCurrentHr && (
                          <span className="absolute -top-5 px-1.5 py-0.5 rounded bg-[var(--brand-900)] text-white text-[10px] font-bold leading-none whitespace-nowrap">
                            Now
                          </span>
                        )}
                        <div className="w-full h-full flex items-end">
                          <div
                            className={`w-full rounded-t-sm transition-all ${
                              isCurrentHr ? 'ring-2 ring-[var(--ink)]' : ''
                            }`}
                            style={{
                              height: `${Math.max(14, pt.score)}%`,
                              backgroundColor: barColor,
                            }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Labeled Hours */}
                <div className="flex items-center gap-1 text-[12px] text-[var(--ink-muted)] tabular-nums">
                  {selectedHotspot.hourlyProfile.map((pt) => {
                    const isCurrentHr = pt.hour === currentHour;
                    const showLabel =
                      pt.hour === 6 ||
                      pt.hour === 9 ||
                      pt.hour === 12 ||
                      pt.hour === 15 ||
                      pt.hour === 18 ||
                      pt.hour === 21 ||
                      isCurrentHr;
                    return (
                      <span
                        key={pt.hour}
                        className={`flex-1 text-center leading-none ${
                          isCurrentHr ? 'font-bold text-[var(--ink)]' : ''
                        }`}
                      >
                        {showLabel ? pt.label : ''}
                      </span>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
};

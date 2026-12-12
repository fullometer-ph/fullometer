import React from 'react';
import { RouteStop, VehicleType } from '../../types';
import { calculateStopEta, LatLngPoint } from '../../utils/etaCalculator';
import { getCommuterCopy } from '../../utils/i18n';
import { ArrowLeftRight, Flag, Star } from 'lucide-react';

interface StopTimelineProps {
  routeId: string;
  stops: RouteStop[];
  vehicleType: VehicleType;
  userLatLong: LatLngPoint;
  currentTimeMs: number;
  trafficEtaMultiplier: number;
  favoriteStopIds: string[];
  onToggleFavoriteStop: (stopKey: string) => void;
  language: 'en' | 'fil';
}

export const StopTimeline: React.FC<StopTimelineProps> = ({
  routeId,
  stops,
  vehicleType,
  userLatLong,
  currentTimeMs,
  trafficEtaMultiplier,
  favoriteStopIds,
  onToggleFavoriteStop,
  language,
}) => {
  const t = getCommuterCopy(language);

  if (!stops || stops.length === 0) {
    return (
      <p className="text-[14px] text-[var(--ink-muted)] py-4">
        No stops listed for this route yet.
      </p>
    );
  }

  return (
    <ol className="relative pl-6 space-y-0" aria-label="Ordered stops along route">
      {/* Vertical connecting rail */}
      <span
        aria-hidden="true"
        className="absolute left-[11px] top-3 bottom-5 w-0.5 bg-[var(--line)]"
      />

      {stops.map((stop, idx) => {
        const isLast = idx === stops.length - 1;
        const eta = calculateStopEta(
          userLatLong,
          { lat: stop.lat, lng: stop.lng },
          vehicleType,
          currentTimeMs,
          trafficEtaMultiplier
        );
        const stopKey = `${routeId}-stop-${stop.order}`;
        const isSaved = favoriteStopIds.includes(stopKey);
        const isLongStretch = stop.segment_minutes >= 10;

        const dotBgClass =
          eta.delaySeverity === 'heavy'
            ? 'bg-[var(--bad)] border-[var(--surface)]'
            : eta.delaySeverity === 'slight'
            ? 'bg-[var(--warn)] border-[var(--surface)]'
            : 'bg-[var(--ok)] border-[var(--surface)]';

        const delayLabel =
          eta.delaySeverity === 'heavy'
            ? 'Heavy delay'
            : eta.delaySeverity === 'slight'
            ? 'Slower'
            : 'Smooth';

        return (
          <li key={stop.order} className="relative pb-5 last:pb-0">
            {/* Colored Delay Dot */}
            <span
              aria-label={`Traffic ${delayLabel}`}
              title={delayLabel}
              className={`absolute -left-[22px] top-2.5 w-3.5 h-3.5 rounded-full border-2 ring-1 ring-[var(--line)] ${dotBgClass}`}
            />

            <div className="flex items-start justify-between gap-2.5">
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  {isLast && (
                    <Flag
                      className="w-4 h-4 text-[var(--brand-700)] shrink-0"
                      aria-label="Final stop"
                    />
                  )}
                  <p className="text-[15px] font-semibold text-[var(--ink)] leading-snug">
                    {stop.name}
                  </p>
                </div>

                {stop.subtitle && (
                  <p className="text-[14px] text-[var(--ink-muted)] leading-snug">
                    {stop.subtitle}
                  </p>
                )}

                <div className="flex flex-wrap items-center gap-2 pt-0.5">
                  {stop.is_transfer_hub && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-[var(--accent-soft)] border border-[var(--line)] text-[12px] font-semibold text-[var(--ink)]">
                      <ArrowLeftRight className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" aria-hidden="true" />
                      <span>Transfer: Batangas Grand Terminal</span>
                    </span>
                  )}

                  {isLongStretch && (
                    <span className="text-[14px] text-[var(--ink-muted)] tabular-nums">
                      {t.longStretch} (~{stop.segment_minutes} min)
                    </span>
                  )}
                </div>
              </div>

              {/* Right-Aligned Time Only + Lightweight Star Toggle */}
              <div className="flex items-center gap-1 shrink-0">
                <span className="text-[14px] font-semibold text-[var(--ink)] tabular-nums whitespace-nowrap">
                  {eta.isAtStop ? t.atThisStop : `~${eta.etaMinutes} min`}
                </span>

                <button
                  type="button"
                  onClick={() => onToggleFavoriteStop(stopKey)}
                  aria-label={
                    isSaved
                      ? `Remove ${stop.name} from saved`
                      : `Save ${stop.name}`
                  }
                  className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-[var(--ink-muted)] hover:text-[var(--ink)] hover:bg-[var(--surface-subtle)] transition cursor-pointer"
                >
                  <Star
                    className={`w-4 h-4 ${
                      isSaved
                        ? 'fill-[var(--warn)] text-[var(--warn)]'
                        : 'text-[var(--ink-muted)]'
                    }`}
                    aria-hidden="true"
                  />
                </button>
              </div>
            </div>
          </li>
        );
      })}
    </ol>
  );
};

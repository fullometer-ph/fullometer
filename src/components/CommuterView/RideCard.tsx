import React, { useMemo } from 'react';
import { Queue_Entry, Route, Vehicle, RouteQueueComposite } from '../../types';
import { useApp } from '../../context/AppContext';
import { OccupancyBadge } from '../Common/OccupancyBadge';
import { SeatBar } from './SeatBar';
import { computeTrafficAdjustedEta } from '../../utils/trafficEngine';
import { formatRelativeMinutes } from '../../utils/trustConsensus';
import { DESIGN_TOKENS } from '../../styles/designTokens';
import { getCommuterCopy } from '../../utils/i18n';

export interface RideCardProps {
  queueEntry: Queue_Entry;
  vehicle?: Vehicle;
  route: Route;
  queueOrder?: number;
  currentTimeMs: number;
  updatedAgoText?: string;
  confidenceInfo?: RouteQueueComposite['confidenceScore'];
  isClosest?: boolean;
  distanceToUserMeters?: number;
  etaToUserMinutes?: number;
  onReportSeats: (routeId: string, queueId?: string) => void;
}

export const RideCard: React.FC<RideCardProps> = ({
  queueEntry,
  vehicle,
  route,
  currentTimeMs,
  updatedAgoText,
  confidenceInfo,
  etaToUserMinutes,
  onReportSeats,
}) => {
  const { reports, trafficEtaMultiplier, activeRide, language } = useApp();
  const t = getCommuterCopy(language);

  const isBoarding = queueEntry.dispatch_status === 'Active_Boarding';
  const isBoarded = activeRide?.queue_id === queueEntry.queue_id;

  const cardConfidence = useMemo(() => {
    if (confidenceInfo) return confidenceInfo;
    const queueReports = reports.filter(
      (r) => r.queue_id === queueEntry.queue_id && !r.flagged_inaccurate
    );
    if (queueReports.length === 0) {
      return {
        reportCount: 0,
        updatedAgoText: updatedAgoText || 'No reports yet',
        isStale: true,
        lastReportAgeMinutes: undefined,
      };
    }
    const latest = queueReports[0];
    const diffMs = Math.max(0, currentTimeMs - new Date(latest.timestamp).getTime());
    const ageMins = Math.floor(diffMs / 60000);
    const ago = formatRelativeMinutes(ageMins);
    const isStaleReport = ageMins > DESIGN_TOKENS.staleReportThresholdMinutes;
    return {
      reportCount: queueReports.length,
      updatedAgoText: ago,
      isStale: isStaleReport,
      lastReportAgeMinutes: ageMins,
    };
  }, [confidenceInfo, reports, queueEntry.queue_id, currentTimeMs, updatedAgoText]);

  const isEstimate =
    cardConfidence.reportCount === 0 ||
    Boolean(cardConfidence.isStale) ||
    (typeof cardConfidence.lastReportAgeMinutes === 'number' &&
      cardConfidence.lastReportAgeMinutes > DESIGN_TOKENS.staleReportThresholdMinutes);

  const maxCap = vehicle?.max_passenger_capacity || 18;
  const paxCount = queueEntry.current_passenger_count;
  const openSeats = Math.max(0, maxCap - paxCount);

  const rawEtaMins = Math.max(
    0,
    Math.round((new Date(queueEntry.estimated_dispatch_time).getTime() - currentTimeMs) / 60000)
  );
  const trafficEta = computeTrafficAdjustedEta({
    baseMinutes: Math.max(1, rawEtaMins),
    trafficMultiplier: trafficEtaMultiplier,
  });
  const arrivalMins = etaToUserMinutes ?? (isBoarding && rawEtaMins < 2 ? 1 : trafficEta.adjustedMinutes);
  const isBoardingNow = arrivalMins < 2 || (isBoarding && rawEtaMins < 2);

  const plateNumber = vehicle?.plate_number || 'DXA-0000';
  const routeSignboard = route.route_code || route.route_name;

  const freshnessLabel =
    cardConfidence.reportCount > 0
      ? `${cardConfidence.reportCount} report${cardConfidence.reportCount === 1 ? '' : 's'} · ${cardConfidence.updatedAgoText}`
      : 'No reports yet';

  return (
    <article
      className={`rounded-2xl bg-[var(--surface)] border p-4 sm:p-5 transition space-y-4 ${
        isBoarded
          ? 'border-[var(--accent)] ring-1 ring-[var(--accent)]'
          : 'border-[var(--line)]'
      } ${isEstimate ? 'opacity-75' : ''}`}
    >
      {/* Top Row: Arrival Time Hero + Status Badge */}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          {isBoardingNow ? (
            <p className="text-[28px] leading-[1.15] font-bold text-[var(--ink)] tracking-tight">
              {t.boardingNow}
            </p>
          ) : (
            <div className="flex items-baseline gap-1.5 tabular-nums">
              <span className="text-[40px] leading-none font-bold text-[var(--ink)] tracking-tight">
                {arrivalMins}
              </span>
              <span className="text-[16px] font-semibold text-[var(--ink-muted)]">
                min
              </span>
            </div>
          )}

          <p className="text-[14px] text-[var(--ink-muted)] truncate">
            <span className="font-semibold text-[var(--ink)] tabular-nums">{plateNumber}</span>
            <span aria-hidden="true"> · </span>
            <span>{routeSignboard}</span>
          </p>
        </div>

        <div className="flex flex-col items-end gap-1 shrink-0">
          <OccupancyBadge
            status={queueEntry.current_occupancy_status}
            size="md"
            isStale={isEstimate}
          />
          {isEstimate && (
            <span className="text-[12px] font-semibold text-[var(--ink-muted)]">
              {t.estimateLabel}
            </span>
          )}
        </div>
      </div>

      {/* Middle Row: Proportional Seat Bar + Freshness Beside It */}
      <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto] items-center gap-2 sm:gap-4">
        <SeatBar
          openSeats={openSeats}
          maxCapacity={maxCap}
          status={queueEntry.current_occupancy_status}
          dimmed={isEstimate}
        />

        <span className="text-[14px] text-[var(--ink-muted)] tabular-nums sm:text-right whitespace-nowrap">
          {freshnessLabel}
        </span>
      </div>

      {/* Bottom Row: Single Card Action ("Report seats") */}
      <button
        type="button"
        onClick={() => onReportSeats(route.route_id, queueEntry.queue_id)}
        className="w-full min-h-[44px] px-4 rounded-xl bg-[var(--accent)] hover:opacity-95 text-white text-[15px] font-semibold transition cursor-pointer"
      >
        {t.reportSeats}
      </button>
    </article>
  );
};

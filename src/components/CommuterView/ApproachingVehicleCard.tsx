import React, { useState, useMemo } from 'react';
import { Queue_Entry, Route, Vehicle, OccupancyStatus, RouteQueueComposite } from '../../types';
import { useApp } from '../../context/AppContext';
import { OccupancyBadge } from '../Common/OccupancyBadge';
import { computeTrafficAdjustedEta } from '../../utils/trafficEngine';
import { DECAY_THRESHOLD_MINUTES, formatRelativeMinutes } from '../../utils/trustConsensus';
import { getCommuterCopy } from '../../utils/i18n';
import {
  Clock,
  ChevronDown,
  ChevronUp,
  Flag,
  CheckCircle2,
  LogOut,
  Navigation,
  Sparkles,
  AlertTriangle,
} from 'lucide-react';

interface ApproachingVehicleCardProps {
  queueEntry: Queue_Entry;
  vehicle?: Vehicle;
  route: Route;
  queueOrder: number;
  currentTimeMs: number;
  updatedAgoText?: string;
  confidenceInfo?: RouteQueueComposite['confidenceScore'];
  isClosest?: boolean;
  distanceToUserMeters?: number;
  etaToUserMinutes?: number;
  onOpenExactReport: (routeId: string) => void;
}

const SEAT_BAR_COLOR: Record<OccupancyStatus, string> = {
  Maluwag: 'bg-[#16A34A]',
  Kalahati: 'bg-[#F5B53D]',
  Puno: 'bg-[#E5533D]',
};

export const ApproachingVehicleCard: React.FC<ApproachingVehicleCardProps> = ({
  queueEntry,
  vehicle,
  route,
  queueOrder,
  currentTimeMs,
  updatedAgoText,
  confidenceInfo,
  etaToUserMinutes,
  onOpenExactReport,
}) => {
  const {
    submitOccupancyReport,
    reports,
    flagInaccurateReport,
    trafficEtaMultiplier,
    activeRide,
    boardVehicle,
    endRide,
    language,
  } = useApp();

  const t = getCommuterCopy(language);
  const [expanded, setExpanded] = useState(false);
  const [quickToast, setQuickToast] = useState<{ text: string; isError: boolean } | null>(null);

  const isBoarding = queueEntry.dispatch_status === 'Active_Boarding';
  const isBoarded = activeRide?.queue_id === queueEntry.queue_id;
  const hasOtherActiveRide = Boolean(activeRide && activeRide.queue_id !== queueEntry.queue_id);

  const latestCrowdReport = useMemo(
    () =>
      reports.find(
        (r) =>
          r.queue_id === queueEntry.queue_id &&
          r.reporter_type === 'Passenger_Crowdsourced' &&
          !r.flagged_inaccurate
      ),
    [reports, queueEntry.queue_id]
  );

  const cardConfidence = useMemo(() => {
    if (confidenceInfo) return confidenceInfo;
    const queueReports = reports.filter(
      (r) => r.queue_id === queueEntry.queue_id && !r.flagged_inaccurate
    );
    if (queueReports.length === 0) {
      return {
        text: `${t.noActiveReports} · ${t.beFirstToReport}`,
        score: 0.62,
        source: 'estimated' as const,
        updatedAgoText: updatedAgoText || 'No reports yet',
        reportCount: 0,
        confidenceLevel: 'low' as const,
        hasUnverifiedAnomaly: false,
        isStale: false,
        lastReportAgeMinutes: undefined,
      };
    }
    const latest = queueReports[0];
    const diffMs = Math.max(0, currentTimeMs - new Date(latest.timestamp).getTime());
    const ageMins = Math.floor(diffMs / 60000);
    const ago = formatRelativeMinutes(ageMins);
    const isStaleReport = ageMins >= DECAY_THRESHOLD_MINUTES;
    return {
      text: `${queueReports.length} report${queueReports.length === 1 ? '' : 's'}, ${ago}`,
      score: isStaleReport ? 0.45 : 0.78,
      source: 'crowdsourced' as const,
      updatedAgoText: ago,
      reportCount: queueReports.length,
      confidenceLevel: isStaleReport
        ? ('low' as const)
        : queueReports.length >= 2
        ? ('high' as const)
        : ('medium' as const),
      hasUnverifiedAnomaly: queueReports.some((r) => r.is_anomaly),
      anomalyNote: queueReports.find((r) => r.is_anomaly)?.anomaly_reason,
      isStale: isStaleReport,
      lastReportAgeMinutes: ageMins,
    };
  }, [confidenceInfo, reports, queueEntry.queue_id, currentTimeMs, updatedAgoText, t]);

  const maxCap = vehicle?.max_passenger_capacity || 18;
  const paxCount = queueEntry.current_passenger_count;
  const seatsFree = Math.max(0, maxCap - paxCount);
  const fillSegments = Math.max(1, Math.min(5, Math.round((paxCount / maxCap) * 5)));

  const rawEtaMins = Math.max(
    1,
    Math.round((new Date(queueEntry.estimated_dispatch_time).getTime() - currentTimeMs) / 60000)
  );
  const trafficEta = computeTrafficAdjustedEta({
    baseMinutes: rawEtaMins,
    trafficMultiplier: trafficEtaMultiplier,
  });
  const arrivalMins = etaToUserMinutes ?? trafficEta.adjustedMinutes;

  const plateNumber = vehicle?.plate_number || 'DXA-0000';
  const unitCode = vehicle?.body_number?.split('(')[0]?.trim() || route.route_code || 'BW-02';
  const driverName = vehicle?.driver_name || 'Assigned driver';

  const freshnessText =
    cardConfidence.reportCount > 0
      ? `${cardConfidence.reportCount} report${cardConfidence.reportCount === 1 ? '' : 's'}, ${cardConfidence.updatedAgoText}`
      : t.noActiveReports;

  const handleQuickUpdate = (status: OccupancyStatus) => {
    const result = submitOccupancyReport(route.route_id, status);
    setQuickToast({
      text: result.message,
      isError: !result.success,
    });
    setTimeout(() => setQuickToast(null), 4000);
  };

  const handleFlagLatestReport = () => {
    if (!latestCrowdReport) return;
    const res = flagInaccurateReport(latestCrowdReport.report_id);
    setQuickToast({
      text: res.message,
      isError: !res.success,
    });
    setTimeout(() => setQuickToast(null), 4000);
  };

  const handleBoardClick = () => {
    const res = boardVehicle(queueEntry.queue_id);
    if (!res.success) {
      setQuickToast({
        text: res.message,
        isError: true,
      });
      setTimeout(() => setQuickToast(null), 4200);
    }
  };

  return (
    <article
      className={`rounded-2xl bg-white p-4 transition-colors space-y-3 border ${
        isBoarded ? 'border-[#0A5A70] bg-[#F6FAFB]' : 'border-[#E3EEF1]'
      }`}
    >
      {/* Essential View: Route, Plate, Occupancy + Freshness, Arrival */}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[13px] font-semibold text-[#0A5A70]">
              {route.route_code || unitCode}
            </span>
            <span className="text-[16px] font-semibold text-[#0B3C4C] tabular-nums">
              {plateNumber}
            </span>
            {queueOrder === 1 && isBoarding && (
              <span className="text-[13px] font-medium text-[#3F5F6B]">
                · Bay {queueEntry.bay_number}
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 text-[15px] text-[#0B3C4C] font-medium tabular-nums">
            <Clock className="w-4 h-4 text-[#3F5F6B] shrink-0" aria-hidden="true" />
            <span>Arrives in ~{arrivalMins} min</span>
            {trafficEta.delaySeverity === 'slight' && (
              <span className="px-2 py-0.5 rounded-lg bg-[#FEF7E6] text-[#92400E] border border-[#FDE68A] text-[13px] font-medium">
                Slower (+{trafficEta.delayMinutes} min)
              </span>
            )}
            {trafficEta.delaySeverity === 'heavy' && (
              <span className="px-2 py-0.5 rounded-lg bg-[#FDECEC] text-[#991B1B] border border-[#FECACA] text-[13px] font-medium">
                {t.heavyDelay} (+{trafficEta.delayMinutes} min)
              </span>
            )}
          </div>
        </div>

        <div className="flex flex-col items-end gap-1 shrink-0">
          <OccupancyBadge
            status={queueEntry.current_occupancy_status}
            size="md"
            isStale={Boolean(cardConfidence.isStale)}
          />
          <span className="text-[13px] text-[#3F5F6B] tabular-nums text-right">
            {freshnessText}
          </span>
        </div>
      </div>

      {/* Seat fill segments + Expandable More button */}
      <div className="flex items-center justify-between gap-3 pt-1">
        <div className="flex-1 min-w-0 space-y-1">
          <div className="grid grid-cols-5 gap-1 max-w-[160px]" aria-hidden="true">
            {[1, 2, 3, 4, 5].map((seg) => (
              <span
                key={seg}
                className={`h-1.5 rounded-full ${
                  seg <= fillSegments
                    ? SEAT_BAR_COLOR[queueEntry.current_occupancy_status]
                    : 'bg-[#E3EEF1]'
                }`}
              />
            ))}
          </div>
          <p className="text-[13px] text-[#3F5F6B] tabular-nums">
            {seatsFree > 0 ? `${seatsFree} seats open` : 'Full'} ({paxCount}/{maxCap})
          </p>
        </div>

        <button
          type="button"
          onClick={() => setExpanded((e) => !e)}
          aria-expanded={expanded}
          className="min-h-[44px] px-3 rounded-xl border border-[#E3EEF1] hover:border-[#0A5A70] text-[13px] font-semibold text-[#0B3C4C] inline-flex items-center gap-1.5 transition cursor-pointer shrink-0"
        >
          <span>{expanded ? t.less : t.more}</span>
          {expanded ? (
            <ChevronUp className="w-4 h-4 text-[#3F5F6B]" aria-hidden="true" />
          ) : (
            <ChevronDown className="w-4 h-4 text-[#3F5F6B]" aria-hidden="true" />
          )}
        </button>
      </div>

      {/* Compact empty report prompt when 0 reports */}
      {cardConfidence.reportCount === 0 && !expanded && (
        <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#E3EEF1] text-[13px]">
          <span className="text-[#3F5F6B]">
            {t.noActiveReports} · {t.beFirstToReport}
          </span>
          <button
            type="button"
            onClick={() => onOpenExactReport(route.route_id)}
            className="min-h-[36px] px-3 rounded-xl border border-[#0A5A70] text-[#0A5A70] text-[13px] font-semibold hover:bg-[#EAF6F8] transition cursor-pointer shrink-0"
          >
            {t.reportSeats}
          </button>
        </div>
      )}

      {/* Expandable Secondary Details */}
      {expanded && (
        <div className="pt-3 border-t border-[#E3EEF1] space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[13px] text-[#3F5F6B]">
            <span className="inline-flex items-center gap-1.5">
              <Navigation className="w-4 h-4 text-[#0A5A70] shrink-0" aria-hidden="true" />
              <span>
                {unitCode} · {driverName}
              </span>
            </span>
            {latestCrowdReport && (
              <button
                type="button"
                onClick={handleFlagLatestReport}
                className="min-h-[36px] px-2.5 rounded-lg text-[13px] font-medium text-[#3F5F6B] hover:text-[#991B1B] hover:bg-[#FDECEC] inline-flex items-center gap-1 cursor-pointer transition"
              >
                <Flag className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Flag inaccurate</span>
              </button>
            )}
          </div>

          {cardConfidence.hasUnverifiedAnomaly && (
            <div className="p-2.5 rounded-xl bg-[#FEF7E6] border border-[#FDE68A] text-[13px] text-[#92400E] flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>
                {cardConfidence.anomalyNote ||
                  'Outlier report held for verification — consensus preserved.'}
              </span>
            </div>
          )}

          {/* Quick 1-Tap Seat Update */}
          {isBoarding && !isBoarded && (
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2 text-[13px]">
                <span className="font-medium text-[#3F5F6B]">Update seat status</span>
                <button
                  type="button"
                  onClick={() => onOpenExactReport(route.route_id)}
                  className="min-h-[36px] px-2.5 rounded-lg text-[13px] font-semibold text-[#0A5A70] hover:bg-[#EAF6F8] inline-flex items-center gap-1 cursor-pointer transition"
                >
                  <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>Exact count</span>
                </button>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {(['Maluwag', 'Kalahati', 'Puno'] as OccupancyStatus[]).map((st) => {
                  const selected = queueEntry.current_occupancy_status === st;
                  const activeStyle =
                    st === 'Maluwag'
                      ? 'bg-[#EAFBF0] border-[#16A34A] text-[#166534]'
                      : st === 'Kalahati'
                      ? 'bg-[#FEF7E6] border-[#F5B53D] text-[#92400E]'
                      : 'bg-[#FDECEC] border-[#E5533D] text-[#991B1B]';
                  return (
                    <button
                      key={st}
                      type="button"
                      onClick={() => handleQuickUpdate(st)}
                      className={`min-h-[44px] px-2 rounded-xl border text-[13px] font-semibold transition cursor-pointer ${
                        selected
                          ? activeStyle
                          : 'bg-white border-[#E3EEF1] text-[#0B3C4C] hover:bg-[#F6FAFB]'
                      }`}
                    >
                      {st}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Track this jeepney (Outlined Secondary CTA) */}
          {isBoarded ? (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-1">
              <span className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#166534]">
                <CheckCircle2 className="w-4 h-4 text-[#16A34A] shrink-0" aria-hidden="true" />
                <span>Tracking active ride</span>
              </span>
              <button
                type="button"
                onClick={() => endRide('manual')}
                className="min-h-[44px] px-3.5 rounded-xl border border-[#E5533D] text-[#991B1B] hover:bg-[#FDECEC] text-[13px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition"
              >
                <LogOut className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>End ride</span>
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={handleBoardClick}
              className="w-full min-h-[44px] px-4 rounded-xl border border-[#0A5A70] text-[#0A5A70] hover:bg-[#EAF6F8] text-[14px] font-semibold inline-flex items-center justify-center gap-2 transition cursor-pointer"
            >
              <span>
                {hasOtherActiveRide ? `Switch & ${t.trackThisJeepney}` : t.trackThisJeepney}
              </span>
            </button>
          )}

          {quickToast && (
            <p
              className={`text-[13px] font-medium px-3 py-2 rounded-xl border ${
                quickToast.isError
                  ? 'bg-[#FEF7E6] text-[#92400E] border-[#FDE68A]'
                  : 'bg-[#EAFBF0] text-[#166534] border-[#BBF7D0]'
              }`}
            >
              {quickToast.text}
            </p>
          )}
        </div>
      )}
    </article>
  );
};

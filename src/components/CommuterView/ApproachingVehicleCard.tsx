import React, { useState, useMemo } from 'react';
import { Queue_Entry, Route, Vehicle, OccupancyStatus, RouteQueueComposite } from '../../types';
import { useApp } from '../../context/AppContext';
import { OccupancyBadge } from '../Common/OccupancyBadge';
import { LiveDispatchIndicator } from '../Common/LiveDispatchIndicator';
import { computeTrafficAdjustedEta, formatLastUpdatedAgo } from '../../utils/trafficEngine';
import { DECAY_THRESHOLD_MINUTES, formatRelativeMinutes } from '../../utils/trustConsensus';
import {
  Clock,
  Sparkles,
  Navigation,
  ShieldCheck,
  AlertTriangle,
  Flag,
  CheckCircle2,
  LogOut,
  ArrowUpRight,
} from 'lucide-react';

interface ApproachingVehicleCardProps {
  queueEntry: Queue_Entry;
  vehicle?: Vehicle;
  route: Route;
  queueOrder: number;
  currentTimeMs: number;
  updatedAgoText?: string;
  confidenceInfo?: RouteQueueComposite['confidenceScore'];
  routeHasReports?: boolean;
  isClosest?: boolean;
  distanceToUserMeters?: number;
  etaToUserMinutes?: number;
  onOpenExactReport: (routeId: string) => void;
}

const STATUS_DESCRIPTIONS: Record<
  OccupancyStatus,
  { label: string; detail: string; barClass: string; textClass: string }
> = {
  Maluwag: {
    label: 'Luwag',
    detail: 'Plenty of seats',
    barClass: 'bg-emerald-500',
    textClass: 'text-emerald-800',
  },
  Kalahati: {
    label: 'Kalahati',
    detail: 'Half-full · moderate seats',
    barClass: 'bg-amber-500',
    textClass: 'text-amber-900',
  },
  Puno: {
    label: 'Puno',
    detail: 'Full',
    barClass: 'bg-rose-500',
    textClass: 'text-rose-800',
  },
};

const VEHICLE_SHORT_LABELS: Record<Route['vehicle_type'], string> = {
  Modern_Jeepney: 'Modern Jeepney',
  Traditional_Jeepney: 'Traditional Jeepney',
  Provincial_Bus: 'Provincial Bus',
};

export const ApproachingVehicleCard: React.FC<ApproachingVehicleCardProps> = ({
  queueEntry,
  vehicle,
  route,
  queueOrder,
  currentTimeMs,
  updatedAgoText,
  confidenceInfo,
  routeHasReports = false,
  isClosest = false,
  distanceToUserMeters,
  etaToUserMinutes,
  onOpenExactReport,
}) => {
  const {
    submitOccupancyReport,
    reports,
    flagInaccurateReport,
    trafficEtaMultiplier,
    trafficUpdatedAtMs,
    activeRide,
    boardVehicle,
    endRide,
  } = useApp();
  const [quickToast, setQuickToast] = useState<{ text: string; isError: boolean; isWarning?: boolean } | null>(null);

  const isBoarding = queueEntry.dispatch_status === 'Active_Boarding';
  const isNext = queueEntry.dispatch_status === 'Next_In_Line';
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
      const emptyOrStagedText = routeHasReports
        ? 'Staged in queue · Route reports active'
        : `No active reports on ${route.route_code || 'this route'} right now — be the first to report`;
      return {
        text: emptyOrStagedText,
        score: routeHasReports ? 0.68 : 0.62,
        source: 'estimated' as const,
        updatedAgoText: updatedAgoText || 'Staged',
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
      text: isStaleReport
        ? `Last report ${ago} · Needs update`
        : `Based on ${queueReports.length} recent commuter report${queueReports.length === 1 ? '' : 's'} · Updated ${ago}`,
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
  }, [confidenceInfo, reports, queueEntry.queue_id, route.route_code, routeHasReports, currentTimeMs, updatedAgoText]);

  const maxCap = vehicle?.max_passenger_capacity || 18;
  const paxCount = queueEntry.current_passenger_count;
  const seatsFree = Math.max(0, maxCap - paxCount);
  const fillPct = Math.min(100, Math.round((paxCount / maxCap) * 100));
  const occInfo = STATUS_DESCRIPTIONS[queueEntry.current_occupancy_status];

  const rawEtaMins = Math.max(
    1,
    Math.round((new Date(queueEntry.estimated_dispatch_time).getTime() - currentTimeMs) / 60000)
  );
  const trafficEta = computeTrafficAdjustedEta({
    baseMinutes: rawEtaMins,
    trafficMultiplier: trafficEtaMultiplier,
  });
  const etaMins = trafficEta.adjustedMinutes;
  const trafficUpdatedLabel = formatLastUpdatedAgo(trafficUpdatedAtMs, currentTimeMs);

  const plateNumber = vehicle?.plate_number || 'DXA-0000';
  const unitCode = vehicle?.body_number?.split('(')[0]?.trim() || route.route_code || 'BW-02';
  const driverName = vehicle?.driver_name || 'Assigned Driver';

  const corridorNote = isBoarding
    ? `At Bay ${queueEntry.bay_number} · Boarding now`
    : isNext
    ? route.is_passing_corridor
      ? 'Approaching via Manghinao / San Pascual Rd'
      : 'Staged next at terminal bay'
    : 'En route along Palico–Balayan–Batangas Rd';

  const handleQuickUpdate = (status: OccupancyStatus) => {
    const result = submitOccupancyReport(route.route_id, status);
    setQuickToast({
      text: result.message,
      isError: !result.success,
      isWarning: Boolean(result.isAnomaly),
    });
    setTimeout(() => setQuickToast(null), 4000);
  };

  const handleFlagLatestReport = () => {
    if (!latestCrowdReport) return;
    const res = flagInaccurateReport(latestCrowdReport.report_id);
    setQuickToast({
      text: res.message,
      isError: !res.success,
      isWarning: res.success,
    });
    setTimeout(() => setQuickToast(null), 4000);
  };

  const handleBoardClick = () => {
    const res = boardVehicle(queueEntry.queue_id);
    if (!res.success) {
      setQuickToast({
        text: res.message,
        isError: true,
        isWarning: true,
      });
      setTimeout(() => setQuickToast(null), 4200);
    }
  };

  return (
    <article
      className={`rounded-2xl bg-white p-4 sm:p-4.5 transition-all space-y-3 ${
        isBoarded
          ? 'border-2 border-emerald-600 shadow-sm ring-2 ring-emerald-100'
          : isBoarding
          ? 'border-2 border-[#1597B3] shadow-sm'
          : isClosest
          ? 'border-2 border-cyan-500/70 shadow-xs'
          : 'border border-slate-200/90 hover:border-[#1597B3]/60 shadow-2xs'
      }`}
    >
      {/* Top Row: Queue Order + Arrival/ETA + Plate Number + Occupancy Badge */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 space-y-1.5">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span
              className={`font-black uppercase tracking-wide ${
                isBoarded
                  ? 'text-emerald-700'
                  : isBoarding
                  ? 'text-cyan-700'
                  : isNext
                  ? 'text-slate-800'
                  : 'text-slate-500'
              }`}
            >
              #{queueOrder} {isBoarding ? 'Boarding Now' : isNext ? 'Next in Line' : 'Approaching'}
            </span>
            {isClosest && !isBoarded && (
              <>
                <span className="text-slate-300" aria-hidden="true">
                  ·
                </span>
                <span className="font-extrabold text-emerald-700">
                  Closest to you
                  {typeof distanceToUserMeters === 'number'
                    ? ` (${distanceToUserMeters < 1000 ? `${distanceToUserMeters}m` : `${(distanceToUserMeters / 1000).toFixed(1)}km`})`
                    : ''}
                </span>
              </>
            )}
            <span className="text-slate-300" aria-hidden="true">
              ·
            </span>
            {isBoarding ? (
              <div className="inline-flex flex-wrap items-center gap-1.5">
                <LiveDispatchIndicator
                  estimatedDispatchTime={queueEntry.estimated_dispatch_time}
                  status={queueEntry.current_occupancy_status}
                  compact
                />
                <span
                  className={`px-1.5 py-0.5 rounded text-[10px] font-extrabold ${
                    trafficEta.statusLabel === 'Slower than usual'
                      ? 'bg-red-100 text-red-800 border border-red-200'
                      : 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                  }`}
                  title={`Traffic updated ${trafficUpdatedLabel}`}
                >
                  {trafficEta.statusLabel}
                  {trafficEta.delayMinutes > 0 ? ` (+${trafficEta.delayMinutes}m)` : ''}
                </span>
              </div>
            ) : (
              <div className="inline-flex flex-wrap items-center gap-1.5">
                <span className="inline-flex items-center gap-1 font-mono tabular-nums font-bold text-cyan-800">
                  <Clock className="w-3.5 h-3.5 text-cyan-600 shrink-0" />
                  <span>Arrives in ~{etaToUserMinutes ?? etaMins}m</span>
                </span>
                <span
                  className={`px-1.5 py-0.5 rounded text-[10px] font-extrabold ${
                    trafficEta.statusLabel === 'Slower than usual'
                      ? 'bg-red-100 text-red-800 border border-red-200'
                      : 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                  }`}
                  title={`Traffic updated ${trafficUpdatedLabel}`}
                >
                  {trafficEta.statusLabel}
                </span>
              </div>
            )}
          </div>

          {/* Prominent Vehicle Plate Number + Unit & Driver Metadata */}
          <div className="flex flex-wrap items-center gap-2">
            <span
              className="inline-flex items-center px-2.5 py-1 rounded-lg bg-slate-900 text-white font-mono tabular-nums font-black text-sm tracking-wider shadow-xs"
              title="Vehicle Plate Number"
            >
              {plateNumber}
            </span>
            <div className="text-xs text-slate-600 font-medium leading-snug">
              <span className="font-bold text-slate-900">{unitCode}</span>
              <span className="mx-1.5 text-slate-300" aria-hidden="true">
                ·
              </span>
              <span>{vehicle?.bus_company || VEHICLE_SHORT_LABELS[route.vehicle_type]}</span>
              <span className="hidden sm:inline">
                <span className="mx-1.5 text-slate-300" aria-hidden="true">
                  ·
                </span>
                <span>{driverName}</span>
              </span>
            </div>
          </div>
        </div>

        {/* Semantic Occupancy Status Badge + Meaning */}
        <div className="flex flex-col items-end gap-1 shrink-0">
          <OccupancyBadge
            status={queueEntry.current_occupancy_status}
            size={isBoarding ? 'lg' : 'md'}
            labelMode="luwag"
            isStale={Boolean(cardConfidence.isStale)}
          />
          <span
            className={`text-[11px] font-bold ${
              cardConfidence.isStale ? 'text-slate-500' : occInfo.textClass
            }`}
          >
            {cardConfidence.isStale ? 'Last report >20m ago · Refresh' : occInfo.detail}
          </span>
        </div>
      </div>

      {/* Middle Row: Seat Count Progress + Corridor Location */}
      <div className="space-y-1.5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="inline-flex items-center gap-1 text-slate-600 font-medium">
            <Navigation className="w-3.5 h-3.5 text-cyan-600 shrink-0" />
            <span>{corridorNote}</span>
          </span>
          <span className="font-mono tabular-nums font-extrabold text-slate-900">
            {seatsFree > 0 ? `${seatsFree} seats open` : '0 seats open'} · {paxCount}/{maxCap}
          </span>
        </div>

        <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
          <div
            className={`h-full transition-all duration-300 ${occInfo.barClass}`}
            style={{ width: `${fillPct}%` }}
          />
        </div>

        {/* Confidence / Freshness & Anti-Misinformation Guardrail Row */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5 text-[11px]">
          <span
            className={`inline-flex items-center gap-1.5 font-semibold ${
              cardConfidence.confidenceLevel === 'high'
                ? 'text-emerald-800'
                : cardConfidence.confidenceLevel === 'medium'
                ? 'text-cyan-800'
                : 'text-slate-600'
            }`}
          >
            {cardConfidence.hasUnverifiedAnomaly ? (
              <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
            ) : (
              <ShieldCheck
                className={`w-3.5 h-3.5 shrink-0 ${
                  cardConfidence.confidenceLevel === 'high'
                    ? 'text-emerald-600'
                    : cardConfidence.confidenceLevel === 'medium'
                    ? 'text-cyan-600'
                    : 'text-slate-400'
                }`}
              />
            )}
            <span>
              {cardConfidence.reportCount === 0
                ? routeHasReports
                  ? 'Staged next in bay · Queue schedule'
                  : `No active reports on ${route.route_code || 'this route'} right now`
                : cardConfidence.isStale
                ? `Needs update · Last report ${cardConfidence.updatedAgoText}`
                : `Based on ${cardConfidence.reportCount} recent report${
                    cardConfidence.reportCount === 1 ? '' : 's'
                  } · Updated ${cardConfidence.updatedAgoText}`}
            </span>
          </span>

          {latestCrowdReport && (
            <button
              type="button"
              onClick={handleFlagLatestReport}
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 hover:text-rose-700 cursor-pointer py-0.5 px-1.5 rounded-md hover:bg-rose-50 transition"
              title="Flag inaccurate or tripper report"
            >
              <Flag className="w-3 h-3 shrink-0" />
              <span>Flag inaccurate</span>
            </button>
          )}
        </div>

        {cardConfidence.hasUnverifiedAnomaly && (
          <div className="p-2 rounded-xl bg-amber-50 border border-amber-200 text-[11px] font-semibold text-amber-950 flex items-start gap-1.5">
            <AlertTriangle className="w-3.5 h-3.5 text-amber-700 shrink-0 mt-0.5" />
            <span>
              {cardConfidence.anomalyNote ||
                'Conflicting low-trust / rapid-flip report flagged as unverified — verified status preserved.'}
            </span>
          </div>
        )}
      </div>

      {/* Bottom Interactive Row on Active Boarding Vehicle: 1-Tap Seat Report */}
      {isBoarding && !isBoarded && (
        <div className="pt-2.5 border-t border-slate-100 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <span className="font-bold text-slate-600">
              Update seat status · Trust-weighted consensus
            </span>
            <button
              type="button"
              onClick={() => onOpenExactReport(route.route_id)}
              className="inline-flex items-center gap-1 font-bold text-cyan-700 hover:text-cyan-900 cursor-pointer py-1 px-1.5 rounded-lg hover:bg-cyan-50 transition"
            >
              <Sparkles className="w-3.5 h-3.5 shrink-0" />
              <span>Exact seat count</span>
            </button>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => handleQuickUpdate('Maluwag')}
              className={`min-h-[44px] px-2 py-2 rounded-xl border text-xs font-extrabold transition active:scale-[0.98] cursor-pointer flex flex-col items-center justify-center leading-tight ${
                queueEntry.current_occupancy_status === 'Maluwag'
                  ? 'bg-emerald-600 text-white border-emerald-700 shadow-xs'
                  : 'bg-emerald-50 text-emerald-900 border-emerald-200 hover:bg-emerald-100'
              }`}
            >
              <span>Luwag</span>
              <span
                className={`text-[10px] font-medium ${
                  queueEntry.current_occupancy_status === 'Maluwag'
                    ? 'text-emerald-100'
                    : 'text-emerald-700'
                }`}
              >
                Plenty seats
              </span>
            </button>

            <button
              type="button"
              onClick={() => handleQuickUpdate('Kalahati')}
              className={`min-h-[44px] px-2 py-2 rounded-xl border text-xs font-extrabold transition active:scale-[0.98] cursor-pointer flex flex-col items-center justify-center leading-tight ${
                queueEntry.current_occupancy_status === 'Kalahati'
                  ? 'bg-amber-500 text-slate-950 border-amber-600 shadow-xs'
                  : 'bg-amber-50 text-amber-950 border-amber-200 hover:bg-amber-100'
              }`}
            >
              <span>Kalahati</span>
              <span
                className={`text-[10px] font-medium ${
                  queueEntry.current_occupancy_status === 'Kalahati'
                    ? 'text-amber-950'
                    : 'text-amber-800'
                }`}
              >
                Half-full
              </span>
            </button>

            <button
              type="button"
              onClick={() => handleQuickUpdate('Puno')}
              className={`min-h-[44px] px-2 py-2 rounded-xl border text-xs font-extrabold transition active:scale-[0.98] cursor-pointer flex flex-col items-center justify-center leading-tight ${
                queueEntry.current_occupancy_status === 'Puno'
                  ? 'bg-rose-600 text-white border-rose-700 shadow-xs'
                  : 'bg-rose-50 text-rose-900 border-rose-200 hover:bg-rose-100'
              }`}
            >
              <span>Puno</span>
              <span
                className={`text-[10px] font-medium ${
                  queueEntry.current_occupancy_status === 'Puno' ? 'text-rose-100' : 'text-rose-700'
                }`}
              >
                Full
              </span>
            </button>
          </div>
        </div>
      )}

      {/* Board This Jeepney / Active Ride Lock Action (Available on every approaching/boarding vehicle) */}
      <div className="pt-2.5 border-t border-slate-100 space-y-2">
        {isBoarded ? (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-emerald-800">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>Riding Now · Use live bar above to update seats</span>
            </span>
            <button
              type="button"
              onClick={() => endRide('manual')}
              className="min-h-[44px] px-3.5 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-800 border border-rose-200 text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition"
            >
              <LogOut className="w-3.5 h-3.5 shrink-0" />
              <span>Got Off / End Ride</span>
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={handleBoardClick}
            className={`w-full min-h-[44px] px-3.5 py-2.5 rounded-xl text-xs font-extrabold flex items-center justify-between gap-2 transition cursor-pointer ${
              isClosest || isBoarding
                ? 'bg-cyan-700 hover:bg-cyan-800 text-white shadow-xs'
                : 'bg-cyan-50 hover:bg-cyan-100 text-cyan-950 border border-cyan-200'
            }`}
          >
            <span className="flex items-center gap-1.5 truncate">
              <ArrowUpRight className="w-4 h-4 shrink-0" />
              <span>
                {hasOtherActiveRide ? 'Switch & Board This Jeepney' : 'Board This Jeepney'}
              </span>
            </span>
            <span
              className={`font-mono tabular-nums text-[11px] font-bold shrink-0 ${
                isClosest || isBoarding ? 'text-cyan-100' : 'text-cyan-700'
              }`}
            >
              {plateNumber} · {unitCode}
            </span>
          </button>
        )}

        {quickToast && (
          <p
            className={`text-xs font-semibold px-3 py-2 rounded-xl border ${
              quickToast.isError || quickToast.isWarning
                ? 'bg-amber-50 text-amber-900 border-amber-200'
                : 'bg-emerald-50 text-emerald-800 border-emerald-200'
            }`}
          >
            {quickToast.text}
          </p>
        )}
      </div>
    </article>
  );
};

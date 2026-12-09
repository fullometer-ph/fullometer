import React, { useEffect, useMemo, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { OccupancyStatus } from '../../types';
import { OccupancyBadge } from '../Common/OccupancyBadge';
import { getTrustTierInfo } from '../../utils/trustConsensus';
import { RIDE_UPDATE_COOLDOWN_MS, evaluateCorridorProximity } from '../../utils/rideMatching';
import {
  Bus,
  CheckCircle2,
  Clock,
  LogOut,
  Navigation,
  ShieldCheck,
  Sparkles,
  AlertTriangle,
} from 'lucide-react';

interface ActiveRidePanelProps {
  onOpenExactRideReport: (queueId: string) => void;
}

export const ActiveRidePanel: React.FC<ActiveRidePanelProps> = ({ onOpenExactRideReport }) => {
  const {
    activeRide,
    queues,
    vehicles,
    routes,
    terminals,
    userLatLong,
    locationSource,
    isSimulatedInTerminal,
    selectedTerminalId,
    currentUser,
    rateLimitMap,
    submitActiveRideOccupancy,
    endRide,
  } = useApp();

  const [nowTickMs, setNowTickMs] = useState<number>(() => Date.now());
  const [feedback, setFeedback] = useState<{
    text: string;
    isError: boolean;
    isWarning?: boolean;
  } | null>(null);

  useEffect(() => {
    if (!activeRide) return;
    const timer = setInterval(() => setNowTickMs(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [activeRide]);

  const rideQueue = useMemo(
    () => (activeRide ? queues.find((q) => q.queue_id === activeRide.queue_id) : undefined),
    [activeRide, queues]
  );
  const rideVehicle = useMemo(
    () => (activeRide ? vehicles.find((v) => v.vehicle_id === activeRide.vehicle_id) : undefined),
    [activeRide, vehicles]
  );
  const rideRoute = useMemo(
    () => (activeRide ? routes.find((r) => r.route_id === activeRide.route_id) : undefined),
    [activeRide, routes]
  );
  const rideTerminal = useMemo(
    () => (activeRide ? terminals.find((t) => t.terminal_id === activeRide.terminal_id) : undefined),
    [activeRide, terminals]
  );

  const proximity = useMemo(() => {
    if (!activeRide) return null;
    return evaluateCorridorProximity({
      userLatLong,
      route: rideRoute,
      terminal: rideTerminal,
      locationSource,
      isSimulatedInTerminal,
      selectedTerminalId,
    });
  }, [
    activeRide,
    userLatLong,
    rideRoute,
    rideTerminal,
    locationSource,
    isSimulatedInTerminal,
    selectedTerminalId,
  ]);

  if (!activeRide) return null;

  const currentStatus: OccupancyStatus = rideQueue?.current_occupancy_status || 'Kalahati';
  const maxCap = rideVehicle?.max_passenger_capacity || activeRide.max_capacity || 18;
  const paxCount = rideQueue?.current_passenger_count ?? Math.round(maxCap * 0.5);
  const seatsFree = Math.max(0, maxCap - paxCount);

  const boardedMins = Math.max(
    0,
    Math.floor((nowTickMs - new Date(activeRide.boarded_at).getTime()) / 60000)
  );

  const rideCooldownKey = `ride:${activeRide.queue_id}`;
  const lastRideUpdate = rateLimitMap[rideCooldownKey] || 0;
  const cooldownElapsed = nowTickMs - lastRideUpdate;
  const isCoolingDown = lastRideUpdate > 0 && cooldownElapsed < RIDE_UPDATE_COOLDOWN_MS;
  const cooldownSec = isCoolingDown
    ? Math.max(1, Math.ceil((RIDE_UPDATE_COOLDOWN_MS - cooldownElapsed) / 1000))
    : 0;

  const trustTier = getTrustTierInfo(currentUser.trust_score);

  const handleTapOccupancy = (status: OccupancyStatus) => {
    const res = submitActiveRideOccupancy(status);
    setFeedback({
      text: res.message,
      isError: !res.success,
      isWarning: Boolean(res.isAnomaly),
    });
    setTimeout(() => setFeedback(null), 4500);
  };

  return (
    <section
      aria-label="Active Ride Status"
      className="rounded-2xl bg-cyan-950 text-white border border-emerald-400/50 shadow-sm overflow-hidden"
    >
      {/* Top Status & End Ride Bar */}
      <div className="p-3.5 sm:p-4 bg-gradient-to-r from-emerald-900/60 via-cyan-950 to-cyan-900/90 border-b border-cyan-800/80 flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5 font-black uppercase tracking-wider text-emerald-300">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse shrink-0" />
              Riding Now
            </span>
            <span className="text-cyan-600" aria-hidden="true">
              ·
            </span>
            <span className="font-mono tabular-nums font-bold text-cyan-200 inline-flex items-center gap-1">
              <Clock className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
              {boardedMins === 0 ? 'Just boarded' : `${boardedMins}m on board`}
            </span>
            <span className="text-cyan-600" aria-hidden="true">
              ·
            </span>
            <span className="text-cyan-100 font-semibold">
              Bay {activeRide.bay_number} · {activeRide.route_code}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 min-w-0">
            <span className="inline-flex items-center px-2.5 py-1 rounded-lg bg-white text-slate-950 font-mono tabular-nums font-black text-sm tracking-wider shrink-0">
              {activeRide.plate_number}
            </span>
            <div className="min-w-0">
              <p className="text-sm sm:text-base font-extrabold text-white leading-tight break-words">
                {activeRide.body_number}
              </p>
              <p className="text-[11px] sm:text-xs text-cyan-200 break-words">
                {activeRide.route_name}
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 w-full sm:w-auto justify-between sm:justify-end">
          <div className="flex flex-col items-start sm:items-end gap-0.5">
            <OccupancyBadge status={currentStatus} size="md" labelMode="luwag" />
            <span className="text-[11px] font-mono tabular-nums font-bold text-cyan-100">
              {seatsFree > 0 ? `${seatsFree} seats open` : 'Full'} · {paxCount}/{maxCap}
            </span>
          </div>

          <button
            type="button"
            onClick={() => endRide('manual')}
            className="min-h-[44px] px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 transition cursor-pointer shrink-0 shadow-xs"
          >
            <LogOut className="w-4 h-4 shrink-0" />
            <span>Got Off / End Ride</span>
          </button>
        </div>
      </div>

      {/* Live Seat Update Controls + Consistency Guardrail */}
      <div className="p-3.5 sm:p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <div className="flex flex-wrap items-center gap-1.5 text-cyan-100 font-medium">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            <span>
              On-route verified
              {proximity ? ` · Near ${proximity.nearestStopName}` : ''}
            </span>
            <span className="text-cyan-600" aria-hidden="true">
              ·
            </span>
            <span className="inline-flex items-center gap-1 text-cyan-200">
              <ShieldCheck className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
              Trust {currentUser.trust_score.toFixed(1)} ({trustTier.multiplierText})
            </span>
          </div>

          <button
            type="button"
            onClick={() => onOpenExactRideReport(activeRide.queue_id)}
            className="min-h-[36px] px-2.5 py-1 rounded-lg bg-cyan-900 hover:bg-cyan-800 border border-cyan-700 text-cyan-100 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer transition shrink-0"
          >
            <Sparkles className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
            <span>Exact seat count</span>
          </button>
        </div>

        {/* 1-Tap Seat Availability Selector */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2 text-[11px]">
            <span className="font-bold text-cyan-100 flex items-center gap-1.5">
              <Bus className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
              <span>Tap to update live seats while riding:</span>
            </span>
            {isCoolingDown && (
              <span className="font-mono tabular-nums font-bold text-amber-300">
                Cooldown {Math.floor(cooldownSec / 60)}m {cooldownSec % 60}s
              </span>
            )}
          </div>

          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => handleTapOccupancy('Maluwag')}
              disabled={isCoolingDown}
              className={`min-h-[48px] px-2 py-2 rounded-xl border text-xs font-extrabold transition cursor-pointer flex flex-col items-center justify-center leading-tight disabled:opacity-55 disabled:cursor-not-allowed ${
                currentStatus === 'Maluwag'
                  ? 'bg-emerald-500 text-slate-950 border-emerald-300 shadow-sm'
                  : 'bg-cyan-900/80 text-emerald-200 border-cyan-700 hover:bg-emerald-900/70'
              }`}
            >
              <span>Luwag</span>
              <span
                className={`text-[10px] font-semibold ${
                  currentStatus === 'Maluwag' ? 'text-emerald-950' : 'text-emerald-300/80'
                }`}
              >
                Seats open
              </span>
            </button>

            <button
              type="button"
              onClick={() => handleTapOccupancy('Kalahati')}
              disabled={isCoolingDown}
              className={`min-h-[48px] px-2 py-2 rounded-xl border text-xs font-extrabold transition cursor-pointer flex flex-col items-center justify-center leading-tight disabled:opacity-55 disabled:cursor-not-allowed ${
                currentStatus === 'Kalahati'
                  ? 'bg-amber-400 text-slate-950 border-amber-200 shadow-sm'
                  : 'bg-cyan-900/80 text-amber-200 border-cyan-700 hover:bg-amber-900/60'
              }`}
            >
              <span>Kalahati</span>
              <span
                className={`text-[10px] font-semibold ${
                  currentStatus === 'Kalahati' ? 'text-amber-950' : 'text-amber-300/80'
                }`}
              >
                Half-full
              </span>
            </button>

            <button
              type="button"
              onClick={() => handleTapOccupancy('Puno')}
              disabled={isCoolingDown}
              className={`min-h-[48px] px-2 py-2 rounded-xl border text-xs font-extrabold transition cursor-pointer flex flex-col items-center justify-center leading-tight disabled:opacity-55 disabled:cursor-not-allowed ${
                currentStatus === 'Puno'
                  ? 'bg-rose-500 text-white border-rose-300 shadow-sm'
                  : 'bg-cyan-900/80 text-rose-200 border-cyan-700 hover:bg-rose-900/60'
              }`}
            >
              <span>Puno</span>
              <span
                className={`text-[10px] font-semibold ${
                  currentStatus === 'Puno' ? 'text-rose-100' : 'text-rose-300/80'
                }`}
              >
                Full
              </span>
            </button>
          </div>
        </div>

        {feedback && (
          <div
            className={`px-3 py-2 rounded-xl text-xs font-semibold flex items-start gap-2 border ${
              feedback.isError || feedback.isWarning
                ? 'bg-amber-950/80 text-amber-200 border-amber-600/60'
                : 'bg-emerald-950/80 text-emerald-200 border-emerald-500/60'
            }`}
          >
            {feedback.isError || feedback.isWarning ? (
              <AlertTriangle className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
            ) : (
              <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0 mt-0.5" />
            )}
            <span>{feedback.text}</span>
          </div>
        )}

        <p className="text-[11px] text-cyan-200/85 flex items-center gap-1.5">
          <Navigation className="w-3 h-3 text-cyan-300 shrink-0" />
          <span>
            Auto-release protection active: ends safely if trip completes or you move off the{' '}
            {activeRide.route_code} corridor.
          </span>
        </p>
      </div>
    </section>
  );
};

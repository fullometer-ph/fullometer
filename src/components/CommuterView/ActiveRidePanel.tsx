import React, { useEffect, useMemo, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { OccupancyStatus } from '../../types';
import { OccupancyBadge } from '../Common/OccupancyBadge';
import { RIDE_UPDATE_COOLDOWN_MS, evaluateCorridorProximity } from '../../utils/rideMatching';
import {
  CheckCircle2,
  Clock,
  LogOut,
  Navigation,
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
      aria-label="Active ride status"
      className="rounded-2xl bg-white text-[#0B3C4C] border border-[#0A5A70] p-4 sm:p-5 space-y-3 shadow-xs"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-[13px] text-[#3F5F6B] tabular-nums">
            <span className="font-semibold text-[#0A5A70]">Active ride</span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1">
              <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              {boardedMins === 0 ? 'Just started' : `${boardedMins} min on board`}
            </span>
            <span aria-hidden="true">·</span>
            <span>
              {activeRide.route_code} (Bay {activeRide.bay_number})
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[18px] font-semibold text-[#0B3C4C] tabular-nums">
              {activeRide.plate_number}
            </span>
            <span className="text-[14px] text-[#3F5F6B] truncate">{activeRide.route_name}</span>
          </div>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <div className="text-right">
            <OccupancyBadge status={currentStatus} size="md" />
            <p className="text-[13px] text-[#3F5F6B] tabular-nums mt-0.5">
              {seatsFree > 0 ? `${seatsFree} seats open` : 'Full'} ({paxCount}/{maxCap})
            </p>
          </div>
          <button
            type="button"
            onClick={() => endRide('manual')}
            className="min-h-[44px] px-3.5 rounded-xl border border-[#E5533D] text-[#991B1B] hover:bg-[#FDECEC] text-[13px] font-semibold inline-flex items-center gap-1.5 cursor-pointer transition"
          >
            <LogOut className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>End ride</span>
          </button>
        </div>
      </div>

      <div className="pt-3 border-t border-[#E3EEF1] space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-[13px]">
          <span className="inline-flex items-center gap-1.5 text-[#3F5F6B]">
            <Navigation className="w-4 h-4 text-[#0A5A70] shrink-0" aria-hidden="true" />
            <span>
              {proximity ? `Near ${proximity.nearestStopName}` : 'Tracking route'}
            </span>
          </span>
          <div className="flex items-center gap-2">
            {isCoolingDown && (
              <span className="text-[13px] font-medium text-[#92400E] tabular-nums">
                Wait {Math.floor(cooldownSec / 60)}m {cooldownSec % 60}s
              </span>
            )}
            <button
              type="button"
              onClick={() => onOpenExactRideReport(activeRide.queue_id)}
              className="min-h-[36px] px-2.5 rounded-lg text-[13px] font-semibold text-[#0A5A70] hover:bg-[#EAF6F8] inline-flex items-center gap-1 cursor-pointer transition"
            >
              <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Exact seat count</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2">
          {(['Maluwag', 'Kalahati', 'Puno'] as OccupancyStatus[]).map((st) => {
            const active = currentStatus === st;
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
                onClick={() => handleTapOccupancy(st)}
                disabled={isCoolingDown}
                className={`min-h-[44px] px-2 rounded-xl border text-[14px] font-semibold transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                  active ? activeStyle : 'bg-[#F6FAFB] border-[#E3EEF1] text-[#0B3C4C] hover:bg-[#EAF6F8]'
                }`}
              >
                {st}
              </button>
            );
          })}
        </div>

        {feedback && (
          <div
            className={`px-3 py-2 rounded-xl text-[13px] font-medium flex items-start gap-2 border ${
              feedback.isError || feedback.isWarning
                ? 'bg-[#FEF7E6] text-[#92400E] border-[#FDE68A]'
                : 'bg-[#EAFBF0] text-[#166534] border-[#BBF7D0]'
            }`}
          >
            {feedback.isError || feedback.isWarning ? (
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            ) : (
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            )}
            <span>{feedback.text}</span>
          </div>
        )}
      </div>
    </section>
  );
};

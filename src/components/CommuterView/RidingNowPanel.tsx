import React, { useEffect, useMemo, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { OccupancyStatus } from '../../types';
import { OccupancyBadge } from '../Common/OccupancyBadge';
import { RIDE_UPDATE_COOLDOWN_MS, evaluateCorridorProximity } from '../../utils/rideMatching';
import { getCommuterCopy } from '../../utils/i18n';
import {
  CheckCircle2,
  Users,
  AlertCircle,
  Clock,
  LogOut,
  Info,
  AlertTriangle,
} from 'lucide-react';

interface RidingNowPanelProps {
  onOpenExactRideReport: (queueId: string) => void;
}

export const RidingNowPanel: React.FC<RidingNowPanelProps> = ({ onOpenExactRideReport }) => {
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
    currentUser,
    language,
  } = useApp();

  const t = getCommuterCopy(language);
  const [nowTickMs, setNowTickMs] = useState<number>(() => Date.now());
  const [showVerifiedTip, setShowVerifiedTip] = useState(false);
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
    () => (activeRide ? terminals.find((term) => term.terminal_id === activeRide.terminal_id) : undefined),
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
  const openSeats = Math.max(0, maxCap - paxCount);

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

  const seatButtons: Array<{
    status: OccupancyStatus;
    label: string;
    sub: string;
    icon: React.ReactNode;
    activeClass: string;
  }> = [
    {
      status: 'Maluwag',
      label: 'Luwag',
      sub: 'Seats open',
      icon: <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />,
      activeClass: 'bg-[var(--ok)] text-white border-[var(--ok)]',
    },
    {
      status: 'Kalahati',
      label: 'Kalahati',
      sub: 'Half full',
      icon: <Users className="w-4 h-4 shrink-0" aria-hidden="true" />,
      activeClass: 'bg-[var(--warn)] text-[#053c4e] border-[var(--warn)]',
    },
    {
      status: 'Puno',
      label: 'Puno',
      sub: 'Full',
      icon: <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />,
      activeClass: 'bg-[var(--bad)] text-white border-[var(--bad)]',
    },
  ];

  return (
    <section
      aria-label="Riding now"
      className="rounded-2xl bg-[var(--brand-900)] text-white p-4 sm:p-5 space-y-4 shadow-sm"
    >
      {/* Top Row: Plate, Route, Live Status Chip */}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-[14px] text-white/80 tabular-nums">
            <span className="font-semibold text-white">Riding now</span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1">
              <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              {boardedMins === 0 ? 'Just boarded' : `${boardedMins} min`}
            </span>
          </div>

          <div className="flex flex-wrap items-baseline gap-2">
            <span className="text-[20px] font-bold tracking-tight text-white tabular-nums">
              {activeRide.plate_number}
            </span>
            <span className="text-[14px] text-white/85 truncate">
              {activeRide.route_code}
            </span>
          </div>
        </div>

        <div className="flex flex-col items-end gap-1 shrink-0">
          <OccupancyBadge status={currentStatus} size="md" inverted />
          <span className="text-[14px] text-white/85 tabular-nums">
            {openSeats} of {maxCap} open
          </span>
        </div>
      </div>

      {/* Collapsed Verified on route line + Info Tooltip */}
      <div className="relative">
        <div className="flex flex-wrap items-center justify-between gap-2 text-[14px] text-white/85">
          <div className="inline-flex items-center gap-1.5 min-w-0">
            <CheckCircle2 className="w-4 h-4 text-[var(--ok)] shrink-0" aria-hidden="true" />
            <span className="truncate">
              {t.verifiedOnRoute}
              {proximity?.nearestStopName ? ` · Near ${proximity.nearestStopName}` : ''}
            </span>
            <button
              type="button"
              onClick={() => setShowVerifiedTip((v) => !v)}
              aria-label="Verification and auto-release details"
              aria-expanded={showVerifiedTip}
              title={`Trust score ${currentUser.trust_score.toFixed(1)}/5.0. Auto-ends after 75 min or if you leave the route.`}
              className="min-w-[36px] min-h-[36px] rounded-lg hover:bg-white/10 inline-flex items-center justify-center cursor-pointer shrink-0"
            >
              <Info className="w-4 h-4 text-white/80" aria-hidden="true" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => onOpenExactRideReport(activeRide.queue_id)}
            className="text-[14px] font-semibold text-white underline-offset-2 hover:underline cursor-pointer"
          >
            Exact seat count
          </button>
        </div>

        {showVerifiedTip && (
          <div className="mt-2 p-3 rounded-xl bg-black/25 border border-white/15 text-[14px] text-white/90 leading-snug">
            Verified via your route position (Trust {currentUser.trust_score.toFixed(1)}/5.0). Riding status ends automatically after 75 minutes or when you leave the corridor.
          </div>
        )}
      </div>

      {/* Large 56px+ Seat Status Buttons */}
      <div className="space-y-2">
        {isCoolingDown && (
          <p className="text-[14px] text-white/80 tabular-nums">
            Next update available in {Math.floor(cooldownSec / 60)}m {cooldownSec % 60}s
          </p>
        )}

        <div className="grid grid-cols-3 gap-2.5">
          {seatButtons.map((btn) => {
            const isSelected = currentStatus === btn.status;
            return (
              <button
                key={btn.status}
                type="button"
                onClick={() => handleTapOccupancy(btn.status)}
                disabled={isCoolingDown}
                className={`min-h-[56px] px-2 py-2 rounded-xl border flex flex-col items-center justify-center gap-0.5 transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                  isSelected
                    ? btn.activeClass
                    : 'bg-white/10 border-white/20 text-white hover:bg-white/15'
                }`}
              >
                <span className="inline-flex items-center gap-1 text-[15px] font-semibold">
                  {btn.icon}
                  <span>{btn.label}</span>
                </span>
                <span className={`text-[12px] ${isSelected ? 'opacity-95' : 'text-white/75'}`}>
                  {btn.sub}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {feedback && (
        <div
          className={`px-3.5 py-2.5 rounded-xl text-[14px] font-medium flex items-start gap-2 border ${
            feedback.isError || feedback.isWarning
              ? 'bg-[var(--warn-bg)] text-[var(--warn-text)] border-[var(--warn)]/40'
              : 'bg-[var(--ok-bg)] text-[var(--ok-text)] border-[var(--ok)]/40'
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

      {/* Separated Red "Got off / End ride" Button */}
      <div className="pt-3 mt-1 border-t border-white/15">
        <button
          type="button"
          onClick={() => endRide('manual')}
          className="w-full min-h-[48px] px-4 rounded-xl bg-[var(--bad)] hover:opacity-95 text-white text-[15px] font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition"
        >
          <LogOut className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{t.endRideLabel}</span>
        </button>
      </div>
    </section>
  );
};

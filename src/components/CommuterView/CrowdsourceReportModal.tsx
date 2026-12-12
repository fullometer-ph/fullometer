import React, { useState, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import { OccupancyStatus } from '../../types';
import { getTrustTierInfo, REPORT_COOLDOWN_MS } from '../../utils/trustConsensus';
import { RIDE_UPDATE_COOLDOWN_MS } from '../../utils/rideMatching';
import { X, CheckCircle2, Sparkles, AlertCircle, LogIn } from 'lucide-react';

interface CrowdsourceReportModalProps {
  routeId: string;
  queueId?: string;
  onClose: () => void;
}

export const CrowdsourceReportModal: React.FC<CrowdsourceReportModalProps> = ({
  routeId,
  queueId,
  onClose,
}) => {
  const {
    routes,
    vehicles,
    queues,
    submitOccupancyReport,
    submitActiveRideOccupancy,
    activeRide,
    boardVehicle,
    isInsideTerminalGeofence,
    distanceToTerminalMeters,
    currentUser,
    rateLimitMap,
    dailyPointsEarned,
    dailyPointsCap,
    firebaseUser,
    pitchModeEnabled,
    openLoginModal,
  } = useApp();

  const route = routes.find((r) => r.route_id === routeId);
  const activeQ = queueId
    ? queues.find((q) => q.queue_id === queueId)
    : queues.find((q) => q.route_id === routeId && q.dispatch_status === 'Active_Boarding');
  const activeVeh = activeQ ? vehicles.find((v) => v.vehicle_id === activeQ.vehicle_id) : undefined;
  const maxCap = activeVeh?.max_passenger_capacity || 18;
  const isFromActiveRide = Boolean(queueId && activeRide && activeRide.queue_id === queueId);

  const [selectedStatus, setSelectedStatus] = useState<OccupancyStatus>(
    activeQ?.current_occupancy_status || 'Kalahati'
  );
  const [passengerCount, setPassengerCount] = useState<number>(
    activeQ?.current_passenger_count || Math.round(maxCap * 0.6)
  );
  const [statusMessage, setStatusMessage] = useState<{
    text: string;
    isError: boolean;
    isWarning?: boolean;
  } | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  const trustTier = getTrustTierInfo(currentUser.trust_score);
  const requiresCommuterSignIn = !firebaseUser && !pitchModeEnabled;

  // Check per-bay AND per-vehicle rate limit status (or 90s active ride cooldown)
  const routeCooldown = rateLimitMap[routeId] || 0;
  const vehCooldown = activeQ ? rateLimitMap[activeQ.vehicle_id] || 0 : 0;
  const rideCooldown = activeQ ? rateLimitMap[`ride:${activeQ.queue_id}`] || 0 : 0;
  const lastReportTime = isFromActiveRide ? rideCooldown : Math.max(routeCooldown, vehCooldown);
  const activeCooldownMs = isFromActiveRide ? RIDE_UPDATE_COOLDOWN_MS : REPORT_COOLDOWN_MS;
  const elapsed = nowMs - lastReportTime;
  const isRateLimited = lastReportTime > 0 && elapsed < activeCooldownMs;
  const remainingSec = Math.max(0, Math.ceil((activeCooldownMs - elapsed) / 1000));

  useEffect(() => {
    if (!isRateLimited) return;
    const timer = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [isRateLimited]);

  const handleSelectStatus = (status: OccupancyStatus) => {
    setSelectedStatus(status);
    if (status === 'Puno') setPassengerCount(maxCap);
    else if (status === 'Kalahati') setPassengerCount(Math.round(maxCap * 0.6));
    else if (status === 'Maluwag') setPassengerCount(Math.round(maxCap * 0.25));
  };

  const handleSubmit = () => {
    setIsSubmitting(true);
    setStatusMessage(null);

    const result = isFromActiveRide
      ? submitActiveRideOccupancy(selectedStatus, passengerCount)
      : submitOccupancyReport(routeId, selectedStatus, passengerCount);

    if (result.success) {
      setStatusMessage({
        text: result.message,
        isError: false,
        isWarning: Boolean(result.isAnomaly),
      });
      setTimeout(() => {
        onClose();
      }, result.isAnomaly ? 2400 : 1400);
    } else {
      setStatusMessage({ text: result.message, isError: true });
      setIsSubmitting(false);
    }
  };

  if (!route) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 p-0 sm:p-4 backdrop-blur-xs">
      <div className="w-full sm:max-w-lg rounded-t-2xl sm:rounded-2xl bg-[var(--surface)] border border-[var(--line)] p-5 sm:p-6 shadow-2xl text-[var(--ink)] max-h-[90dvh] overflow-y-auto no-scrollbar overscroll-contain animate-in slide-in-from-bottom duration-200">
        <div className="sm:hidden pb-3 flex justify-center">
          <div className="w-10 h-1.5 rounded-full bg-[var(--line)]" />
        </div>
        {/* Header */}
        <div className="flex items-start justify-between gap-2 pb-3 border-b border-[var(--line)]">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5 mb-1">
              <span className="px-2 py-0.5 rounded-md bg-[var(--brand-700)] text-white text-[12px] font-semibold">
                Seat report
              </span>
              <span className="text-[12px] font-semibold text-[var(--ink-muted)]">
                {route.route_code || 'Jeepney route'}
              </span>
            </div>
            <h2 className="text-[20px] font-bold text-[var(--ink)]">{route.route_name}</h2>
            <p className="text-[14px] text-[var(--ink-muted)]">
              {activeVeh?.body_number || 'PUV'} · {activeVeh?.plate_number || 'N/A'}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close report modal"
            className="min-h-[44px] min-w-[44px] rounded-full text-[var(--ink-muted)] hover:text-[var(--ink)] hover:bg-[var(--surface-subtle)] transition flex items-center justify-center shrink-0 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Geofence / On-Ride Corridor Check Notice */}
        <div className="my-4 space-y-2.5">
          {isFromActiveRide ? (
            <div className="flex items-center gap-2 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>
                <strong>On-Board Ride Verified:</strong> Updating live seat count for{' '}
                <strong>{activeVeh?.plate_number || activeRide?.plate_number}</strong> along{' '}
                {route.route_code}.
              </span>
            </div>
          ) : isInsideTerminalGeofence ? (
            <div className="flex items-center gap-2 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>
                <strong>GPS Verified:</strong> You are within {distanceToTerminalMeters}m of the loading area.
              </span>
            </div>
          ) : (
            <div className="flex items-start justify-between gap-2.5 p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs">
              <div className="flex items-start gap-2 min-w-0">
                <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <strong>Outside loading area ({distanceToTerminalMeters}m away):</strong> Seat reports require being within 200m of the stop or riding the jeepney.
                  {pitchModeEnabled && (
                    <p className="text-[11px] text-amber-700 mt-0.5">
                      Demo tip: Use Demo tools to simulate terminal arrival or tap &ldquo;I&apos;m riding this jeep&rdquo;.
                    </p>
                  )}
                </div>
              </div>
              {activeQ && (
                <button
                  type="button"
                  onClick={() => {
                    const res = boardVehicle(activeQ.queue_id);
                    setStatusMessage({ text: res.message, isError: !res.success });
                    if (res.success) {
                      setTimeout(() => onClose(), 900);
                    }
                  }}
                  className="min-h-[36px] px-2.5 rounded-lg bg-[#0b5c70] text-white font-semibold text-xs shrink-0 cursor-pointer"
                >
                  I&apos;m riding this jeep
                </button>
              )}
            </div>
          )}

          {route.is_passing_corridor && (
            <div className="p-2.5 rounded-xl bg-amber-50/90 border border-amber-200 text-[11px] font-semibold text-amber-950">
              Passing Jeepney Tip: {route.route_code} units arrive from Lemery or Mabini with onboard passengers already seated before reaching BPI Bauan &amp; San Pascual.
            </div>
          )}
        </div>

        {/* 1-Tap Capacity Options */}
        <div className="space-y-3">
          <label className="text-[14px] font-semibold text-[var(--ink-muted)] block">
            Tap current seat occupancy:
          </label>

          <div className="grid grid-cols-3 gap-2 sm:gap-2.5">
            {/* Seats Available (Luwag) */}
            <button
              type="button"
              onClick={() => handleSelectStatus('Maluwag')}
              className={`p-3 rounded-2xl border text-center transition-all cursor-pointer min-h-[68px] ${
                selectedStatus === 'Maluwag'
                  ? 'border-[var(--ok)] bg-[var(--ok-bg)] ring-2 ring-[var(--ok)]/40 text-[var(--ok-text)]'
                  : 'border-[var(--line)] bg-[var(--surface-subtle)] text-[var(--ink)] hover:bg-[var(--ok-bg)]/50'
              }`}
            >
              <CheckCircle2 className="w-5 h-5 mx-auto mb-1 text-[var(--ok)]" />
              <p className="font-bold text-[14px] leading-tight">Luwag</p>
              <p className="text-[12px] opacity-80 mt-0.5">0–40%</p>
            </button>

            {/* Almost Full (Kalahati) */}
            <button
              type="button"
              onClick={() => handleSelectStatus('Kalahati')}
              className={`p-3 rounded-2xl border text-center transition-all cursor-pointer min-h-[68px] ${
                selectedStatus === 'Kalahati'
                  ? 'border-[var(--warn)] bg-[var(--warn-bg)] ring-2 ring-[var(--warn)]/40 text-[var(--warn-text)]'
                  : 'border-[var(--line)] bg-[var(--surface-subtle)] text-[var(--ink)] hover:bg-[var(--warn-bg)]/50'
              }`}
            >
              <AlertCircle className="w-5 h-5 mx-auto mb-1 text-[var(--warn)]" />
              <p className="font-bold text-[14px] leading-tight">Kalahati</p>
              <p className="text-[12px] opacity-80 mt-0.5">41–80%</p>
            </button>

            {/* Full (Puno) */}
            <button
              type="button"
              onClick={() => handleSelectStatus('Puno')}
              className={`p-3 rounded-2xl border text-center transition-all cursor-pointer min-h-[68px] ${
                selectedStatus === 'Puno'
                  ? 'border-[var(--bad)] bg-[var(--bad-bg)] ring-2 ring-[var(--bad)]/40 text-[var(--bad-text)]'
                  : 'border-[var(--line)] bg-[var(--surface-subtle)] text-[var(--ink)] hover:bg-[var(--bad-bg)]/50'
              }`}
            >
              <AlertCircle className="w-5 h-5 mx-auto mb-1 text-[var(--bad)]" />
              <p className="font-bold text-[14px] leading-tight">Puno</p>
              <p className="text-[12px] opacity-80 mt-0.5">81–100%</p>
            </button>
          </div>
        </div>

        {/* Passenger Count Fine Tuning Counter & Slider */}
        <div className="mt-5 p-4 rounded-2xl bg-[var(--surface-subtle)] border border-[var(--line)] space-y-3">
          <div className="flex items-center justify-between gap-2 text-[14px]">
            <span className="font-semibold text-[var(--ink)]">Exact seats occupied:</span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-label="Decrease occupied seats"
                onClick={() => {
                  const val = Math.max(0, passengerCount - 1);
                  setPassengerCount(val);
                  if (val / maxCap > 0.8) setSelectedStatus('Puno');
                  else if (val / maxCap > 0.4) setSelectedStatus('Kalahati');
                  else setSelectedStatus('Maluwag');
                }}
                className="w-11 h-11 rounded-xl bg-[var(--surface)] border border-[var(--line)] font-bold text-[var(--ink)] hover:bg-[var(--accent-soft)] cursor-pointer flex items-center justify-center"
              >
                -
              </button>
              <span className="tabular-nums font-bold text-[15px] text-[var(--accent)] min-w-[76px] text-center">
                {passengerCount} / {maxCap}
              </span>
              <button
                type="button"
                aria-label="Increase occupied seats"
                onClick={() => {
                  const val = Math.min(maxCap, passengerCount + 1);
                  setPassengerCount(val);
                  if (val / maxCap > 0.8) setSelectedStatus('Puno');
                  else if (val / maxCap > 0.4) setSelectedStatus('Kalahati');
                  else setSelectedStatus('Maluwag');
                }}
                className="w-11 h-11 rounded-xl bg-[var(--surface)] border border-[var(--line)] font-bold text-[var(--ink)] hover:bg-[var(--accent-soft)] cursor-pointer flex items-center justify-center"
              >
                +
              </button>
            </div>
          </div>

          <input
            type="range"
            min={0}
            max={maxCap}
            value={passengerCount}
            onChange={(e) => {
              const val = parseInt(e.target.value, 10);
              setPassengerCount(val);
              if (val / maxCap > 0.8) setSelectedStatus('Puno');
              else if (val / maxCap > 0.4) setSelectedStatus('Kalahati');
              else setSelectedStatus('Maluwag');
            }}
            className="w-full accent-[var(--accent)] cursor-pointer"
          />

          <div className="flex justify-between text-[12px] text-[var(--ink-muted)] tabular-nums">
            <span>0 empty</span>
            <span>{Math.round(maxCap / 2)} half</span>
            <span>{maxCap} full</span>
          </div>
        </div>

        {/* Trust Score & Anti-Spam Safeguards Info */}
        <div className="mt-4 p-3 rounded-xl bg-[var(--accent-soft)] border border-[var(--line)] text-[14px] text-[var(--ink)] flex items-start gap-2.5">
          <Sparkles className="w-4 h-4 text-[var(--accent)] shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="font-semibold">
              Trust-weighted consensus
            </p>
            <p className="text-[12px] text-[var(--ink-muted)] leading-relaxed tabular-nums">
              Trust score: <strong className="text-[var(--ink)]">{currentUser.trust_score.toFixed(1)}/5.0</strong> ({trustTier.label} · <strong>{trustTier.multiplierText}</strong>). Today: <strong>{dailyPointsEarned}/{dailyPointsCap} pts</strong>.
            </p>
          </div>
        </div>

        {/* Sign-in prompt when browsing as Guest */}
        {requiresCommuterSignIn && (
          <div className="mt-4 p-3 rounded-xl bg-[var(--accent-soft)] border border-[var(--line)] flex flex-wrap items-center justify-between gap-2 text-[14px]">
            <span className="text-[var(--ink)] font-medium">
              Sign in to submit verified updates and earn Trust Points.
            </span>
            <button
              type="button"
              onClick={() => openLoginModal('Commuter')}
              className="min-h-[44px] px-3.5 py-2 rounded-xl bg-[var(--brand-700)] text-white font-semibold inline-flex items-center gap-1.5 cursor-pointer transition"
            >
              <LogIn className="w-4 h-4" />
              <span>Sign in</span>
            </button>
          </div>
        )}

        {/* Status / Error feedback */}
        {statusMessage && (
          <div
            className={`mt-4 p-3 rounded-xl text-[14px] font-semibold border ${
              statusMessage.isError
                ? 'bg-[var(--bad-bg)] text-[var(--bad-text)] border-[var(--bad)]/40'
                : statusMessage.isWarning
                ? 'bg-[var(--warn-bg)] text-[var(--warn-text)] border-[var(--warn)]/40'
                : 'bg-[var(--ok-bg)] text-[var(--ok-text)] border-[var(--ok)]/40'
            }`}
          >
            {statusMessage.text}
          </div>
        )}

        {isRateLimited && !statusMessage && (
          <div className="mt-3 p-2.5 rounded-xl bg-[var(--surface-subtle)] border border-[var(--line)] text-[var(--ink)] text-[14px] text-center tabular-nums font-semibold">
            Cooldown active: {Math.floor(remainingSec / 60)}m {String(remainingSec % 60).padStart(2, '0')}s remaining before next report.
          </div>
        )}

        {/* Submit Actions */}
        <div className="mt-6 flex flex-col-reverse sm:flex-row items-stretch sm:items-center gap-2.5 sm:gap-3">
          <button
            type="button"
            onClick={onClose}
            className="w-full sm:w-1/3 py-3 px-4 rounded-xl border border-[var(--line)] text-[var(--ink)] font-semibold text-[14px] hover:bg-[var(--surface-subtle)] transition cursor-pointer min-h-[48px]"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            disabled={isSubmitting || isRateLimited}
            className={`w-full sm:w-2/3 py-3 px-4 rounded-xl font-semibold text-[14px] transition cursor-pointer min-h-[48px] flex items-center justify-center gap-2 ${
              isRateLimited
                ? 'bg-[var(--surface-subtle)] text-[var(--ink-muted)] cursor-not-allowed'
                : 'bg-[var(--accent)] hover:opacity-95 text-white'
            }`}
          >
            <Sparkles className="w-4 h-4" />
            <span>{isSubmitting ? 'Submitting report...' : 'Submit seat report'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};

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
      <div className="w-full sm:max-w-lg rounded-t-2xl sm:rounded-2xl bg-white p-5 sm:p-6 shadow-2xl text-[#1E293B] max-h-[90dvh] overflow-y-auto no-scrollbar overscroll-contain animate-in slide-in-from-bottom duration-200">
        <div className="sm:hidden pb-3 flex justify-center">
          <div className="w-10 h-1.5 rounded-full bg-slate-300" />
        </div>
        {/* Header */}
        <div className="flex items-start justify-between gap-2 pb-3 border-b border-slate-100">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5 mb-1">
              <span className="px-2 py-0.5 rounded-md bg-cyan-600 text-white text-[10px] font-extrabold uppercase">
                Crowdsource Report
              </span>
              <span className="text-xs font-semibold text-slate-500">
                Bay {activeQ?.bay_number || 1}
              </span>
              {route.is_passing_corridor ? (
                <span className="px-2 py-0.5 rounded-md bg-amber-100 text-amber-950 border border-amber-300 text-[10px] font-black uppercase">
                  Passing Route (Pre-Loaded)
                </span>
              ) : (
                <span className="px-2 py-0.5 rounded-md bg-cyan-50 text-cyan-900 border border-cyan-200 text-[10px] font-bold uppercase">
                  Direct Origin Bay
                </span>
              )}
            </div>
            <h2 className="text-lg font-bold text-cyan-950">{route.route_name}</h2>
            <p className="text-xs text-slate-500">
              Vehicle: {activeVeh?.body_number || 'PUV'} ({activeVeh?.plate_number || 'N/A'})
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close report modal"
            className="min-h-[44px] min-w-[44px] rounded-full text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition flex items-center justify-center shrink-0 cursor-pointer"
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
                <strong>GPS Verified:</strong> You are within {distanceToTerminalMeters}m of the loading bay.
              </span>
            </div>
          ) : (
            <div className="flex items-start gap-2 p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs">
              <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <div>
                <strong>Geofence Warning ({distanceToTerminalMeters}m away):</strong> FullOMeter requires reporters to be within 200m of the terminal bay (or board the jeepney first).
                <p className="text-[11px] text-amber-700 mt-0.5">
                  (Tip: Use the Simulation Suite toolbar at the bottom right to set "At Terminal" or tap "Board This Jeepney" on your vehicle!)
                </p>
              </div>
            </div>
          )}

          {route.is_passing_corridor && (
            <div className="p-2.5 rounded-xl bg-amber-50/90 border border-amber-200 text-[11px] font-semibold text-amber-950">
              Passing Corridor Tip: {route.route_code} units arrive from Lemery / Mabini with onboard passengers already seated before reaching Bauan Plaza &amp; San Pascual.
            </div>
          )}
        </div>

        {/* 1-Tap Capacity Options */}
        <div className="space-y-3">
          <label className="text-xs font-bold uppercase tracking-wider text-slate-500">
            Tap current occupancy level:
          </label>

          <div className="grid grid-cols-3 gap-2 sm:gap-2.5">
            {/* Seats Available (Maluwag) */}
            <button
              type="button"
              onClick={() => handleSelectStatus('Maluwag')}
              className={`p-2.5 sm:p-3 rounded-2xl border text-center transition-all cursor-pointer min-h-[68px] ${
                selectedStatus === 'Maluwag'
                  ? 'border-[#10B981] bg-[#D1FAE5] ring-2 ring-[#10B981]/50 shadow-sm'
                  : 'border-slate-200 bg-white hover:bg-emerald-50/50'
              }`}
            >
              <span className="text-lg block mb-0.5">🟢</span>
              <p className="font-extrabold text-[11px] sm:text-xs text-[#065F46] leading-tight">Seats Available</p>
              <p className="text-[9.5px] sm:text-[10px] font-bold text-emerald-700 mt-0.5">Luwag (0–40%)</p>
            </button>

            {/* Almost Full (Kalahati) */}
            <button
              type="button"
              onClick={() => handleSelectStatus('Kalahati')}
              className={`p-2.5 sm:p-3 rounded-2xl border text-center transition-all cursor-pointer min-h-[68px] ${
                selectedStatus === 'Kalahati'
                  ? 'border-[#F59E0B] bg-[#FEF3C7] ring-2 ring-[#F59E0B]/50 shadow-sm'
                  : 'border-slate-200 bg-white hover:bg-amber-50/50'
              }`}
            >
              <span className="text-lg block mb-0.5">🟡</span>
              <p className="font-extrabold text-[11px] sm:text-xs text-[#92400E] leading-tight">Almost Full</p>
              <p className="text-[9.5px] sm:text-[10px] font-bold text-amber-800 mt-0.5">Kalahati (41–80%)</p>
            </button>

            {/* Full (Puno) */}
            <button
              type="button"
              onClick={() => handleSelectStatus('Puno')}
              className={`p-2.5 sm:p-3 rounded-2xl border text-center transition-all cursor-pointer min-h-[68px] ${
                selectedStatus === 'Puno'
                  ? 'border-[#EF4444] bg-[#FEE2E2] ring-2 ring-[#EF4444]/50 shadow-sm'
                  : 'border-slate-200 bg-white hover:bg-red-50/50'
              }`}
            >
              <span className="text-lg block mb-0.5">🔴</span>
              <p className="font-extrabold text-[11px] sm:text-xs text-[#991B1B] leading-tight">Full</p>
              <p className="text-[9.5px] sm:text-[10px] font-bold text-rose-700 mt-0.5">Puno (81–100%)</p>
            </button>
          </div>
        </div>

        {/* Passenger Count Fine Tuning Counter & Slider */}
        <div className="mt-5 p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="font-bold text-slate-700">Exact Seats Occupied:</span>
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
                className="w-9 h-9 rounded-lg bg-white border border-slate-300 font-black text-slate-700 hover:bg-slate-100 cursor-pointer flex items-center justify-center"
              >
                -
              </button>
              <span className="font-mono font-bold text-sm text-cyan-700 min-w-[76px] text-center">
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
                className="w-9 h-9 rounded-lg bg-white border border-slate-300 font-black text-slate-700 hover:bg-slate-100 cursor-pointer flex items-center justify-center"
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
            className="w-full accent-cyan-600 cursor-pointer"
          />

          <div className="flex justify-between text-[10px] text-slate-400 font-mono">
            <span>0 Empty</span>
            <span>{Math.round(maxCap / 2)} Half</span>
            <span>{maxCap} Full Capacity</span>
          </div>
        </div>

        {/* Trust Score & Anti-Spam Safeguards Info */}
        <div className="mt-4 p-3 rounded-xl bg-cyan-50 border border-cyan-200 text-xs text-cyan-950 flex items-start gap-2.5">
          <Sparkles className="w-4 h-4 text-cyan-600 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="font-bold">
              Trust-Weighted Consensus &amp; Anti-Spam Guard
            </p>
            <p className="text-[11px] text-cyan-900/90 leading-relaxed">
              Your Trust Score: <strong className="text-cyan-900">{currentUser.trust_score.toFixed(1)}/5.0</strong> ({trustTier.label} · <strong>{trustTier.multiplierText}</strong> weight). Daily points: <strong>{dailyPointsEarned}/{dailyPointsCap} pts</strong>.
            </p>
            <p className="text-[10px] text-cyan-800/90">
              3-minute per-vehicle/bay cooldown prevents spam. Conflicting outliers are flagged unverified (0 pts).
            </p>
          </div>
        </div>

        {/* Sign-in prompt when browsing as Guest */}
        {requiresCommuterSignIn && (
          <div className="mt-4 p-3 rounded-xl bg-[#EAF6F8] border border-[#1597B3]/30 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="text-[#0A5A70] font-semibold">
              Sign in as a commuter to submit verified occupancy updates and earn trust points.
            </span>
            <button
              type="button"
              onClick={() => openLoginModal('Commuter')}
              className="min-h-[40px] px-3 py-1.5 rounded-xl bg-[#0A5A70] hover:bg-[#08485A] text-white font-bold inline-flex items-center gap-1.5 cursor-pointer transition"
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>Sign In</span>
            </button>
          </div>
        )}

        {/* Status / Error feedback */}
        {statusMessage && (
          <div
            className={`mt-4 p-3 rounded-xl text-xs font-semibold ${
              statusMessage.isError
                ? 'bg-red-50 text-red-800 border border-red-200'
                : statusMessage.isWarning
                ? 'bg-amber-50 text-amber-900 border border-amber-200'
                : 'bg-emerald-50 text-emerald-800 border border-emerald-200'
            }`}
          >
            {statusMessage.text}
          </div>
        )}

        {isRateLimited && !statusMessage && (
          <div className="mt-3 p-2.5 rounded-xl bg-slate-100 text-slate-700 text-xs text-center font-mono tabular-nums font-bold">
            Cooldown active: {Math.floor(remainingSec / 60)}m {String(remainingSec % 60).padStart(2, '0')}s remaining before next submission.
          </div>
        )}

        {/* Submit Actions */}
        <div className="mt-6 flex flex-col-reverse sm:flex-row items-stretch sm:items-center gap-2.5 sm:gap-3">
          <button
            type="button"
            onClick={onClose}
            className="w-full sm:w-1/3 py-3 px-4 rounded-xl border border-slate-300 text-slate-700 font-bold text-xs hover:bg-slate-50 transition cursor-pointer min-h-[48px]"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            disabled={isSubmitting || isRateLimited}
            className={`w-full sm:w-2/3 py-3 px-4 rounded-xl font-bold text-xs transition cursor-pointer min-h-[48px] flex items-center justify-center gap-2 ${
              isRateLimited
                ? 'bg-slate-300 text-slate-500 cursor-not-allowed'
                : 'bg-cyan-600 hover:bg-cyan-700 text-white shadow-md shadow-cyan-600/20'
            }`}
          >
            <Sparkles className="w-4 h-4" />
            <span>{isSubmitting ? 'Submitting Report...' : 'Confirm & Submit Status'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};

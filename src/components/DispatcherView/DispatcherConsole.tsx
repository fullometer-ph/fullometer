import React, { useState, useMemo } from 'react';
import { useApp } from '../../context/AppContext';
import { QueueKanban } from './QueueKanban';
import { SmsTelemetryWidget } from './SmsTelemetryWidget';
import { ManualVehicleArrivalModal } from './ManualVehicleArrivalModal';
import { TRAFFIC_LEVEL_META, formatLastUpdatedAgo } from '../../utils/trafficEngine';
import {
  Radio,
  AlertTriangle,
  UserCheck,
  OctagonAlert,
  PauseCircle,
  PlayCircle,
  Activity,
} from 'lucide-react';

export const DispatcherConsole: React.FC = () => {
  const {
    activeTerminal,
    activeBayNumber,
    setActiveBayNumber,
    isEmergencyPaused,
    toggleEmergencyPause,
    currentUser,
    playChime,
    trafficSegments,
    trafficUpdatedAtMs,
    currentTimeMs,
    heldBayNumbers,
    toggleHoldBay,
    releaseHeldBay,
  } = useApp();

  const [isArrivalModalOpen, setIsArrivalModalOpen] = useState(false);

  const redSegments = useMemo(
    () => trafficSegments.filter((s) => s.level === 'heavy' || s.level === 'standstill'),
    [trafficSegments]
  );

  const isActiveBayHeld = heldBayNumbers.includes(activeBayNumber);
  const lastTrafficAgo = formatLastUpdatedAgo(trafficUpdatedAtMs, currentTimeMs);

  const signboardBySlot: Record<number, string> =
    activeTerminal.terminal_id === 'term-bauan-pob'
      ? {
          1: 'Bauan – Batangas',
          2: 'Lemery – Batangas',
          3: 'Mabini – Batangas',
        }
      : {
          1: 'Batangas – Bauan',
          2: 'Batangas – Lemery',
          3: 'Batangas – Mabini',
        };
  const activeRouteLabel = signboardBySlot[activeBayNumber] || 'Bauan – Batangas';

  return (
    <div className="space-y-5">
      {/* Dispatcher Command Header Bar (Prompt Section 3B) */}
      <div className="bg-cyan-800 text-white p-4 sm:p-5 rounded-3xl shadow-md border border-cyan-700/70">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="px-2.5 py-0.5 rounded-full bg-cyan-50 text-cyan-950 text-[10px] font-extrabold uppercase border border-cyan-200">
                FIELD DISPATCHER CONSOLE
              </span>
              <span className="flex items-center gap-1 text-[11px] text-emerald-300 font-semibold">
                <Radio className="w-3 h-3 animate-pulse" /> Terminal Live
              </span>
            </div>
            <h2 className="text-xl sm:text-2xl lg:text-3xl font-black tracking-tight break-words">
              {activeTerminal.name}
            </h2>
            <p className="text-xs sm:text-sm text-cyan-100">
              Active Jeepney Route Queue Operations &amp; Real-Time Fleet Turnover
            </p>
          </div>

          {/* Quick Emergency Pause & Profile Badge */}
          <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2.5 w-full md:w-auto">
            <button
              type="button"
              onClick={toggleEmergencyPause}
              className={`w-full sm:w-auto px-3.5 py-2 min-h-[44px] rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer shadow-sm ${
                isEmergencyPaused
                  ? 'bg-red-500 hover:bg-red-600 text-white animate-pulse'
                  : 'bg-cyan-900/90 hover:bg-cyan-950 text-white border border-cyan-700'
              }`}
            >
              <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
              <span>{isEmergencyPaused ? 'EMERGENCY PAUSE ACTIVE' : 'Emergency Pause'}</span>
            </button>

            <div className="flex items-center gap-2 px-3 py-2 min-h-[44px] rounded-xl bg-cyan-900/90 border border-cyan-700 text-xs text-cyan-50">
              <UserCheck className="w-4 h-4 text-cyan-300 shrink-0" />
              <div className="min-w-0">
                <p className="font-bold text-white text-[11px] leading-none truncate">
                  {currentUser.full_name}
                </p>
                <p className="text-[10px] text-cyan-200 mt-0.5">Station Dispatcher #04</p>
              </div>
            </div>
          </div>
        </div>

        {/* Active Route Signboard Selector Pills */}
        <div className="mt-4 pt-3 border-t border-cyan-700/80 flex items-center gap-2 overflow-x-auto no-scrollbar">
          <span className="text-xs font-bold text-cyan-200 whitespace-nowrap mr-1">
            Active Route:
          </span>
          {Array.from({ length: activeTerminal.total_loading_bays }, (_, i) => i + 1).map((bay) => {
            const isSelected = activeBayNumber === bay;
            const isHeld = heldBayNumbers.includes(bay);
            return (
              <button
                key={bay}
                onClick={() => {
                  setActiveBayNumber(bay);
                  playChime('click');
                }}
                className={`px-4 py-2 rounded-xl text-xs font-black transition cursor-pointer min-h-[40px] whitespace-nowrap flex items-center gap-1.5 ${
                  isSelected
                    ? 'bg-cyan-600 text-white shadow-md shadow-cyan-950/30 border border-cyan-400/50'
                    : 'bg-cyan-900/70 text-cyan-100 hover:bg-cyan-700 hover:text-white border border-cyan-700'
                }`}
              >
                <span>{signboardBySlot[bay] || `Route ${bay}`}</span>
                {isHeld && (
                  <span className="px-1.5 py-0.5 rounded bg-red-500 text-white text-[9px] font-black">
                    HELD
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Corridor Red-Segment Congestion Alert + Hold / Release Dispatch Control */}
      {redSegments.length > 0 ? (
        <div
          role="alert"
          className="rounded-2xl bg-red-50 border-2 border-red-400 p-4 shadow-sm space-y-3"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-red-600 text-white flex items-center justify-center shrink-0">
                <OctagonAlert className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-2 py-0.5 rounded bg-red-600 text-white text-[10px] font-black uppercase">
                    RED SEGMENT ALERT ({redSegments.length})
                  </span>
                  <span className="text-[11px] font-bold text-red-900">
                    Updated {lastTrafficAgo}
                  </span>
                </div>
                <h3 className="text-sm font-black text-red-950 mt-1">
                  Heavy Corridor Congestion Detected — Hold or Stagger {activeRouteLabel} Dispatches
                </h3>
                <p className="text-xs text-red-900 mt-0.5">
                  Bottleneck: <strong>{redSegments[0].label}</strong> ({redSegments[0].speedKph} km/h · +
                  {redSegments[0].delayMinsPerKm.toFixed(1)} min/km delay)
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0 w-full sm:w-auto">
              {isActiveBayHeld ? (
                <button
                  type="button"
                  onClick={() => releaseHeldBay(activeBayNumber)}
                  className="w-full sm:w-auto px-4 py-2.5 min-h-[44px] rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer shadow-xs"
                >
                  <PlayCircle className="w-4 h-4 shrink-0" />
                  <span>Release {activeRouteLabel} Units</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => toggleHoldBay(activeBayNumber)}
                  className="w-full sm:w-auto px-4 py-2.5 min-h-[44px] rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer shadow-xs"
                >
                  <PauseCircle className="w-4 h-4 shrink-0" />
                  <span>Hold {activeRouteLabel} Dispatch</span>
                </button>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-red-200 text-[11px]">
            {redSegments.slice(0, 4).map((seg) => (
              <span
                key={seg.id}
                className="px-2.5 py-1 rounded-lg bg-white border border-red-200 text-red-950 font-bold font-mono tabular-nums"
              >
                {seg.label} · {seg.congestionScore}/100 ({TRAFFIC_LEVEL_META[seg.level].label})
              </span>
            ))}
          </div>
        </div>
      ) : (
        <div className="rounded-2xl bg-emerald-50 border border-emerald-200 px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 text-emerald-900 font-bold">
            <Activity className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>
              All Bauan – Batangas corridor segments flowing normal/moderate · Traffic updated {lastTrafficAgo}
            </span>
          </div>
          {isActiveBayHeld && (
            <button
              type="button"
              onClick={() => releaseHeldBay(activeBayNumber)}
              className="px-3 py-1.5 min-h-[38px] rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black flex items-center gap-1.5 cursor-pointer"
            >
              <PlayCircle className="w-4 h-4 shrink-0" />
              <span>Release Held {activeRouteLabel}</span>
            </button>
          )}
        </div>
      )}

      {/* Kanban Queue Management Board */}
      <QueueKanban onOpenArrivalModal={() => setIsArrivalModalOpen(true)} />

      {/* SMS Shortcode Telemetry Feed Widget (Prompt Section 3B & 6) */}
      <SmsTelemetryWidget />

      {/* Modal for logging manual vehicle arrival */}
      {isArrivalModalOpen && (
        <ManualVehicleArrivalModal onClose={() => setIsArrivalModalOpen(false)} />
      )}
    </div>
  );
};

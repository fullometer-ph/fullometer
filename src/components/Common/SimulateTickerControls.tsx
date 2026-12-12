import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { SimulationPreset, TrafficSimulationMode } from '../../types';
import {
  Navigation,
  Play,
  Pause,
  ShieldCheck,
  ChevronDown,
  ChevronUp,
  Gauge,
  Flame,
  ArrowLeftRight,
  RotateCcw,
  AlertTriangle,
  Flag,
  Activity,
  RefreshCw,
} from 'lucide-react';

const PRESET_OPTIONS: Array<{
  id: SimulationPreset;
  label: string;
  desc: string;
  icon: React.ReactNode;
}> = [
  {
    id: 'steady',
    label: 'Steady Flow',
    desc: 'Balanced 30–55% seats',
    icon: <Gauge className="w-3.5 h-3.5 shrink-0" />,
  },
  {
    id: 'rush_hour',
    label: 'Rush Hour Queue',
    desc: 'Fast boarding & dispatch',
    icon: <Flame className="w-3.5 h-3.5 shrink-0" />,
  },
  {
    id: 'transfer_peak',
    label: 'Bolbok & BPI Bauan Peak',
    desc: 'Bolbok & San Pascual surge',
    icon: <ArrowLeftRight className="w-3.5 h-3.5 shrink-0" />,
  },
];

export const SimulateTickerControls: React.FC = () => {
  const {
    isSimulatedInTerminal,
    setIsSimulatedInTerminal,
    distanceToTerminalMeters,
    isInsideTerminalGeofence,
    isAutoSimulationActive,
    toggleAutoSimulation,
    simulationPreset,
    applySimulationPreset,
    resetDemoData,
    currentUser,
    activeTerminal,
    dailyPointsEarned,
    dailyPointsCap,
    setSimulatedTrustScore,
    flagInaccurateReport,
    simulateTripperReport,
    trafficSimMode,
    setTrafficSimMode,
    forceRefreshTraffic,
  } = useApp();

  const [isExpanded, setIsExpanded] = useState(false);
  const [resetFeedback, setResetFeedback] = useState<string | null>(null);
  const [guardrailFeedback, setGuardrailFeedback] = useState<{ text: string; isWarn: boolean } | null>(null);

  const handleSimulateTripper = () => {
    const res = simulateTripperReport();
    setGuardrailFeedback({ text: res.message, isWarn: !res.success });
    setTimeout(() => setGuardrailFeedback(null), 4200);
  };

  const handleFlagInaccurate = () => {
    const res = flagInaccurateReport();
    setGuardrailFeedback({ text: res.message, isWarn: !res.success });
    setTimeout(() => setGuardrailFeedback(null), 4200);
  };

  const handleResetDemo = () => {
    resetDemoData();
    setResetFeedback('Demo queues, cooldowns & reports restored');
    setTimeout(() => {
      setResetFeedback(null);
    }, 2600);
  };

  return (
    <div className="fixed bottom-16 sm:bottom-4 left-3 right-3 sm:left-auto sm:right-4 z-40">
      <div className="bg-cyan-900/95 backdrop-blur-md text-white rounded-2xl shadow-2xl border border-cyan-700/80 overflow-hidden text-xs transition-all max-w-md ml-auto">
        {/* Toggle header bar (44px+ touch target) */}
        <button
          type="button"
          onClick={() => setIsExpanded(!isExpanded)}
          aria-expanded={isExpanded}
          className="w-full px-3.5 py-2.5 min-h-[44px] flex items-center justify-between gap-2 cursor-pointer hover:bg-cyan-800/70 transition-colors select-none text-left"
        >
          <div className="flex items-center gap-2 min-w-0">
            <span className="flex h-2 w-2 relative shrink-0">
              <span
                className={`h-full w-full rounded-full ${
                  isAutoSimulationActive ? 'bg-emerald-400 animate-ping' : 'bg-cyan-300'
                }`}
              />
            </span>
            <span className="font-bold tracking-wide truncate">Simulation &amp; Testing Suite</span>
            <span
              className={`px-2 py-0.5 rounded-full text-[10px] font-bold whitespace-nowrap shrink-0 ${
                isInsideTerminalGeofence
                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40'
                  : 'bg-amber-500/20 text-amber-300 border border-amber-400/40'
              }`}
            >
              {isInsideTerminalGeofence ? 'GPS: <200m' : 'GPS: Away'}
            </span>
          </div>

          <div className="flex items-center text-cyan-200 shrink-0">
            {isExpanded ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />}
          </div>
        </button>

        {/* Expanded Drawer controls (scroll-contained for 360px mobile viewports) */}
        {isExpanded && (
          <div className="p-3.5 border-t border-cyan-800 bg-cyan-950/90 space-y-3 max-h-[75dvh] overflow-y-auto no-scrollbar overscroll-contain">
            <div className="flex items-center justify-between gap-2 text-cyan-100">
              <span className="flex items-center gap-1.5 min-w-0">
                <Navigation className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                <span className="truncate">Commuter GPS Geofence:</span>
              </span>
              <span className="font-mono text-white font-semibold whitespace-nowrap shrink-0">
                {distanceToTerminalMeters}m ({isInsideTerminalGeofence ? 'Inside' : 'Too Far'})
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setIsSimulatedInTerminal(true)}
                className={`py-2.5 px-3 min-h-[44px] rounded-xl font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                  isSimulatedInTerminal
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'bg-cyan-900/70 text-cyan-100 hover:bg-cyan-800'
                }`}
              >
                <span>At Terminal (45m)</span>
              </button>
              <button
                type="button"
                onClick={() => setIsSimulatedInTerminal(false)}
                className={`py-2.5 px-3 min-h-[44px] rounded-xl font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                  !isSimulatedInTerminal
                    ? 'bg-amber-600 text-white shadow-xs'
                    : 'bg-cyan-900/70 text-cyan-100 hover:bg-cyan-800'
                }`}
              >
                <span>Away (450m)</span>
              </button>
            </div>

            {/* Quick Corridor Simulation Presets */}
            <div className="pt-2 border-t border-cyan-800/80 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <p className="font-semibold text-white">Bauan – Batangas Corridor Presets</p>
                <span className="text-[10px] font-bold text-cyan-300 uppercase">
                  {PRESET_OPTIONS.find((p) => p.id === simulationPreset)?.label}
                </span>
              </div>
              <div className="grid grid-cols-1 gap-2">
                {PRESET_OPTIONS.map((preset) => {
                  const isActive = simulationPreset === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => applySimulationPreset(preset.id)}
                      className={`w-full px-3 py-2 min-h-[44px] rounded-xl flex items-center justify-between gap-2 text-left transition-colors cursor-pointer border ${
                        isActive
                          ? 'bg-cyan-600 text-white border-cyan-400 shadow-xs'
                          : 'bg-cyan-900/60 hover:bg-cyan-800/80 text-cyan-100 border-cyan-800'
                      }`}
                    >
                      <span className="flex items-center gap-2 font-bold min-w-0">
                        {preset.icon}
                        <span className="truncate">{preset.label}</span>
                      </span>
                      <span
                        className={`text-[10px] font-medium whitespace-nowrap shrink-0 ${
                          isActive ? 'text-cyan-100' : 'text-cyan-300/80'
                        }`}
                      >
                        {preset.desc}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="pt-2 border-t border-cyan-800/80 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="font-semibold text-white">Live Crowd Simulation</p>
                <p className="text-[10px] text-cyan-200/80 truncate">
                  Cycles boarding, departures &amp; route queue
                </p>
              </div>

              <button
                type="button"
                onClick={toggleAutoSimulation}
                className={`px-3.5 py-2 min-h-[44px] rounded-xl font-bold flex items-center gap-1.5 cursor-pointer shrink-0 ${
                  isAutoSimulationActive
                    ? 'bg-amber-500 hover:bg-amber-600 text-slate-950'
                    : 'bg-cyan-600 hover:bg-cyan-500 text-white'
                }`}
              >
                {isAutoSimulationActive ? (
                  <>
                    <Pause className="w-3.5 h-3.5" />
                    <span>Stop</span>
                  </>
                ) : (
                  <>
                    <Play className="w-3.5 h-3.5" />
                    <span>Auto-Tick</span>
                  </>
                )}
              </button>
            </div>

            {/* Traffic Simulation Mode (Works offline / without API key; updates map, ETAs & dispatcher alerts) */}
            <div className="pt-2 border-t border-cyan-800/80 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-white flex items-center gap-1.5">
                  <Activity className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
                  <span>Corridor Traffic Simulation</span>
                </span>
                <button
                  type="button"
                  onClick={forceRefreshTraffic}
                  className="text-[10px] font-bold text-cyan-200 hover:text-white inline-flex items-center gap-1 cursor-pointer"
                >
                  <RefreshCw className="w-3 h-3" />
                  <span>Refresh</span>
                </button>
              </div>
              <div className="grid grid-cols-5 gap-1">
                {(
                  [
                    { id: 'auto', label: 'Auto' },
                    { id: 'smooth', label: 'Smooth' },
                    { id: 'slow', label: 'Slow' },
                    { id: 'heavy', label: 'Heavy' },
                    { id: 'standstill', label: 'Grid' },
                  ] as Array<{ id: TrafficSimulationMode; label: string }>
                ).map((opt) => {
                  const isActive = trafficSimMode === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setTrafficSimMode(opt.id)}
                      className={`py-2 px-1 min-h-[38px] rounded-xl font-bold text-[10px] transition-colors cursor-pointer border ${
                        isActive
                          ? opt.id === 'heavy' || opt.id === 'standstill'
                            ? 'bg-red-600 text-white border-red-400'
                            : opt.id === 'slow'
                            ? 'bg-amber-500 text-slate-950 border-amber-300'
                            : 'bg-emerald-600 text-white border-emerald-400'
                          : 'bg-cyan-900/60 hover:bg-cyan-800 text-cyan-100 border-cyan-800'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Trust & Anti-Spam Guardrails Testing Controls */}
            <div className="pt-2 border-t border-cyan-800/80 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <p className="font-semibold text-white">Trust &amp; Anti-Spam Guardrails</p>
                <span className="text-[10px] font-mono text-cyan-200">
                  {dailyPointsEarned}/{dailyPointsCap} pts today
                </span>
              </div>

              <div className="grid grid-cols-3 gap-1.5">
                {[
                  { label: 'Low (1.2)', score: 1.2 },
                  { label: 'New (2.5)', score: 2.5 },
                  { label: 'High (4.9)', score: 4.9 },
                ].map((tier) => {
                  const isActive = Math.abs(currentUser.trust_score - tier.score) < 0.25;
                  return (
                    <button
                      key={tier.label}
                      type="button"
                      onClick={() => setSimulatedTrustScore(tier.score)}
                      className={`py-2 px-2 min-h-[38px] rounded-xl font-bold text-[11px] transition-colors cursor-pointer border ${
                        isActive
                          ? 'bg-cyan-600 text-white border-cyan-400 shadow-xs'
                          : 'bg-cyan-900/60 hover:bg-cyan-800 text-cyan-100 border-cyan-800'
                      }`}
                    >
                      {tier.label}
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={handleSimulateTripper}
                  className="py-2 px-2.5 min-h-[42px] rounded-xl bg-amber-600/90 hover:bg-amber-600 text-white font-bold text-[11px] flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  <span>Test Tripper Flip</span>
                </button>
                <button
                  type="button"
                  onClick={handleFlagInaccurate}
                  className="py-2 px-2.5 min-h-[42px] rounded-xl bg-rose-700/90 hover:bg-rose-600 text-white font-bold text-[11px] flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Flag className="w-3.5 h-3.5 shrink-0" />
                  <span>Flag Inaccurate</span>
                </button>
              </div>

              {guardrailFeedback && (
                <p
                  className={`text-[11px] font-semibold rounded-lg px-2.5 py-1.5 leading-snug border ${
                    guardrailFeedback.isWarn
                      ? 'bg-amber-950/70 border-amber-700/60 text-amber-200'
                      : 'bg-cyan-900/90 border-cyan-600/70 text-cyan-100'
                  }`}
                >
                  {guardrailFeedback.text}
                </p>
              )}
            </div>

            {/* Reset Demo Data for clean live walkthroughs */}
            <div className="pt-2 border-t border-cyan-800/80 space-y-2">
              <button
                type="button"
                onClick={handleResetDemo}
                className="w-full py-2.5 px-3 min-h-[44px] rounded-xl bg-cyan-900/80 hover:bg-cyan-800 text-cyan-100 border border-cyan-700 font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
                <span>Reset Demo Data</span>
              </button>
              {resetFeedback && (
                <p className="text-[11px] font-semibold text-emerald-300 bg-emerald-950/60 border border-emerald-700/60 rounded-lg px-2.5 py-1.5 text-center">
                  {resetFeedback}
                </p>
              )}
            </div>

            <div className="pt-2 border-t border-cyan-800/80 flex items-center justify-between text-cyan-200 text-[11px]">
              <span className="flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-300" />
                Trust Score: <strong className="text-white ml-0.5">{currentUser.trust_score.toFixed(1)}/5.0</strong>
              </span>
              <span className="truncate ml-2">
                Terminal: <strong className="text-white">{activeTerminal.name.split(' ')[0]}</strong>
              </span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

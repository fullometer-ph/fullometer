import React from 'react';
import { useApp } from '../../context/AppContext';
import { Queue_Entry, Vehicle, Route } from '../../types';
import { OccupancyBadge } from '../Common/OccupancyBadge';
import { VisualizerBar } from '../Common/VisualizerBar';
import {
  Send,
  Plus,
  Minus,
  ArrowRight,
  Clock,
  UserCheck,
  AlertOctagon,
  PhoneCall,
  CheckCircle,
  Bus,
} from 'lucide-react';

interface QueueKanbanProps {
  onOpenArrivalModal: () => void;
}

export const QueueKanban: React.FC<QueueKanbanProps> = ({ onOpenArrivalModal }) => {
  const {
    selectedTerminalId,
    activeBayNumber,
    queues,
    vehicles,
    routes,
    adjustPassengerCount,
    setBayOccupancy,
    callVehicleToBay,
    dispatchVehicle,
    isEmergencyPaused,
    heldBayNumbers,
    releaseHeldBay,
  } = useApp();

  const isBayHeld = heldBayNumbers.includes(activeBayNumber);

  // Active vehicle in selected Bay
  const activeQueue = queues.find(
    (q) =>
      q.terminal_id === selectedTerminalId &&
      q.bay_number === activeBayNumber &&
      q.dispatch_status === 'Active_Boarding'
  );
  const activeVehicle = activeQueue
    ? vehicles.find((v) => v.vehicle_id === activeQueue.vehicle_id)
    : undefined;
  const activeRoute = activeQueue
    ? routes.find((r) => r.route_id === activeQueue.route_id)
    : undefined;

  // Next in line for this bay or route
  const nextInLineQueue = queues.find(
    (q) =>
      q.terminal_id === selectedTerminalId &&
      q.bay_number === activeBayNumber &&
      q.dispatch_status === 'Next_In_Line'
  );
  const nextVehicle = nextInLineQueue
    ? vehicles.find((v) => v.vehicle_id === nextInLineQueue.vehicle_id)
    : undefined;
  const nextRoute = nextInLineQueue
    ? routes.find((r) => r.route_id === nextInLineQueue.route_id)
    : undefined;

  // Holding Queue for this bay / terminal
  const holdingQueues = queues.filter(
    (q) =>
      q.terminal_id === selectedTerminalId &&
      (q.bay_number === activeBayNumber || activeBayNumber === 0) &&
      q.dispatch_status === 'Waiting_In_Holding'
  );

  const maxCap = activeVehicle?.max_passenger_capacity || 18;
  const currentCount = activeQueue?.current_passenger_count || 0;
  const currentStatus = activeQueue?.current_occupancy_status || 'Maluwag';
  const signboardLabel =
    activeRoute?.route_code ||
    (selectedTerminalId === 'term-bauan-pob'
      ? activeBayNumber === 1
        ? 'Bauan – Batangas'
        : activeBayNumber === 2
        ? 'Lemery – Batangas'
        : 'Mabini – Batangas'
      : activeBayNumber === 1
      ? 'Batangas – Bauan'
      : activeBayNumber === 2
      ? 'Batangas – Lemery'
      : 'Batangas – Mabini');

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 lg:gap-5">
      {/* COLUMN 1: BOARDING NOW */}
      <div className="bg-white rounded-2xl border-2 border-cyan-500/40 p-4 sm:p-5 shadow-sm space-y-4 flex flex-col justify-between">
        <div>
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <span className="h-3 w-3 rounded-full bg-emerald-500 animate-pulse" />
              <h3 className="font-extrabold text-sm text-cyan-950 uppercase tracking-wider">
                1. Boarding Now ({signboardLabel})
              </h3>
            </div>
            {activeQueue && <OccupancyBadge status={currentStatus} size="sm" />}
          </div>

          {isEmergencyPaused && (
            <div className="my-3 p-3 rounded-xl bg-red-100 border border-red-300 text-red-900 text-xs font-bold flex items-center gap-2">
              <AlertOctagon className="w-4 h-4 text-red-600 shrink-0" />
              <span>EMERGENCY PAUSED: Passenger loading temporarily halted on this route.</span>
            </div>
          )}

          {isBayHeld && (
            <div className="my-3 p-3 rounded-xl bg-amber-100 border border-amber-300 text-amber-950 text-xs font-bold flex items-center justify-between gap-2">
              <span>TRAFFIC HOLD: {signboardLabel} unit held due to red corridor segment.</span>
              <button
                type="button"
                onClick={() => releaseHeldBay(activeBayNumber)}
                className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-black cursor-pointer shrink-0"
              >
                Release
              </button>
            </div>
          )}

          {activeQueue && activeVehicle && activeRoute ? (
            <div className="space-y-4 pt-2">
              <div>
                <p className="text-xs font-semibold text-slate-500">Route Assigned</p>
                <h4 className="text-base font-extrabold text-cyan-950 leading-snug">
                  {activeRoute.route_name}
                </h4>
              </div>

              {/* Vehicle Badge & Driver */}
              <div className="p-3 rounded-xl bg-cyan-50/70 border border-cyan-200 flex items-center justify-between">
                <div>
                  <p className="font-mono font-bold text-sm text-cyan-950">
                    {activeVehicle.body_number} • {activeVehicle.plate_number}
                  </p>
                  <p className="text-xs text-slate-600">
                    Driver: {activeVehicle.driver_name}
                  </p>
                </div>
                <div className="text-right">
                  <span className="text-[10px] uppercase font-bold text-slate-500 block">Capacity</span>
                  <span className="font-mono font-bold text-sm text-cyan-700">{maxCap} Pax</span>
                </div>
              </div>

              {/* Dynamic Capacity Visualizer */}
              <VisualizerBar
                currentCount={currentCount}
                maxCapacity={maxCap}
                status={currentStatus}
                showSeatGrid={true}
              />

              {/* Large Touch Controls: Set Maluwag / Kalahati / Puno (Single Tap Action) */}
              <div className="space-y-1.5 pt-1">
                <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Dispatcher Override Controls:
                </label>
                <div className="grid grid-cols-3 gap-1.5 sm:gap-2">
                  <button
                    type="button"
                    onClick={() => setBayOccupancy(activeQueue.queue_id, 'Maluwag')}
                    className={`py-2.5 px-1.5 sm:px-2 rounded-xl font-extrabold text-[11px] sm:text-xs border transition cursor-pointer min-h-[48px] leading-tight ${
                      currentStatus === 'Maluwag'
                        ? 'bg-[#10B981] text-white border-[#10B981] shadow-md shadow-emerald-500/20'
                        : 'bg-emerald-50 text-[#065F46] border-emerald-200 hover:bg-emerald-100'
                    }`}
                  >
                    Set Maluwag
                  </button>

                  <button
                    type="button"
                    onClick={() => setBayOccupancy(activeQueue.queue_id, 'Kalahati')}
                    className={`py-2.5 px-1.5 sm:px-2 rounded-xl font-extrabold text-[11px] sm:text-xs border transition cursor-pointer min-h-[48px] leading-tight ${
                      currentStatus === 'Kalahati'
                        ? 'bg-[#F59E0B] text-white border-[#F59E0B] shadow-md shadow-amber-500/20'
                        : 'bg-amber-50 text-[#92400E] border-amber-200 hover:bg-amber-100'
                    }`}
                  >
                    Set Kalahati
                  </button>

                  <button
                    type="button"
                    onClick={() => setBayOccupancy(activeQueue.queue_id, 'Puno')}
                    className={`py-2.5 px-1.5 sm:px-2 rounded-xl font-extrabold text-[11px] sm:text-xs border transition cursor-pointer min-h-[48px] leading-tight ${
                      currentStatus === 'Puno'
                        ? 'bg-[#EF4444] text-white border-[#EF4444] shadow-md shadow-red-500/20'
                        : 'bg-red-50 text-[#991B1B] border-red-200 hover:bg-red-100'
                    }`}
                  >
                    Set Puno
                  </button>
                </div>
              </div>

              {/* Incremental Passenger Counter (+1 / -1) */}
              <div className="flex items-center justify-between p-2.5 rounded-xl bg-slate-100 border border-slate-200">
                <span className="text-xs font-bold text-slate-700">Passenger Headcount:</span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => adjustPassengerCount(activeQueue.queue_id, -1)}
                    disabled={currentCount <= 0}
                    className="w-10 h-10 rounded-xl bg-white border border-slate-300 font-black text-base flex items-center justify-center hover:bg-slate-200 disabled:opacity-40 cursor-pointer min-h-[44px]"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <span className="w-10 text-center font-mono font-black text-lg text-cyan-950">
                    {currentCount}
                  </span>
                  <button
                    type="button"
                    onClick={() => adjustPassengerCount(activeQueue.queue_id, 1)}
                    disabled={currentCount >= maxCap}
                    className="w-10 h-10 rounded-xl bg-white border border-slate-300 font-black text-base flex items-center justify-center hover:bg-slate-200 disabled:opacity-40 cursor-pointer min-h-[44px]"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="py-12 text-center text-slate-400 space-y-2">
              <Bus className="w-10 h-10 mx-auto text-slate-300" />
              <p className="font-bold text-sm">No vehicle currently boarding on {signboardLabel}</p>
              <p className="text-xs">Call a vehicle from "Next in Line" or "Holding Queue".</p>
            </div>
          )}
        </div>

        {/* Primary CTA: DISPATCH VEHICLE (DEPARTED) */}
        {activeQueue && (
          <button
            type="button"
            onClick={() => dispatchVehicle(activeQueue.queue_id)}
            className="w-full py-4 px-4 rounded-2xl bg-gradient-to-r from-cyan-600 to-cyan-700 hover:from-cyan-700 hover:to-cyan-800 text-white font-black text-sm uppercase tracking-wider shadow-lg shadow-cyan-600/30 flex items-center justify-center gap-2 transition cursor-pointer min-h-[52px]"
          >
            <Send className="w-4 h-4" />
            <span>DISPATCH VEHICLE (DEPARTED)</span>
          </button>
        )}
      </div>

      {/* COLUMN 2: NEXT IN LINE */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-xs space-y-4 flex flex-col justify-between">
        <div>
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <h3 className="font-extrabold text-sm text-cyan-950 uppercase tracking-wider flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full bg-amber-500" />
              <span>2. Next in Line</span>
            </h3>
            <span className="text-xs text-slate-400">Position 2</span>
          </div>

          {nextInLineQueue && nextVehicle ? (
            <div className="space-y-4 pt-3">
              <div className="p-4 rounded-xl bg-amber-50/60 border border-amber-200 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-mono font-black text-base text-amber-950">
                    {nextVehicle.body_number}
                  </span>
                  <span className="text-xs font-mono font-bold text-slate-600">
                    {nextVehicle.plate_number}
                  </span>
                </div>

                <p className="text-xs text-slate-700">
                  Driver: <strong className="text-slate-900">{nextVehicle.driver_name}</strong>
                </p>

                <p className="text-xs text-slate-600">
                  Route: {nextRoute?.route_name || 'Standard Corridor Route'}
                </p>

                <div className="pt-2 flex items-center justify-between text-xs text-amber-800 font-semibold border-t border-amber-200/80">
                  <span className="flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5" /> Est. Departure In: 2 mins
                  </span>
                  <span>Max Cap: {nextVehicle.max_passenger_capacity}</span>
                </div>
              </div>

              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600 space-y-1">
                <p className="font-semibold text-slate-700">Queue Automation Note:</p>
                <p className="text-[11px] text-slate-500">
                  When current active vehicle departs, this unit automatically shifts to "Active Boarding". You can also manually call it forward now.
                </p>
              </div>
            </div>
          ) : (
            <div className="py-12 text-center text-slate-400 space-y-1">
              <Clock className="w-8 h-8 mx-auto text-slate-300" />
              <p className="font-bold text-sm">No staging vehicle waiting</p>
              <p className="text-xs">Vehicles from holding will stage here.</p>
            </div>
          )}
        </div>

        {nextInLineQueue && (
          <button
            type="button"
            onClick={() => callVehicleToBay(nextInLineQueue.queue_id)}
            className="w-full py-3 px-4 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition cursor-pointer min-h-[46px]"
          >
            <PhoneCall className="w-3.5 h-3.5" />
            <span>Call to Loading Area Immediately</span>
          </button>
        )}
      </div>

      {/* COLUMN 3: HOLDING QUEUE */}
      <div className="md:col-span-2 lg:col-span-1 bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-xs space-y-4 flex flex-col justify-between">
        <div>
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <h3 className="font-extrabold text-sm text-cyan-950 uppercase tracking-wider flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full bg-slate-400" />
              <span>3. Holding Queue</span>
            </h3>
            <span className="text-xs font-bold text-cyan-700">
              {holdingQueues.length} Arrived
            </span>
          </div>

          <div className="space-y-2.5 pt-3 max-h-80 overflow-y-auto no-scrollbar pr-1">
            {holdingQueues.length === 0 ? (
              <div className="py-10 text-center text-slate-400 space-y-1">
                <p className="font-bold text-sm">Holding line empty</p>
                <p className="text-xs">Tap "Log Arrival" below to stage a PUV.</p>
              </div>
            ) : (
              holdingQueues.map((hq, idx) => {
                const veh = vehicles.find((v) => v.vehicle_id === hq.vehicle_id);
                const rt = routes.find((r) => r.route_id === hq.route_id);
                return (
                  <div
                    key={hq.queue_id}
                    className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs flex flex-col min-[380px]:flex-row min-[380px]:items-center justify-between gap-2.5"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono font-bold text-slate-800">
                          #{idx + 1} {veh?.body_number || 'PUV'}
                        </span>
                        <span className="text-[10px] bg-slate-200 text-slate-700 px-1.5 py-0.5 rounded-sm">
                          {rt?.route_code || signboardLabel}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 truncate">{veh?.plate_number} • {veh?.driver_name}</p>
                    </div>

                    <button
                      type="button"
                      onClick={() => callVehicleToBay(hq.queue_id)}
                      className="min-h-[40px] px-3 py-1.5 rounded-lg bg-cyan-50 hover:bg-cyan-600 hover:text-white text-cyan-950 border border-cyan-200 text-[11px] font-bold transition cursor-pointer shrink-0"
                    >
                      Call Forward
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={onOpenArrivalModal}
          className="w-full py-3 px-4 rounded-xl border-2 border-dashed border-cyan-300 hover:border-cyan-600 hover:bg-cyan-50 text-cyan-700 font-bold text-xs flex items-center justify-center gap-2 transition cursor-pointer min-h-[46px]"
        >
          <Plus className="w-4 h-4" />
          <span>Log New Vehicle Arrival</span>
        </button>
      </div>
    </div>
  );
};

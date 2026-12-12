import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { X, Plus, Bus, Car } from 'lucide-react';

interface ManualVehicleArrivalModalProps {
  onClose: () => void;
}

export const ManualVehicleArrivalModal: React.FC<ManualVehicleArrivalModalProps> = ({ onClose }) => {
  const { routes, vehicles, selectedTerminalId, activeTerminal, activeBayNumber, addNewVehicleToQueue } = useApp();

  const terminalRoutes = routes.filter((r) => r.terminal_id === selectedTerminalId);
  const [selectedRouteId, setSelectedRouteId] = useState<string>(terminalRoutes[0]?.route_id || '');
  const [selectedVehicleId, setSelectedVehicleId] = useState<string>(vehicles[0]?.vehicle_id || '');
  const [bayNum, setBayNum] = useState<number>(activeBayNumber);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRouteId || !selectedVehicleId) return;

    addNewVehicleToQueue(selectedRouteId, selectedVehicleId, bayNum);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 p-0 sm:p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Log Vehicle Arrival"
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-md max-h-[90dvh] overflow-y-auto no-scrollbar overscroll-contain rounded-t-2xl sm:rounded-2xl bg-white p-5 sm:p-6 shadow-2xl text-slate-800"
      >
        <div className="sm:hidden pb-3 flex justify-center">
          <div className="w-10 h-1.5 rounded-full bg-slate-300" />
        </div>
        <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100">
          <div className="min-w-0">
            <h3 className="font-extrabold text-base text-cyan-950">Log Vehicle Arrival</h3>
            <p className="text-xs text-slate-500">Add arriving PUV to terminal holding queue</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close arrival form"
            className="min-h-[44px] min-w-[44px] rounded-full text-slate-400 hover:text-slate-600 hover:bg-slate-100 flex items-center justify-center shrink-0 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div>
            <label className="block text-xs font-bold uppercase text-slate-600 mb-1">
              Select Route
            </label>
            <select
              value={selectedRouteId}
              onChange={(e) => setSelectedRouteId(e.target.value)}
              className="w-full p-2.5 rounded-xl border border-slate-300 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-cyan-600"
            >
              {terminalRoutes.map((r) => (
                <option key={r.route_id} value={r.route_id}>
                  {r.route_name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase text-slate-600 mb-1">
              Select Vehicle
            </label>
            <select
              value={selectedVehicleId}
              onChange={(e) => setSelectedVehicleId(e.target.value)}
              className="w-full p-2.5 rounded-xl border border-slate-300 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-cyan-600"
            >
              {vehicles.map((v) => (
                <option key={v.vehicle_id} value={v.vehicle_id}>
                  {v.body_number} — {v.plate_number} ({v.driver_name})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase text-slate-600 mb-1">
              Target Jeepney Route
            </label>
            <div className="grid grid-cols-1 min-[360px]:grid-cols-3 gap-1.5">
              {Array.from({ length: activeTerminal.total_loading_bays }, (_, i) => i + 1).map((b) => {
                const routeLabel =
                  selectedTerminalId === 'term-bauan-pob'
                    ? b === 1
                      ? 'Bauan – Batangas'
                      : b === 2
                      ? 'Lemery – Batangas'
                      : 'Mabini – Batangas'
                    : b === 1
                    ? 'Batangas – Bauan'
                    : b === 2
                    ? 'Batangas – Lemery'
                    : 'Batangas – Mabini';
                return (
                  <button
                    type="button"
                    key={b}
                    onClick={() => setBayNum(b)}
                    className={`py-2 px-2 rounded-xl text-xs font-bold border transition cursor-pointer min-h-[44px] ${
                      bayNum === b
                        ? 'bg-cyan-600 text-white border-cyan-600 shadow-xs'
                        : 'bg-slate-100 text-slate-700 border-slate-200 hover:bg-cyan-50'
                    }`}
                  >
                    {routeLabel}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="pt-3 flex flex-col-reverse sm:flex-row gap-2">
            <button
              type="button"
              onClick={onClose}
              className="w-full sm:w-1/3 py-2.5 rounded-xl border border-slate-300 text-slate-600 font-bold text-xs hover:bg-slate-50 cursor-pointer min-h-[44px]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="w-full sm:w-2/3 py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-700 text-white font-bold text-xs shadow-md shadow-cyan-600/20 cursor-pointer min-h-[44px]"
            >
              Register to Holding
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

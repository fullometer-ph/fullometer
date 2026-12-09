import React, { useState, useMemo } from 'react';
import { useApp } from '../../context/AppContext';
import { SaaSSubscriptionModal } from './SaaSSubscriptionModal';
import {
  TRAFFIC_LEVEL_META,
  buildCoopRouteDelayReport,
  formatLastUpdatedAgo,
} from '../../utils/trafficEngine';
import {
  TrendingUp,
  Clock,
  Users,
  ShieldCheck,
  Download,
  FileText,
  Bus,
  CheckCircle2,
  CreditCard,
  Search,
  Activity,
} from 'lucide-react';

export const CoopDashboard: React.FC = () => {
  const { coops, vehicles, queues, routes, trafficSegments, trafficUpdatedAtMs, currentTimeMs, playChime } = useApp();
  const currentCoop = coops[0];

  const [activeTab, setActiveTab] = useState<
    'Overview' | 'Vehicles' | 'Logs' | 'Compliance'
  >('Overview');
  const [showBillingModal, setShowBillingModal] = useState(false);
  const [vehicleSearch, setVehicleSearch] = useState('');
  const [selectedTelemetryBody, setSelectedTelemetryBody] = useState<string | null>(null);

  const routeDelayReport = useMemo(
    () => buildCoopRouteDelayReport(routes, trafficSegments),
    [routes, trafficSegments]
  );

  // Executive Metric Calculations
  const activeFleetCount = vehicles.length;
  const avgTurnoverMins = 11.4;
  const targetTurnoverMins = 12.0;
  const dailyThroughput = 1842;
  const fleetEfficiencyScore = 92.4;

  // Demand vs Supply per hour data (6 AM to 9 PM)
  const hourlyData = [
    { hour: '6 AM', demand: 120, supply: 90 },
    { hour: '7 AM', demand: 280, supply: 240 },
    { hour: '8 AM', demand: 320, supply: 300 },
    { hour: '9 AM', demand: 210, supply: 220 },
    { hour: '10 AM', demand: 140, supply: 160 },
    { hour: '11 AM', demand: 160, supply: 170 },
    { hour: '12 PM', demand: 220, supply: 210 },
    { hour: '1 PM', demand: 170, supply: 180 },
    { hour: '2 PM', demand: 150, supply: 160 },
    { hour: '3 PM', demand: 190, supply: 200 },
    { hour: '4 PM', demand: 260, supply: 250 },
    { hour: '5 PM', demand: 340, supply: 310 },
    { hour: '6 PM', demand: 380, supply: 350 },
    { hour: '7 PM', demand: 310, supply: 290 },
    { hour: '8 PM', demand: 220, supply: 210 },
    { hour: '9 PM', demand: 130, supply: 140 },
  ];

  // Bay average wait times (Bauan Plaza Terminal -> Batangas City West BW Line)
  const bayWaitTimes = [
    { bay: 'Bay 1 (BW-02 Grand Terminal)', wait: 7.2, color: '#10B981' },
    { bay: 'Bay 2 (BW-02 Bayan / Rizal Ave)', wait: 8.8, color: '#10B981' },
    { bay: 'Bay 3 (BW-05/04 Mabini–Lemery Passing)', wait: 10.4, color: '#F59E0B' },
    { bay: 'Bay 4 (BW-04 Lemery Passing Bus)', wait: 6.1, color: '#10B981' },
  ];

  // Export CSV Handler
  const handleExportCSV = () => {
    playChime('click');
    const headers = 'Plate Number,Body Number,Driver Name,Vehicle Type,Max Capacity,Status,Compliance\n';
    const rows = vehicles
      .map(
        (v) =>
          `"${v.plate_number}","${v.body_number}","${v.driver_name}","${v.vehicle_type}",${v.max_passenger_capacity},"Active","Compliant"`
      )
      .join('\n');

    const blob = new Blob([headers + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `FullOMeter_Fleet_Registry_${new Date().toISOString().split('T')[0]}.csv`;
    link.click();
  };

  const handleGenerateReport = () => {
    playChime('bell');
    window.print();
  };

  const filteredVehicles = vehicles.filter(
    (v) =>
      v.body_number.toLowerCase().includes(vehicleSearch.toLowerCase()) ||
      v.plate_number.toLowerCase().includes(vehicleSearch.toLowerCase()) ||
      v.driver_name.toLowerCase().includes(vehicleSearch.toLowerCase())
  );

  return (
    <div className="space-y-6">
      {/* Cooperative Banner */}
      <div className="bg-cyan-800 text-white p-5 sm:p-6 rounded-3xl shadow-md border border-cyan-700/70 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1.5">
            <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-[10px] font-black uppercase border border-emerald-400/40">
              CDA REGISTERED COOPERATIVE
            </span>
            <span className="text-xs text-cyan-100 font-mono">
              Reg #{currentCoop.registration_number}
            </span>
          </div>
          <h2 className="text-xl sm:text-2xl lg:text-3xl font-black break-words">{currentCoop.name}</h2>
          <p className="text-xs sm:text-sm text-cyan-100">
            Contact: {currentCoop.contact_person} • Subscription: {currentCoop.subscription_tier} (Active)
          </p>
        </div>

        <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2.5 w-full md:w-auto">
          <button
            type="button"
            onClick={handleExportCSV}
            className="w-full sm:w-auto px-3.5 py-2 rounded-xl bg-cyan-900/90 hover:bg-cyan-950 text-white text-xs font-bold border border-cyan-700 flex items-center justify-center gap-1.5 cursor-pointer shadow-sm min-h-[44px]"
          >
            <Download className="w-4 h-4 text-cyan-300 shrink-0" />
            <span>Export CSV</span>
          </button>

          <button
            type="button"
            onClick={handleGenerateReport}
            className="w-full sm:w-auto px-3.5 py-2 rounded-xl bg-cyan-900/90 hover:bg-cyan-950 text-white text-xs font-bold border border-cyan-700 flex items-center justify-center gap-1.5 cursor-pointer shadow-sm min-h-[44px]"
          >
            <FileText className="w-4 h-4 text-emerald-300 shrink-0" />
            <span>Print Report</span>
          </button>

          <button
            type="button"
            onClick={() => setShowBillingModal(true)}
            className="w-full sm:w-auto px-4 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer shadow-md shadow-cyan-950/30 border border-cyan-400/40 min-h-[44px]"
          >
            <CreditCard className="w-4 h-4 shrink-0" />
            <span>SaaS Plan: {currentCoop.subscription_tier.replace('_', ' ')}</span>
          </button>
        </div>
      </div>

      {/* Top Executive Metric Cards (Prompt Section 3C) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 lg:gap-5">
        {/* Metric 1 */}
        <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-xs font-bold uppercase tracking-wider">Active Fleet</span>
            <div className="p-2 rounded-xl bg-cyan-50 text-cyan-700 border border-cyan-200">
              <Bus className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl sm:text-3xl font-black text-cyan-950 font-mono">
            {activeFleetCount} <span className="text-xs font-bold text-slate-400">PUVs</span>
          </p>
          <p className="text-[11px] text-emerald-600 font-semibold mt-1 flex items-center gap-1">
            <TrendingUp className="w-3 h-3" /> 100% route allocation
          </p>
        </div>

        {/* Metric 2 */}
        <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-xs font-bold uppercase tracking-wider">Turnover Time</span>
            <div className="p-2 rounded-xl bg-emerald-50 text-emerald-600">
              <Clock className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl sm:text-3xl font-black text-cyan-950 font-mono">
            {avgTurnoverMins}{' '}
            <span className="text-xs font-bold text-slate-400">mins/trip</span>
          </p>
          <p className="text-[11px] text-emerald-600 font-semibold mt-1">
            0.6 mins faster than target ({targetTurnoverMins}m)
          </p>
        </div>

        {/* Metric 3 */}
        <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-xs font-bold uppercase tracking-wider">Daily Throughput</span>
            <div className="p-2 rounded-xl bg-cyan-50 text-cyan-700 border border-cyan-200">
              <Users className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl sm:text-3xl font-black text-cyan-950 font-mono">
            {dailyThroughput.toLocaleString()}{' '}
            <span className="text-xs font-bold text-slate-400">pax</span>
          </p>
          <p className="text-[11px] text-cyan-700 font-semibold mt-1">
            +8.4% vs last week average
          </p>
        </div>

        {/* Metric 4 */}
        <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-xs font-bold uppercase tracking-wider">Efficiency Score</span>
            <div className="p-2 rounded-xl bg-amber-50 text-amber-600">
              <ShieldCheck className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl sm:text-3xl font-black text-cyan-950 font-mono">
            {fleetEfficiencyScore}%
          </p>
          <p className="text-[11px] text-emerald-600 font-semibold mt-1">
            Departures at &gt;80% capacity
          </p>
        </div>
      </div>

      {/* Tabs navigation */}
      <div className="flex items-center gap-2 border-b border-slate-200 pb-2 overflow-x-auto no-scrollbar">
        {(['Overview', 'Vehicles', 'Logs', 'Compliance'] as const).map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer whitespace-nowrap min-h-[40px] ${
              activeTab === tab
                ? 'bg-cyan-600 text-white shadow-xs'
                : 'text-slate-600 hover:bg-cyan-50 hover:text-cyan-950'
            }`}
          >
            {tab === 'Overview' && 'Operational Analytics'}
            {tab === 'Vehicles' && 'Fleet & Driver Registry'}
            {tab === 'Logs' && 'Live Dispatch Logs'}
            {tab === 'Compliance' && 'LTFRB Compliance & Inspection'}
          </button>
        ))}
      </div>

      {/* TAB CONTENT: OVERVIEW (ANALYTICAL CHARTS) */}
      {activeTab === 'Overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Chart 1: Passenger Demand vs Vehicle Supply curves (Section 3C) */}
            <div className="lg:col-span-2 bg-white p-5 sm:p-6 rounded-2xl border border-slate-200 shadow-xs space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h3 className="font-extrabold text-sm sm:text-base text-cyan-950">
                    Hourly Passenger Demand vs Fleet Supply
                  </h3>
                  <p className="text-xs text-slate-500">
                    Calculated rush hour surge curves across terminal loading bays
                  </p>
                </div>

                <div className="flex items-center gap-4 text-xs font-semibold">
                  <span className="flex items-center gap-1.5 text-cyan-700">
                    <span className="h-3 w-3 rounded-full bg-cyan-600" /> Passenger Demand
                  </span>
                  <span className="flex items-center gap-1.5 text-emerald-600">
                    <span className="h-3 w-3 rounded-full bg-[#10B981]" /> Vehicle Supply
                  </span>
                </div>
              </div>

              {/* Responsive SVG Chart */}
              <div className="pt-4">
                <div className="h-56 sm:h-64 w-full flex items-end gap-1 sm:gap-2 border-b border-l border-slate-200 pb-2 pl-2">
                  {hourlyData.map((d, i) => {
                    const maxVal = 400;
                    const demandHeight = (d.demand / maxVal) * 100;
                    const supplyHeight = (d.supply / maxVal) * 100;
                    return (
                      <div
                        key={i}
                        className="flex-1 flex flex-col items-center justify-end h-full group relative"
                      >
                        {/* Tooltip */}
                        <div className="absolute -top-12 bg-cyan-950 text-white text-[10px] font-mono px-2 py-1 rounded-md opacity-0 group-hover:opacity-100 transition pointer-events-none whitespace-nowrap z-20 shadow-md">
                          {d.hour}: {d.demand} pax / {d.supply} seats
                        </div>

                        {/* Bars container */}
                        <div className="w-full flex items-end justify-center gap-0.5 sm:gap-1 h-full">
                          <div
                            className="w-1/2 bg-cyan-600 rounded-t-sm transition-all duration-300 group-hover:brightness-110"
                            style={{ height: `${demandHeight}%` }}
                          />
                          <div
                            className="w-1/2 bg-[#10B981] rounded-t-sm transition-all duration-300 group-hover:brightness-110"
                            style={{ height: `${supplyHeight}%` }}
                          />
                        </div>

                        {/* X-axis label */}
                        <span className="text-[9px] font-mono text-slate-400 mt-1.5 rotate-45 sm:rotate-0 origin-left">
                          {d.hour.replace(' ', '')}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="p-3 rounded-xl bg-cyan-50 border border-cyan-200 text-xs text-cyan-950 flex items-center justify-between">
                <span>
                  💡 <strong>Co-op Recommendation:</strong> Dispatch 2 extra BW-02 Modern Jeepney units to Bay 1 &amp; Bay 2 at 5:00 PM to ease commuter surge between San Pascual Palengke and Bolbok Diversion Road.
                </span>
              </div>
            </div>

            {/* Chart 2: Average wait times per terminal bay */}
            <div className="bg-white p-5 sm:p-6 rounded-2xl border border-slate-200 shadow-xs space-y-4">
              <div>
                <h3 className="font-extrabold text-sm sm:text-base text-cyan-950">
                  Avg Terminal Bay Wait Times
                </h3>
                <p className="text-xs text-slate-500">Target benchmark: under 10 minutes</p>
              </div>

              <div className="space-y-3.5 pt-2">
                {bayWaitTimes.map((item) => (
                  <div key={item.bay} className="space-y-1">
                    <div className="flex items-center justify-between text-xs font-semibold">
                      <span className="text-slate-700">{item.bay}</span>
                      <span className="font-mono font-bold" style={{ color: item.color }}>
                        {item.wait} mins
                      </span>
                    </div>

                    <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-500"
                        style={{
                          width: `${Math.min(100, (item.wait / 16) * 100)}%`,
                          backgroundColor: item.color,
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>

              <div className="pt-2 border-t border-slate-100 text-xs text-slate-500 flex items-center justify-between">
                <span>Fastest: Bay 4 (6.1m)</span>
                <span>Peak delay: Bay 3 (10.4m)</span>
              </div>
            </div>
          </div>

          {/* Route Delay Report (Per Route & Per Day) */}
          <div className="bg-white p-5 sm:p-6 rounded-2xl border border-slate-200 shadow-xs space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-extrabold text-sm sm:text-base text-cyan-950 flex items-center gap-2">
                  <Activity className="w-4 h-4 text-cyan-700 shrink-0" />
                  <span>BW Line Route Delay Report (Per Route &amp; Per Day)</span>
                </h3>
                <p className="text-xs text-slate-500">
                  Live corridor traffic delay &amp; 7-day operational profile · Updated{' '}
                  {formatLastUpdatedAgo(trafficUpdatedAtMs, currentTimeMs)}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {routeDelayReport.map((item) => {
                const meta = TRAFFIC_LEVEL_META[item.level];
                const maxDayDelay = Math.max(8, ...item.dailyDelays.map((d) => d.delayMins));
                return (
                  <div
                    key={item.routeId}
                    className="p-4 rounded-2xl border border-slate-200 bg-slate-50/70 space-y-3"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                      <div className="min-w-0">
                        <span className="text-[10px] font-black uppercase text-cyan-700">
                          {item.routeCode}
                        </span>
                        <h4 className="font-extrabold text-xs sm:text-sm text-cyan-950 break-words">
                          {item.routeName}
                        </h4>
                        <p className="text-[11px] text-slate-500 break-words">
                          Pinch point: {item.bottleneckSegment}
                        </p>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded-md border text-[10px] font-black shrink-0 self-start ${meta.badgeClass}`}
                      >
                        +{item.avgDelayMins}m delay · {item.avgSpeedKph} km/h
                      </span>
                    </div>

                    <div className="overflow-x-auto no-scrollbar">
                      <div className="grid grid-cols-7 gap-1 sm:gap-1.5 pt-1 min-w-[270px]">
                      {item.dailyDelays.map((dd) => (
                        <div
                          key={dd.day}
                          className="bg-white border border-slate-200 rounded-lg p-1.5 text-center space-y-1"
                        >
                          <div className="h-8 flex items-end justify-center">
                            <div
                              className="w-3 rounded-t-xs"
                              style={{
                                height: `${Math.max(18, Math.round((dd.delayMins / maxDayDelay) * 100))}%`,
                                backgroundColor: meta.colorHex,
                              }}
                            />
                          </div>
                          <p className="font-mono text-[10px] font-black text-slate-800">
                            +{dd.delayMins}m
                          </p>
                          <p className="text-[9px] font-bold text-slate-400">{dd.day}</p>
                        </div>
                      ))}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* TAB CONTENT: VEHICLE REGISTRY TABLE (Prompt Section 3C) */}
      {activeTab === 'Vehicles' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="p-4 sm:p-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="font-extrabold text-base text-cyan-950">
                Cooperative Vehicle & Driver Registry
              </h3>
              <p className="text-xs text-slate-500">
                Track assigned vehicles, body numbers, and max capacities
              </p>
            </div>

            <div className="relative w-full sm:w-64">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={vehicleSearch}
                onChange={(e) => setVehicleSearch(e.target.value)}
                placeholder="Search plate, body #, driver..."
                className="w-full pl-9 pr-3 py-1.5 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-1 focus:ring-cyan-600"
              />
            </div>
          </div>

          <div className="overflow-x-auto no-scrollbar">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4">Body #</th>
                  <th className="py-3 px-4">Plate Number</th>
                  <th className="py-3 px-4">Vehicle Type</th>
                  <th className="py-3 px-4">Assigned Driver</th>
                  <th className="py-3 px-4">Max Capacity</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredVehicles.map((v) => (
                  <tr key={v.vehicle_id} className="hover:bg-slate-50/70 transition">
                    <td className="py-3 px-4 font-mono font-bold text-slate-900">{v.body_number}</td>
                    <td className="py-3 px-4 font-mono font-semibold text-cyan-700">{v.plate_number}</td>
                    <td className="py-3 px-4 text-slate-700">{v.vehicle_type.replace('_', ' ')}</td>
                    <td className="py-3 px-4 font-medium text-slate-900">{v.driver_name}</td>
                    <td className="py-3 px-4 font-mono">{v.max_passenger_capacity} seats</td>
                    <td className="py-3 px-4">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">
                        <CheckCircle2 className="w-3 h-3" /> Ready / Active
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <button
                        type="button"
                        onClick={() => {
                          playChime('click');
                          setSelectedTelemetryBody(
                            selectedTelemetryBody === v.body_number ? null : v.body_number
                          );
                        }}
                        className="text-xs text-cyan-700 font-bold hover:underline cursor-pointer"
                      >
                        {selectedTelemetryBody === v.body_number ? 'Hide Log' : 'Telemetry Log'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {selectedTelemetryBody && (
            <div className="px-4 py-3 bg-cyan-50 border-t border-cyan-200 text-xs text-cyan-950 flex flex-wrap items-center justify-between gap-2">
              <span>
                Live GPS &amp; Speed Telemetry active for <strong>{selectedTelemetryBody}</strong> along Palico–Balayan–Batangas Rd.
              </span>
              <button
                type="button"
                onClick={() => setSelectedTelemetryBody(null)}
                className="text-xs font-bold text-cyan-700 hover:underline cursor-pointer"
              >
                Dismiss
              </button>
            </div>
          )}
        </div>
      )}

      {/* TAB CONTENT: LOGS */}
      {activeTab === 'Logs' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-5 space-y-3">
          <h3 className="font-extrabold text-base text-cyan-950">Today's Dispatch Activity Logs</h3>
          <p className="text-xs text-slate-500">Live operational ledger of vehicle departures and turnaround</p>

          <div className="space-y-2 pt-2">
            {queues
              .filter((q) => q.dispatch_status === 'Departed' || q.dispatch_status === 'Active_Boarding')
              .map((q) => {
                const veh = vehicles.find((v) => v.vehicle_id === q.vehicle_id);
                const rt = routes.find((r) => r.route_id === q.route_id);
                return (
                  <div
                    key={q.queue_id}
                    className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono font-bold text-slate-800">
                          {veh?.body_number || 'PUV'} ({veh?.plate_number})
                        </span>
                        <span className="px-2 py-0.5 rounded-md bg-slate-200 text-slate-700 font-semibold text-[10px]">
                          Bay {q.bay_number}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                            q.dispatch_status === 'Departed'
                              ? 'bg-cyan-100 text-cyan-900'
                              : 'bg-emerald-100 text-emerald-800'
                          }`}
                        >
                          {q.dispatch_status === 'Departed' ? 'DEPARTED' : 'BOARDING'}
                        </span>
                      </div>
                      <p className="text-slate-500 mt-0.5 break-words">{rt?.route_name}</p>
                    </div>

                    <div className="text-left sm:text-right shrink-0">
                      <span className="font-mono font-bold text-slate-700 block">
                        {q.current_passenger_count}/{veh?.max_passenger_capacity} Passengers
                      </span>
                      <span className="text-[10px] text-slate-400">
                        {q.departed_at
                          ? `Departed at ${new Date(q.departed_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
                          : 'In Bay'}
                      </span>
                    </div>
                  </div>
                );
              })}
          </div>
        </div>
      )}

      {/* TAB CONTENT: COMPLIANCE */}
      {activeTab === 'Compliance' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-5 sm:p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h3 className="font-extrabold text-base text-cyan-950">LTFRB Regulatory Compliance</h3>
              <p className="text-xs text-slate-500">
                Fleet franchise certificates, emission tests, and speed limiter verifications
              </p>
            </div>
            <span className="px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 font-bold text-xs self-start sm:self-auto shrink-0">
              ✓ 100% Compliant
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
              <p className="text-slate-500">Franchise Validity</p>
              <p className="font-bold text-sm text-slate-800 mt-1">Valid until Oct 2028</p>
              <p className="text-[10px] text-emerald-600 mt-0.5">LTFRB Case #2023-QC-0881</p>
            </div>

            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
              <p className="text-slate-500">Passenger Insurance</p>
              <p className="font-bold text-sm text-slate-800 mt-1">PAMI Verified</p>
              <p className="text-[10px] text-emerald-600 mt-0.5">Comprehensive PUV Coverage</p>
            </div>

            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
              <p className="text-slate-500">Speed Limiter & CCTV</p>
              <p className="font-bold text-sm text-slate-800 mt-1">Active GPS Telemetry</p>
              <p className="text-[10px] text-emerald-600 mt-0.5">Synced to FullOMeter</p>
            </div>
          </div>
        </div>
      )}

      {/* Modal for SaaS Plans */}
      {showBillingModal && (
        <SaaSSubscriptionModal onClose={() => setShowBillingModal(false)} />
      )}
    </div>
  );
};

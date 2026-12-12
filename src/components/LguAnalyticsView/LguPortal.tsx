import React, { useState, useMemo } from 'react';
import { useApp } from '../../context/AppContext';
import {
  TRAFFIC_LEVEL_META,
  buildLguHeatmapMatrix,
  exportWeeklyTrafficCsv,
  formatLastUpdatedAgo,
} from '../../utils/trafficEngine';
import {
  Download,
  Flame,
  CheckCircle,
  FileSpreadsheet,
  Clock,
} from 'lucide-react';

export const LguPortal: React.FC = () => {
  const { hotspotsLive, trafficSnapshots, trafficUpdatedAtMs, currentTimeMs, playChime } = useApp();

  const [exportFormat, setExportFormat] = useState<'CSV' | 'JSON'>('CSV');
  const [isExporting, setIsExporting] = useState(false);

  const heatmapMatrix = useMemo(() => buildLguHeatmapMatrix(hotspotsLive), [hotspotsLive]);
  const lastUpdatedLabel = formatLastUpdatedAgo(trafficUpdatedAtMs, currentTimeMs);

  // Municipal Corridors & Congestion Heatmap Data (Bauan – San Pascual – Batangas City)
  const corridors = [
    {
      id: 'bauan-sanpascual',
      name: 'Bauan – Batangas: In front of BPI Bauan — Petron Bauan — San Pascual Public Market',
      congestionLevel: 'Critical',
      color: '#DC2626',
      accumulatedWaitMins: 16.5,
      hourlyCommuters: 5400,
      terminalsCount: 2,
      bottleneck: 'WalterMart San Pascual & San Pascual Public Market',
    },
    {
      id: 'passing-lemery-mabini',
      name: 'Passing Jeepney Split: Lemery – Batangas & Mabini – Batangas (Via Bauan & San Pascual)',
      congestionLevel: 'High',
      color: '#EF4444',
      accumulatedWaitMins: 12.8,
      hourlyCommuters: 4200,
      terminalsCount: 2,
      bottleneck: 'In front of BPI Bauan & Petron Bauan Roadside Pickup',
    },
    {
      id: 'bolbok-diversion',
      name: 'Across Diversion Road (Bolbok) — Shell Lawas & BatStateU Pablo Borbon Corridor',
      congestionLevel: 'Moderate',
      color: '#F59E0B',
      accumulatedWaitMins: 9.4,
      hourlyCommuters: 4800,
      terminalsCount: 2,
      bottleneck: 'Diversion Road (Bolbok) Transfer Crossing',
    },
    {
      id: 'calicanto-lawas-bayan',
      name: 'Caedo Commercial Center — WalterMart Lawas — Nuciti Central — Baymall / Jollibee',
      congestionLevel: 'Moderate',
      color: '#F59E0B',
      accumulatedWaitMins: 10.2,
      hourlyCommuters: 3600,
      terminalsCount: 1,
      bottleneck: 'WalterMart Lawas / Shell Lawas & Rizal Ave. Unloading',
    },
  ];

  // Origin-Destination flow matrix (Bauan – San Pascual – Batangas City)
  const odMatrix = [
    { origin: 'In front of BPI Bauan / Bauan Plaza (Bauan – Batangas)', dest: 'Baymall / Jollibee (Rizal Avenue, Batangas City)', volume: 8200, share: '41%', peak: '6:30 AM - 8:30 AM' },
    { origin: 'In front of BPI Bauan & San Pascual (Lemery – Batangas)', dest: 'Shell Lawas Terminal (across WalterMart Lawas)', volume: 5600, share: '28%', peak: '7:00 AM - 9:00 AM' },
    { origin: 'Bauan & San Pascual Public Market (Mabini – Batangas)', dest: 'Total Gas Station / Near BatStateU Pablo Borbon', volume: 3900, share: '19%', peak: '7:30 AM - 9:00 AM / 5:00 PM' },
    { origin: 'Rizal Ave., Shell Lawas & BatStateU PB (Return)', dest: 'San Pascual & BPI Bauan / Bauan Plaza', volume: 2400, share: '12%', peak: '5:00 PM - 7:30 PM' },
  ];

  const handleExportData = () => {
    setIsExporting(true);
    playChime('report');

    setTimeout(() => {
      let dataContent = '';
      let filename = '';
      let mimeType = '';

      if (exportFormat === 'CSV') {
        dataContent = 'Corridor_ID,Corridor_Name,Congestion_Level,Avg_Wait_Mins,Hourly_Volume,Primary_Bottleneck\n';
        dataContent += corridors
          .map(
            (c) =>
              `"${c.id}","${c.name}","${c.congestionLevel}",${c.accumulatedWaitMins},${c.hourlyCommuters},"${c.bottleneck}"`
          )
          .join('\n');
        filename = `Batangas_City_Transit_Mobility_Analytics_${Date.now()}.csv`;
        mimeType = 'text/csv;charset=utf-8;';
      } else {
        dataContent = JSON.stringify(
          {
            export_timestamp: new Date().toISOString(),
            agency: 'Batangas City Planning & Development Office (CPDO) / TMO',
            location: 'Batangas City, Province of Batangas',
            corridors,
            origin_destination_matrix: odMatrix,
          },
          null,
          2
        );
        filename = `Batangas_City_Transit_Mobility_Analytics_${Date.now()}.json`;
        mimeType = 'application/json;charset=utf-8;';
      }

      const blob = new Blob([dataContent], { type: mimeType });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      link.click();
      setIsExporting(false);
    }, 700);
  };

  const handleExportWeeklyTrafficCsv = () => {
    playChime('report');
    const csvContent = exportWeeklyTrafficCsv(hotspotsLive, trafficSnapshots);
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Bauan_Batangas_Corridor_Weekly_Congestion_${new Date().toISOString().split('T')[0]}.csv`;
    link.click();
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-cyan-800 text-white p-5 sm:p-6 rounded-3xl shadow-md border border-cyan-700/70 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1.5">
            <span className="px-2.5 py-0.5 rounded-full bg-cyan-50 text-cyan-950 text-[10px] font-black uppercase border border-cyan-200">
              BATANGAS CITY CPDO & TMO MOBILITY INTELLIGENCE
            </span>
            <span className="text-xs text-cyan-100">City Government of Batangas</span>
          </div>
          <h2 className="text-xl sm:text-2xl lg:text-3xl font-black break-words">
            Bauan ⇄ Batangas City Corridor Heatmap
          </h2>
          <p className="text-xs sm:text-sm text-cyan-100">
            Real-time terminal congestion &amp; commuter bottlenecks across Bauan, San Pascual, Calicanto, and Batangas City
          </p>
        </div>

        {/* Data Export Engine Tool (Section 3D) */}
        <div className="flex flex-wrap items-center justify-between sm:justify-end gap-2 bg-cyan-900/90 p-2 rounded-2xl border border-cyan-700 w-full md:w-auto shrink-0">
          <div className="flex items-center gap-1 text-xs">
            <button
              type="button"
              onClick={() => setExportFormat('CSV')}
              className={`px-3 py-2 min-h-[40px] rounded-xl font-bold cursor-pointer transition ${
                exportFormat === 'CSV' ? 'bg-cyan-600 text-white' : 'text-cyan-100 hover:text-white'
              }`}
            >
              CSV
            </button>
            <button
              type="button"
              onClick={() => setExportFormat('JSON')}
              className={`px-3 py-2 min-h-[40px] rounded-xl font-bold cursor-pointer transition ${
                exportFormat === 'JSON' ? 'bg-cyan-600 text-white' : 'text-cyan-100 hover:text-white'
              }`}
            >
              JSON
            </button>
          </div>

          <button
            type="button"
            onClick={handleExportData}
            disabled={isExporting}
            className="flex-1 sm:flex-initial px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer shadow-sm disabled:opacity-50 min-h-[44px]"
          >
            <Download className="w-3.5 h-3.5 shrink-0" />
            <span>{isExporting ? 'Generating...' : 'Export Dataset'}</span>
          </button>
        </div>
      </div>

      {/* Spatial Heatmap Visualizer (Section 3D) */}
      <div className="bg-white rounded-3xl border border-slate-200 p-5 sm:p-6 shadow-xs space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="text-base sm:text-lg font-black text-cyan-950 flex items-center gap-2">
              <Flame className="w-5 h-5 text-red-500" />
              <span>Transit Corridor Congestion Heatmap</span>
            </h3>
            <p className="text-xs text-slate-500">
              Live commuter accumulation & vehicle turnover across major arterial highways
            </p>
          </div>

          {/* Legend */}
          <div className="flex flex-wrap items-center gap-3 text-xs font-semibold">
            <span className="flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" /> Maluwag (&lt;8m)
            </span>
            <span className="flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-full bg-amber-500" /> Moderate (8–12m)
            </span>
            <span className="flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-full bg-red-500" /> Critical (&gt;15m)
            </span>
          </div>
        </div>

        {/* Spatial Corridor Grid Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 lg:gap-6 pt-1">
          {corridors.map((c) => (
            <div
              key={c.id}
              className="p-4 rounded-2xl border border-slate-200 bg-slate-50/70 hover:bg-white hover:shadow-md transition space-y-3"
            >
              <div className="flex items-start justify-between gap-2">
                <h4 className="font-extrabold text-sm text-cyan-950 leading-snug">{c.name}</h4>
                <span
                  className="px-2 py-0.5 rounded-md text-[10px] font-black uppercase text-white shrink-0"
                  style={{ backgroundColor: c.color }}
                >
                  {c.congestionLevel}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="bg-white p-2.5 rounded-xl border border-slate-200/80">
                  <span className="text-[10px] uppercase font-bold text-slate-400 block">Avg Wait</span>
                  <span className="font-mono font-bold text-sm" style={{ color: c.color }}>
                    {c.accumulatedWaitMins} mins
                  </span>
                </div>
                <div className="bg-white p-2.5 rounded-xl border border-slate-200/80">
                  <span className="text-[10px] uppercase font-bold text-slate-400 block">Hourly Volume</span>
                  <span className="font-mono font-bold text-sm text-cyan-950">
                    {c.hourlyCommuters.toLocaleString()} pax
                  </span>
                </div>
              </div>

              <div className="text-[11px] text-slate-600 bg-white p-2.5 rounded-xl border border-slate-200">
                <span className="font-bold text-slate-800">Primary Bottleneck: </span>
                {c.bottleneck}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Time-of-Day Congestion Heatmap Across 8 BW Hotspots + Weekly CSV Export */}
      <div className="bg-white rounded-3xl border border-slate-200 p-5 sm:p-6 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-base sm:text-lg font-black text-cyan-950 flex items-center gap-2">
              <Clock className="w-5 h-5 text-cyan-700 shrink-0" />
              <span>Time-of-Day Bottleneck Heatmap (Corridor Hotspots)</span>
            </h3>
            <p className="text-xs text-slate-500">
              Recurring rush-hour severity matrix (0–100 score) from {trafficSnapshots.length} logged snapshots · Updated {lastUpdatedLabel}
            </p>
          </div>

          <button
            type="button"
            onClick={handleExportWeeklyTrafficCsv}
            className="w-full sm:w-auto px-4 py-2.5 min-h-[44px] rounded-xl bg-cyan-700 hover:bg-cyan-800 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer shadow-xs shrink-0"
          >
            <FileSpreadsheet className="w-4 h-4 shrink-0" />
            <span>Export Weekly Traffic CSV</span>
          </button>
        </div>

        <div className="overflow-x-auto no-scrollbar">
          <table className="w-full text-left text-xs border-collapse min-w-[680px]">
            <thead>
              <tr className="bg-slate-50 text-slate-600 border-b border-slate-200">
                <th className="py-2.5 px-3 font-bold">Hotspot</th>
                <th className="py-2.5 px-2 font-bold text-center">Now</th>
                {heatmapMatrix[0]?.cells.map((c) => (
                  <th key={c.windowLabel} className="py-2.5 px-1.5 font-mono text-[11px] text-center">
                    {c.windowLabel}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {heatmapMatrix.map((row) => (
                <tr key={row.hotspotId} className="hover:bg-slate-50/60">
                  <td className="py-2.5 px-3">
                    <p className="font-extrabold text-cyan-950">{row.hotspotName}</p>
                    <p className="text-[10px] text-slate-500">{row.recurringPeakLabel}</p>
                  </td>
                  <td className="py-2.5 px-2 text-center font-mono font-black text-slate-900">
                    {row.currentScore}
                  </td>
                  {row.cells.map((cell) => {
                    const bg = TRAFFIC_LEVEL_META[cell.level].colorHex;
                    return (
                      <td key={cell.windowLabel} className="py-1.5 px-1 text-center">
                        <div
                          className="rounded-lg py-1.5 px-1 font-mono text-[11px] font-black text-white shadow-2xs"
                          style={{ backgroundColor: bg }}
                          title={`${row.shortName} (${cell.windowLabel}): ${cell.score}/100`}
                        >
                          {cell.score}
                        </div>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Origin-Destination (OD) Flow Matrix (Prompt Section 3D) */}
      <div className="bg-white rounded-3xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="p-5 sm:p-6 border-b border-slate-100">
          <h3 className="font-black text-base text-cyan-950">
            Origin-Destination (OD) Passenger Flow Matrix
          </h3>
          <p className="text-xs text-slate-500">
            Municipal public transport route volume share & peak congestion periods
          </p>
        </div>

        <div className="overflow-x-auto no-scrollbar">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200">
              <tr>
                <th className="py-3 px-5">Origin Hub</th>
                <th className="py-3 px-5">Destination Corridor</th>
                <th className="py-3 px-5">Daily Commuter Volume</th>
                <th className="py-3 px-5">Network Share</th>
                <th className="py-3 px-5">Peak Rush Hour</th>
                <th className="py-3 px-5">LGU Action Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {odMatrix.map((item, idx) => (
                <tr key={idx} className="hover:bg-slate-50/70 transition">
                  <td className="py-3.5 px-5 font-bold text-slate-900">{item.origin}</td>
                  <td className="py-3.5 px-5 text-slate-700">{item.dest}</td>
                  <td className="py-3.5 px-5 font-mono font-bold text-cyan-700">
                    {item.volume.toLocaleString()} pax/day
                  </td>
                  <td className="py-3.5 px-5 font-mono font-semibold">{item.share}</td>
                  <td className="py-3.5 px-5 text-amber-700 font-medium">{item.peak}</td>
                  <td className="py-3.5 px-5">
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200">
                      <CheckCircle className="w-3 h-3 text-emerald-600" /> Optimized via FullOMeter
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

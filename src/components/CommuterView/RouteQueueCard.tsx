import React, { useState } from 'react';
import { RouteQueueComposite, VehicleType, OccupancyStatus } from '../../types';
import { useApp } from '../../context/AppContext';
import { calculateStopEta } from '../../utils/etaCalculator';
import { OccupancyBadge } from '../Common/OccupancyBadge';
import { VisualizerBar } from '../Common/VisualizerBar';
import { LiveDispatchIndicator } from '../Common/LiveDispatchIndicator';
import {
  Users,
  ArrowRight,
  ShieldCheck,
  Bus,
  Car,
  Sparkles,
  Tag,
  GitBranch,
  Clock,
  ArrowLeftRight,
  Star,
} from 'lucide-react';

interface RouteQueueCardProps {
  composite: RouteQueueComposite;
  onOpenReportModal: (routeId: string) => void;
  onOpenDetailsModal: (composite: RouteQueueComposite) => void;
}

const RouteQueueCardInner: React.FC<RouteQueueCardProps> = ({
  composite,
  onOpenReportModal,
  onOpenDetailsModal,
}) => {
  const { route, activeQueue, activeVehicle, nextVehicle, confidenceScore } = composite;
  const {
    userLatLong,
    currentTimeMs,
    submitOccupancyReport,
    authSession,
    favoriteRouteIds,
    toggleFavoriteRoute,
  } = useApp();
  const isFavorited = authSession?.role === 'Commuter' && favoriteRouteIds.includes(route.route_id);
  const [quickReportToast, setQuickReportToast] = useState<{
    text: string;
    isError: boolean;
  } | null>(null);

  const vehicleTypeLabels: Record<VehicleType, { label: string; icon: React.ReactNode; badgeClass: string }> = {
    Traditional_Jeepney: {
      label: 'Traditional Jeepney',
      icon: <Car className="w-3.5 h-3.5" />,
      badgeClass: 'bg-amber-100 text-amber-900 border-amber-300',
    },
    Modern_Jeepney: {
      label: 'Modern Jeepney',
      icon: <Bus className="w-3.5 h-3.5" />,
      badgeClass: 'bg-cyan-50 text-cyan-950 border-cyan-200',
    },
    Provincial_Bus: {
      label: 'Provincial Bus',
      icon: <Bus className="w-3.5 h-3.5" />,
      badgeClass: 'bg-purple-100 text-purple-900 border-purple-300',
    },
  };

  const vInfo = vehicleTypeLabels[route.vehicle_type] || vehicleTypeLabels.Modern_Jeepney;
  const maxCapacity = activeVehicle?.max_passenger_capacity || 18;
  const currentCount = activeQueue?.current_passenger_count || 0;
  const currentStatus = activeQueue?.current_occupancy_status || 'Maluwag';
  const bayNumber = activeQueue?.bay_number || 1;
  const isOutbound = route.terminal_id === 'term-bauan-pob';
  const transferStop = route.stops?.find((s) => s.is_transfer_hub);

  const handleQuickTapOccupancy = (status: OccupancyStatus) => {
    const result = submitOccupancyReport(route.route_id, status);
    setQuickReportToast({ text: result.message, isError: !result.success });
    setTimeout(() => {
      setQuickReportToast(null);
    }, 3200);
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-xs hover:shadow-md transition-all overflow-hidden flex flex-col justify-between">
      {/* Top Header */}
      <div className="p-4 sm:p-5 border-b border-slate-100">
        <div className="flex items-start justify-between gap-3 mb-2.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="px-2.5 py-1 rounded-lg bg-cyan-700 text-white font-extrabold text-xs tracking-wider">
              BAY {bayNumber}
            </span>
            {route.route_code && (
              <span
                className="px-2.5 py-1 rounded-lg text-white font-black text-xs tracking-wide shadow-xs"
                style={{ backgroundColor: route.line_color || '#0891B2' }}
                title={route.line_name || 'West (BW) Line'}
              >
                {route.route_code}
              </span>
            )}
            <span
              className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-xs font-bold border ${vInfo.badgeClass}`}
            >
              {vInfo.icon}
              <span>{vInfo.label}</span>
            </span>

            {route.is_passing_corridor ? (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-black bg-amber-100 text-amber-950 border border-amber-300 uppercase">
                <GitBranch className="w-3 h-3 text-amber-700" />
                Passing Corridor • Pre-Loaded
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-black bg-cyan-50 text-cyan-900 border border-cyan-200 uppercase">
                Direct Origin Trip
              </span>
            )}

            {route.bus_company && (
              <span className="px-2 py-0.5 rounded-md text-[10px] font-black bg-purple-900 text-purple-100 border border-purple-800 uppercase tracking-tight">
                {route.bus_company}
              </span>
            )}
          </div>

          {/* Right Side: Favorite Toggle + Occupancy Status Badge */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => toggleFavoriteRoute(route.route_id)}
              aria-label={isFavorited ? 'Remove favorite route' : 'Save favorite route'}
              title={
                authSession?.role === 'Commuter'
                  ? isFavorited
                    ? 'Saved to favorite routes'
                    : 'Save route to favorites'
                  : 'Commuter Sign In to save favorite routes'
              }
              className={`w-10 h-10 rounded-xl border flex items-center justify-center transition cursor-pointer shrink-0 ${
                isFavorited
                  ? 'bg-amber-50 border-amber-300 text-amber-500'
                  : 'bg-slate-50 border-slate-200 text-slate-400 hover:text-amber-500 hover:border-amber-200'
              }`}
            >
              <Star className={`w-4 h-4 ${isFavorited ? 'fill-amber-400' : ''}`} />
            </button>
            <OccupancyBadge status={currentStatus} size="lg" />
          </div>
        </div>

        {/* Route Title */}
        <h3 className="text-base sm:text-lg font-bold text-[#1E293B] leading-tight">
          {route.route_name}
        </h3>

        {route.passing_corridor_note && (
          <p className="mt-1.5 text-[11px] font-semibold text-amber-950 bg-amber-50 border border-amber-200 px-2.5 py-1.5 rounded-xl">
            {route.passing_corridor_note} May arrive with onboard passengers before Bauan Plaza &amp; San Pascual.
          </p>
        )}

        <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#64748B]">
          <span>
            Fare: <strong className="text-[#1E293B]">₱{route.base_fare.toFixed(2)}</strong> (Disc: ₱{route.student_discount_fare.toFixed(2)})
          </span>
          <span>•</span>
          <span>
            Transit: <strong className="text-[#1E293B]">~{route.estimated_transit_minutes} mins</strong> ({route.distance_km} km)
          </span>
          {route.line_name && (
            <>
              <span>•</span>
              <span className="font-bold text-cyan-700">{route.line_name}</span>
            </>
          )}
        </div>
      </div>

      {/* Middle Body: Capacity visualizer & ETAs */}
      <div className="p-4 sm:p-5 bg-slate-50/60 space-y-3.5">
        <VisualizerBar
          currentCount={currentCount}
          maxCapacity={maxCapacity}
          status={currentStatus}
        />

        {/* Fast One-Tap Occupancy Quick-Update Bar */}
        <div className="bg-white p-2 rounded-xl border border-slate-200/90 space-y-1.5">
          <div className="flex items-center justify-between text-[10px] font-bold text-slate-500 px-0.5">
            <span className="uppercase tracking-wider">Quick 1-Tap Seat Update</span>
            <span className="text-cyan-700 font-semibold">Updated {confidenceScore.updatedAgoText}</span>
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            <button
              type="button"
              onClick={() => handleQuickTapOccupancy('Maluwag')}
              className={`py-2 px-1.5 rounded-lg text-[10px] sm:text-[11px] font-extrabold border transition cursor-pointer min-h-[44px] flex items-center justify-center text-center leading-tight ${
                currentStatus === 'Maluwag'
                  ? 'bg-emerald-600 text-white border-emerald-700 shadow-xs'
                  : 'bg-emerald-50 text-emerald-900 border-emerald-200 hover:bg-emerald-100'
              }`}
            >
              Seats Available
            </button>
            <button
              type="button"
              onClick={() => handleQuickTapOccupancy('Kalahati')}
              className={`py-2 px-1.5 rounded-lg text-[10px] sm:text-[11px] font-extrabold border transition cursor-pointer min-h-[44px] flex items-center justify-center text-center leading-tight ${
                currentStatus === 'Kalahati'
                  ? 'bg-amber-500 text-slate-950 border-amber-600 shadow-xs'
                  : 'bg-amber-50 text-amber-900 border-amber-200 hover:bg-amber-100'
              }`}
            >
              Almost Full
            </button>
            <button
              type="button"
              onClick={() => handleQuickTapOccupancy('Puno')}
              className={`py-2 px-1.5 rounded-lg text-[10px] sm:text-[11px] font-extrabold border transition cursor-pointer min-h-[44px] flex items-center justify-center text-center leading-tight ${
                currentStatus === 'Puno'
                  ? 'bg-rose-600 text-white border-rose-700 shadow-xs'
                  : 'bg-rose-50 text-rose-900 border-rose-200 hover:bg-rose-100'
              }`}
            >
              Full
            </button>
          </div>
          {quickReportToast && (
            <p
              className={`text-[11px] font-semibold px-2.5 py-1.5 rounded-lg border ${
                quickReportToast.isError
                  ? 'bg-amber-50 text-amber-900 border-amber-200'
                  : 'bg-emerald-50 text-emerald-800 border-emerald-200'
              }`}
            >
              {quickReportToast.text}
            </p>
          )}
        </div>

        {/* Real-time ETAs & Queue depth */}
        <div className="grid grid-cols-2 gap-2 text-xs pt-0.5">
          <div className="bg-white p-2.5 rounded-xl border border-slate-200/80">
            <LiveDispatchIndicator
              estimatedDispatchTime={activeQueue?.estimated_dispatch_time}
              status={currentStatus}
            />
          </div>

          <div className="bg-white p-2.5 rounded-xl border border-slate-200/80 flex flex-col justify-between">
            <span className="text-[#64748B] flex items-center gap-1 text-[11px] font-semibold">
              <Users className="w-3.5 h-3.5 text-emerald-600" /> Next in Line
            </span>
            <p className="font-bold text-sm text-[#1E293B] mt-0.5 truncate">
              {nextVehicle ? `${nextVehicle.body_number} (2 mins away)` : 'Queuing at holding'}
            </p>
          </div>
        </div>

        {/* Ordered Stop Progression Strip (West BW Line Corridor) */}
        {route.stops && route.stops.length > 0 && (
          <div
            onClick={() => onOpenDetailsModal(composite)}
            className="bg-white p-2.5 rounded-xl border border-cyan-200 hover:border-cyan-600 transition cursor-pointer space-y-2"
          >
            <div className="flex flex-wrap items-center justify-between gap-1.5 text-[10px] font-black uppercase tracking-wider text-cyan-800">
              <span className="px-1.5 py-0.5 rounded bg-cyan-50 border border-cyan-200 text-cyan-900">
                {isOutbound
                  ? `OUTBOUND (1→${route.stops.length}): Bauan → Batangas`
                  : `RETURN (1→${route.stops.length}): Batangas → Bauan`}
              </span>
              <span className="text-slate-500 font-bold shrink-0">Full Timeline ➔</span>
            </div>
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5 text-[10px]">
              {route.stops.map((stop, sIdx) => {
                const eta = calculateStopEta(
                  userLatLong,
                  { lat: stop.lat, lng: stop.lng },
                  route.vehicle_type,
                  currentTimeMs
                );
                return (
                  <React.Fragment key={stop.order}>
                    <span
                      className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-lg font-bold whitespace-nowrap border ${
                        stop.is_transfer_hub
                          ? 'bg-amber-50 text-amber-950 border-amber-400'
                          : stop.is_origin_terminal
                          ? 'bg-cyan-50 text-cyan-950 border-cyan-300'
                          : 'bg-slate-50 text-slate-800 border-slate-200'
                      }`}
                    >
                      <span>
                        {stop.order}. {stop.name.split('(')[0].trim()}
                        {stop.is_transfer_hub ? ' ⇄' : ''}
                      </span>
                      <span
                        className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md font-mono text-[9px] font-black ${
                          eta.isAtStop
                            ? 'bg-emerald-600 text-white'
                            : 'bg-cyan-600 text-white'
                        }`}
                        title={`Expected Arrival: ${eta.expectedArrivalLabel} (${eta.distanceLabel} from your location)`}
                      >
                        <Clock className="w-2.5 h-2.5 shrink-0" />
                        <span>
                          Expected Arrival:{' '}
                          {eta.isAtStop
                            ? '<1m (Here)'
                            : `${eta.durationLabel} • ${eta.distanceLabel}`}
                        </span>
                      </span>
                    </span>
                    {sIdx < route.stops!.length - 1 && (
                      <span className="text-cyan-500 font-bold shrink-0">→</span>
                    )}
                  </React.Fragment>
                );
              })}
            </div>

            {transferStop && (
              <div className="p-2 rounded-lg bg-amber-50 border border-amber-300 text-[11px] font-semibold text-amber-950 flex items-start gap-1.5">
                <ArrowLeftRight className="w-3.5 h-3.5 text-amber-700 shrink-0 mt-0.5" />
                <span>
                  <strong>Grand Terminal Transfer (Stop {transferStop.order} — Bolbok Diversion Rd):</strong>{' '}
                  {transferStop.transfer_note ||
                    'Alight & cross here to catch a connecting jeepney to Batangas Grand Central Terminal.'}
                </span>
              </div>
            )}
          </div>
        )}

        {/* Confidence Score & Report Recency Pill */}
        <div className="flex items-center justify-between gap-2 text-[11px] text-[#64748B] pt-0.5">
          <span className="inline-flex items-center gap-1.5 font-medium text-slate-700 min-w-0">
            <ShieldCheck
              className={`w-3.5 h-3.5 shrink-0 ${
                confidenceScore.source === 'dispatcher' ? 'text-cyan-600' : 'text-emerald-600'
              }`}
            />
            <span className="truncate">{confidenceScore.text}</span>
          </span>
          <span className="text-slate-400 font-mono text-[10px] shrink-0">
            {activeVehicle ? `${activeVehicle.plate_number} • ${activeVehicle.body_number}` : ''}
          </span>
        </div>

        {/* Vouchers Along Route Pill */}
        {composite.routeVouchers && composite.routeVouchers.length > 0 && (
          <div
            onClick={() => onOpenDetailsModal(composite)}
            className={`p-2 rounded-xl border flex items-center justify-between text-xs cursor-pointer transition shadow-xs ${
              composite.routeVouchers[0].partner_tier === 'Official_Verified'
                ? 'bg-gradient-to-r from-amber-100/80 via-orange-50 to-amber-100/60 border-amber-300 hover:border-amber-400'
                : 'bg-gradient-to-r from-slate-50 to-cyan-50/60 border-slate-200 hover:border-cyan-300'
            }`}
          >
            <span className="flex items-center gap-1.5 font-bold text-slate-900 text-[11px]">
              <Tag className="w-3.5 h-3.5 text-amber-600 shrink-0" />
              <span className="truncate">
                {composite.routeVouchers[0].partner_tier === 'Official_Verified' ? '⭐ Verified: ' : ''}
                {composite.routeVouchers[0].merchant_name} ({composite.routeVouchers[0].badge_text || 'PERK'})
              </span>
            </span>
            <span className="text-[10px] font-black text-amber-900 bg-amber-200/90 px-2 py-0.5 rounded-md shrink-0">
              CLAIM ➔
            </span>
          </div>
        )}
      </div>

      {/* Card Action Footer */}
      <div className="p-3.5 bg-white border-t border-slate-100 flex items-center gap-3">
        <button
          type="button"
          onClick={() => onOpenReportModal(route.route_id)}
          className="flex-1 py-2.5 px-3 rounded-xl bg-cyan-50 hover:bg-cyan-100 text-cyan-950 text-xs font-bold transition flex items-center justify-center gap-1.5 border border-cyan-200 cursor-pointer min-h-[44px] whitespace-nowrap"
        >
          <Sparkles className="w-3.5 h-3.5 text-cyan-600 shrink-0" />
          <span>Exact Seat Count</span>
        </button>

        <button
          type="button"
          onClick={() => onOpenDetailsModal(composite)}
          className="py-2.5 px-4 rounded-xl bg-cyan-600 hover:bg-cyan-700 text-white text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer min-h-[44px] whitespace-nowrap shrink-0 shadow-xs"
        >
          <span>Bay Details</span>
          <ArrowRight className="w-3.5 h-3.5 shrink-0" />
        </button>
      </div>
    </div>
  );
};

export const RouteQueueCard = React.memo(RouteQueueCardInner);

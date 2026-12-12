import React, { useState } from 'react';
import { RouteQueueComposite, Ad_Campaign } from '../../types';
import { OccupancyBadge } from '../Common/OccupancyBadge';
import { VisualizerBar } from '../Common/VisualizerBar';
import { LiveDispatchIndicator } from '../Common/LiveDispatchIndicator';
import { VoucherRedeemModal } from '../Common/VoucherRedeemModal';
import { AddMerchantVoucherModal } from '../Common/AddMerchantVoucherModal';
import { useApp } from '../../context/AppContext';
import { calculateStopEta } from '../../utils/etaCalculator';
import {
  X,
  MapPin,
  Coins,
  Footprints,
  Sparkles,
  Ticket,
  Tag,
  Store,
  Plus,
  Award,
  ArrowLeftRight,
  Clock,
  Bus,
} from 'lucide-react';

interface RouteDrawerModalProps {
  composite: RouteQueueComposite;
  onClose: () => void;
  onOpenReport: (routeId: string) => void;
}

export const RouteDrawerModal: React.FC<RouteDrawerModalProps> = ({
  composite,
  onClose,
  onOpenReport,
}) => {
  const { route, activeQueue, activeVehicle, holdingCount, confidenceScore, routeVouchers } =
    composite;
  const {
    activeTerminal,
    userLatLong,
    locationLabel,
    currentTimeMs,
    trafficEtaMultiplier,
    playChime,
    boardVehicle,
  } = useApp();

  const [ticketCount, setTicketCount] = useState<number>(1);
  const [passengerType, setPassengerType] = useState<'regular' | 'discounted'>('regular');
  const [redeemVoucher, setRedeemVoucher] = useState<Ad_Campaign | null>(null);
  const [showAddMerchant, setShowAddMerchant] = useState(false);

  const unitFare = passengerType === 'regular' ? route.base_fare : route.student_discount_fare;
  const totalFare = unitFare * ticketCount;

  const currentCount = activeQueue?.current_passenger_count || 0;
  const maxCap = activeVehicle?.max_passenger_capacity || 18;
  const currentStatus = activeQueue?.current_occupancy_status || 'Maluwag';
  const bayNumber = activeQueue?.bay_number || 1;

  const activeVouchers = routeVouchers || [];

  return (
    <>
      <div
        className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 p-0 sm:p-4 backdrop-blur-xs"
        onClick={onClose}
      >
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`${route.route_code || 'Route'} Details`}
          onClick={(e) => e.stopPropagation()}
          className="w-full sm:max-w-xl rounded-t-2xl sm:rounded-2xl bg-[var(--surface)] shadow-2xl border border-[var(--line)] text-[var(--ink)] max-h-[90dvh] flex flex-col overflow-hidden animate-in slide-in-from-bottom duration-200"
        >
          {/* Mobile Bottom Sheet Grab Handle */}
          <div className="sm:hidden pt-3 pb-1 flex justify-center shrink-0 bg-[var(--surface)]">
            <div className="w-10 h-1.5 rounded-full bg-[var(--line)]" />
          </div>

          {/* Sticky Sheet Header */}
          <div className="flex items-start justify-between gap-3 px-4 sm:px-6 pt-2 sm:pt-5 pb-3.5 border-b border-[var(--line)] shrink-0 bg-[var(--surface)]">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-1.5 mb-1.5">
                <span className="px-2.5 py-1 rounded-lg bg-[var(--brand-700)] text-white font-semibold text-xs">
                  {route.is_passing_corridor ? 'Passing jeepney' : 'Origin loading'}
                </span>
                {route.route_code && (
                  <span
                    className="px-2.5 py-1 rounded-lg text-white font-semibold text-xs"
                    style={{ backgroundColor: route.line_color || '#0b5c70' }}
                  >
                    {route.route_code}
                  </span>
                )}
                <OccupancyBadge status={currentStatus} size="sm" />
              </div>
              <h2 className="text-[20px] font-bold text-[var(--ink)] leading-snug">
                {route.route_name}
              </h2>
              <p className="text-[14px] text-[var(--ink-muted)] mt-0.5">
                {route.origin_name} → {route.destination_name}
              </p>
              {route.passing_corridor_note && (
                <p className="mt-2 text-[14px] text-[var(--warn-text)] bg-[var(--warn-bg)] border border-[var(--warn)]/40 px-3 py-2 rounded-xl">
                  {route.passing_corridor_note}
                </p>
              )}
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close route details"
              className="min-h-[44px] min-w-[44px] rounded-full text-[var(--ink-muted)] hover:text-[var(--ink)] hover:bg-[var(--surface-subtle)] transition flex items-center justify-center shrink-0 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Smooth Vertically Scrollable Sheet Content */}
          <div className="flex-1 overflow-y-auto no-scrollbar overscroll-contain px-4 sm:px-6 py-4 space-y-4">
            {/* Real-time Status Card */}
            <div className="p-3.5 sm:p-4 rounded-2xl bg-[var(--surface-subtle)] border border-[var(--line)] space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-[14px] font-medium text-[var(--ink)] pb-2 border-b border-[var(--line)]">
                <span className="tabular-nums">
                  {activeVehicle?.body_number || 'PUV'} · {activeVehicle?.plate_number || 'DXA'}
                </span>
                <span className="text-[var(--accent)] font-medium">
                  {activeVehicle?.driver_name || 'Assigned driver'}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
                <div>
                  <span className="text-[12px] font-semibold text-[var(--ink-muted)] block mb-1">
                    Active passenger load
                  </span>
                  <VisualizerBar
                    currentCount={currentCount}
                    maxCapacity={maxCap}
                    status={currentStatus}
                    showSeatGrid={true}
                  />
                </div>

                <div className="bg-[var(--surface)] p-3 rounded-xl border border-[var(--line)]">
                  <LiveDispatchIndicator
                    estimatedDispatchTime={activeQueue?.estimated_dispatch_time}
                    status={currentStatus}
                  />
                </div>
              </div>

              <div className="text-[14px] text-[var(--ink-muted)] flex flex-wrap items-center justify-between gap-2 pt-1">
                <span className="font-medium text-[var(--ink)]">
                  {confidenceScore.text}
                </span>
                <div className="flex items-center gap-2 text-[12px]">
                  <span className="px-2 py-0.5 rounded-md bg-[var(--accent-soft)] text-[var(--ink)] font-semibold">
                    {confidenceScore.updatedAgoText}
                  </span>
                  <span>{holdingCount} holding behind</span>
                </div>
              </div>
            </div>

            {/* Ordered Stop Progression Timeline (Bauan – Batangas Corridor) */}
            {route.stops && route.stops.length > 0 && (
              <div className="p-3.5 sm:p-4 rounded-2xl bg-cyan-50/70 border-2 border-cyan-200 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="px-2 py-0.5 rounded bg-cyan-700 text-white font-black text-[9px] uppercase tracking-wider">
                        {route.terminal_id === 'term-bauan-pob'
                          ? 'OUTBOUND LEG: BAUAN → BATANGAS CITY'
                          : 'RETURN LEG: BATANGAS CITY → BAUAN'}
                      </span>
                    </div>
                    <h4 className="text-xs font-black uppercase tracking-wider text-cyan-800 flex items-center gap-1.5 mt-1">
                      <span
                        className="w-2.5 h-2.5 rounded-full inline-block shrink-0"
                        style={{ backgroundColor: route.line_color || '#0891B2' }}
                      />
                      <span className="truncate">
                        Ordered Stop Progression ({route.route_code || 'Bauan – Batangas'})
                      </span>
                    </h4>
                    <p className="text-[11px] text-cyan-950/75 truncate">
                      Expected Arrival from: <strong>{locationLabel}</strong>
                    </p>
                  </div>
                  <span className="px-2 py-0.5 rounded-md bg-cyan-600 text-white font-black text-[10px] shrink-0">
                    {route.stops.length} Stops
                  </span>
                </div>

                {/* Prominent Bolbok Diversion Road Transfer Callout */}
                {route.stops.some((s) => s.is_transfer_hub) && (
                  <div className="p-2.5 rounded-xl bg-amber-100 border-2 border-amber-400 text-amber-950 text-[11px] font-bold flex items-start gap-2 shadow-xs">
                    <ArrowLeftRight className="w-4 h-4 text-amber-800 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-black uppercase text-[10px] tracking-wider text-amber-900">
                        Transfer Hub — Diversion Road (Bolbok)
                      </p>
                      <p className="mt-0.5 font-semibold leading-snug">
                        {route.stops.find((s) => s.is_transfer_hub)?.transfer_note}
                      </p>
                    </div>
                  </div>
                )}

                <div className="relative pl-5 space-y-2.5 pt-1">
                  {/* Vertical cyan corridor transit rail */}
                  <div className="absolute left-[11px] top-3 bottom-3 w-0.5 bg-cyan-300" />

                  {route.stops.map((stop) => {
                    const eta = calculateStopEta(
                      userLatLong,
                      { lat: stop.lat, lng: stop.lng },
                      route.vehicle_type,
                      currentTimeMs,
                      trafficEtaMultiplier
                    );
                    return (
                      <div key={stop.order} className="relative">
                        {/* Node dot */}
                        <div
                          className={`absolute -left-5 top-1.5 w-4 h-4 rounded-full flex items-center justify-center text-[9px] font-black border-2 ${
                            stop.is_transfer_hub
                              ? 'bg-amber-400 text-slate-950 border-amber-600 ring-2 ring-amber-200'
                              : stop.is_origin_terminal
                              ? 'bg-cyan-600 text-white border-white ring-2 ring-cyan-300'
                              : 'bg-white text-cyan-700 border-cyan-600'
                          }`}
                        >
                          {stop.order}
                        </div>

                        <div
                          className={`p-2.5 rounded-xl border transition ${
                            stop.is_transfer_hub
                              ? 'bg-amber-50 border-amber-400 shadow-xs'
                              : 'bg-white border-slate-200'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2.5">
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="font-extrabold text-xs text-cyan-950">
                                  {stop.name}
                                </span>
                                {stop.is_origin_terminal && (
                                  <span className="px-1.5 py-0.5 rounded-sm bg-cyan-100 text-cyan-950 font-black text-[9px] uppercase">
                                    Loading Area
                                  </span>
                                )}
                                {stop.is_transfer_hub && (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-400 text-slate-950 font-black text-[9px] uppercase">
                                    <ArrowLeftRight className="w-2.5 h-2.5" />
                                    Grand Terminal Transfer
                                  </span>
                                )}
                              </div>
                              {stop.subtitle && (
                                <p className="text-[11px] text-slate-500 mt-0.5">{stop.subtitle}</p>
                              )}
                            </div>

                            <div className="text-right shrink-0">
                              <div
                                className={`inline-flex flex-col items-end px-2 py-1 rounded-lg border ${
                                  eta.isAtStop
                                    ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                                    : eta.trafficStatusLabel === 'Slower than usual'
                                    ? 'bg-red-50 border-red-200 text-red-950'
                                    : 'bg-cyan-50 border-cyan-200 text-cyan-950'
                                }`}
                              >
                                <span className="text-[9px] font-black uppercase tracking-wider flex items-center gap-1 text-cyan-700">
                                  <Clock className="w-2.5 h-2.5 shrink-0" />
                                  <span>{eta.trafficStatusLabel}</span>
                                </span>
                                <span className="text-[11px] font-mono font-black leading-tight">
                                  {eta.expectedArrivalLabel}
                                </span>
                                <span className="text-[9px] font-mono text-slate-500 leading-tight">
                                  {eta.distanceLabel} from you
                                </span>
                              </div>
                              {stop.segment_minutes > 0 && (
                                <span className="text-[9px] font-mono text-slate-400 block mt-0.5">
                                  +{stop.segment_minutes}m seg
                                </span>
                              )}
                            </div>
                          </div>

                          {stop.is_transfer_hub && stop.transfer_note && (
                            <div className="mt-2 p-2 rounded-lg bg-amber-100/90 border border-amber-300 text-[11px] font-bold text-amber-950 flex items-start gap-1.5">
                              <ArrowLeftRight className="w-3.5 h-3.5 text-amber-700 shrink-0 mt-0.5" />
                              <span>{stop.transfer_note}</span>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Merchant Vouchers & Perks Along Route */}
            <div className="p-3.5 sm:p-4 rounded-2xl bg-gradient-to-br from-amber-500/10 via-orange-500/5 to-amber-500/10 border-2 border-amber-300/80 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <h4 className="text-xs font-black uppercase tracking-wider text-amber-950 flex items-center gap-1.5">
                    <Tag className="w-4 h-4 text-amber-600 shrink-0" />
                    <span>Vouchers Along Route ({activeVouchers.length})</span>
                  </h4>
                  <p className="text-[11px] text-slate-600">
                    Perks from verified Batangas merchants along this trip
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    playChime('click');
                    setShowAddMerchant(true);
                  }}
                  className="px-3.5 py-2 min-h-[44px] rounded-xl bg-cyan-700 hover:bg-cyan-800 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer transition shadow-xs whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5 text-amber-300" />
                  <span>Add Merchant</span>
                </button>
              </div>

              {activeVouchers.length === 0 ? (
                <div className="p-4 rounded-xl bg-white/80 border border-dashed border-amber-300 text-center text-xs text-slate-500">
                  <Store className="w-6 h-6 text-amber-500 mx-auto mb-1" />
                  <p className="font-bold text-slate-700">
                    No merchant vouchers along this specific stop yet
                  </p>
                  <p className="text-[11px] text-slate-500">
                    Are you a shop along this route? Tap "+ Add Merchant" above!
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {activeVouchers.map((v) => {
                    const isVerified = v.partner_tier === 'Official_Verified';
                    return (
                      <div
                        key={v.campaign_id}
                        className={`p-3.5 rounded-2xl shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition ${
                          isVerified
                            ? 'bg-gradient-to-r from-amber-50 via-orange-50/40 to-amber-50 border-2 border-amber-400 hover:border-amber-500'
                            : 'bg-white border border-slate-200 hover:border-cyan-300'
                        }`}
                      >
                        <div className="space-y-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-extrabold text-xs text-slate-900">
                              {v.merchant_name}
                            </span>
                            {isVerified ? (
                              <span className="bg-amber-400 text-slate-950 px-1.5 py-0.5 rounded-md text-[9px] font-black uppercase flex items-center gap-0.5">
                                <Award className="w-2.5 h-2.5 text-slate-950" />
                                <span>OFFICIAL VERIFIED</span>
                              </span>
                            ) : (
                              <span className="bg-emerald-100 text-emerald-800 px-1.5 py-0.5 rounded-md text-[9px] font-bold uppercase">
                                COMMUNITY PARTNER
                              </span>
                            )}
                            <span className="bg-cyan-900 text-amber-300 px-2 py-0.5 rounded-md text-[9px] font-black uppercase">
                              {v.badge_text || 'PROMO'}
                            </span>
                          </div>
                          <p className="text-xs font-bold text-slate-800">{v.headline}</p>
                          {v.stop_landmark && (
                            <p className="text-[10px] text-slate-500 flex items-center gap-1 font-mono">
                              <MapPin className="w-3 h-3 text-cyan-600 shrink-0" />
                              <span>Stop: {v.stop_landmark}</span>
                            </p>
                          )}
                        </div>

                        <button
                          type="button"
                          onClick={() => setRedeemVoucher(v)}
                          className={`px-4 py-2.5 rounded-xl text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer shadow-xs whitespace-nowrap self-stretch sm:self-auto min-h-[44px] ${
                            isVerified
                              ? 'bg-cyan-600 hover:bg-cyan-700 shadow-cyan-600/20'
                              : 'bg-cyan-800 hover:bg-cyan-900'
                          }`}
                        >
                          <Ticket className="w-3.5 h-3.5" />
                          <span>Claim Perk</span>
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Corridor Boarding Guide Snippet */}
            <div className="p-3.5 sm:p-4 rounded-2xl bg-cyan-950 text-white space-y-3 border border-cyan-800/70">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-cyan-200 flex items-center gap-1.5">
                  <MapPin className="w-4 h-4 text-cyan-400 shrink-0" /> Corridor Boarding Landmark
                </span>
                <span className="text-[11px] text-emerald-300 font-mono">
                  {route.is_passing_corridor ? 'Roadside Pickup' : 'Origin Loading Area'}
                </span>
              </div>

              <div className="bg-cyan-900/70 p-3 rounded-xl border border-cyan-800">
                <div
                  className={`grid gap-2 text-center text-xs font-mono mb-2 ${
                    activeTerminal.total_loading_bays <= 4 ? 'grid-cols-3' : 'grid-cols-6'
                  }`}
                >
                  {[
                    { slot: 1, label: route.terminal_id === 'term-bauan-pob' ? 'Bauan – Batangas' : 'Batangas – Bauan' },
                    { slot: 2, label: route.terminal_id === 'term-bauan-pob' ? 'Lemery – Batangas' : 'Batangas – Lemery' },
                    { slot: 3, label: route.terminal_id === 'term-bauan-pob' ? 'Mabini – Batangas' : 'Batangas – Mabini' },
                  ].map((item) => (
                    <div
                      key={item.slot}
                      className={`py-2 px-1 rounded-lg border font-bold ${
                        item.slot === bayNumber
                          ? 'bg-cyan-600 text-white border-cyan-300 ring-2 ring-cyan-400/60'
                          : 'bg-cyan-950/60 text-cyan-300/70 border-cyan-800'
                      }`}
                    >
                      {item.label}
                      {item.slot === bayNumber && (
                        <span className="block text-[9px] text-cyan-100">ACTIVE</span>
                      )}
                    </div>
                  ))}
                </div>

                <div className="flex items-center gap-2 text-xs text-cyan-100 pt-1">
                  <Footprints className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
                  <span>
                    {route.is_passing_corridor
                      ? `Roadside pickup: Wait in front of BPI Bauan, Petron Bauan, or along San Pascual for ${route.route_code || 'passing'} jeepneys.`
                      : `Origin loading: Board directly in front of ${route.origin_name}.`}
                  </span>
                </div>
              </div>
            </div>

            {/* Fare Pricing Breakdown & Fare Calculator */}
            <div className="p-3.5 sm:p-4 rounded-2xl bg-[var(--surface-subtle)] border border-[var(--line)] space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-[14px] font-bold text-[var(--ink)] flex items-center gap-1.5">
                  <Coins className="w-4 h-4 text-[var(--perk)] shrink-0" /> Fare calculator
                </h4>
                <span className="text-[12px] text-[var(--ink-muted)]">LTFRB regulated rates</span>
              </div>

              <div className="grid grid-cols-2 gap-3 text-[14px]">
                <button
                  type="button"
                  onClick={() => setPassengerType('regular')}
                  className={`p-3 rounded-xl border text-left cursor-pointer transition min-h-[56px] ${
                    passengerType === 'regular'
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)] font-bold text-[var(--ink)] ring-1 ring-[var(--accent)]'
                      : 'border-[var(--line)] bg-[var(--surface)] text-[var(--ink-muted)] hover:bg-[var(--surface-subtle)]'
                  }`}
                >
                  <p className="text-[12px] text-[var(--ink-muted)]">Regular fare</p>
                  <p className="text-[18px] font-bold text-[var(--ink)] tabular-nums mt-0.5">
                    ₱{route.base_fare.toFixed(2)}
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => setPassengerType('discounted')}
                  className={`p-3 rounded-xl border text-left cursor-pointer transition min-h-[56px] ${
                    passengerType === 'discounted'
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)] font-bold text-[var(--ink)] ring-1 ring-[var(--accent)]'
                      : 'border-[var(--line)] bg-[var(--surface)] text-[var(--ink-muted)] hover:bg-[var(--surface-subtle)]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-[12px] text-[var(--ink-muted)] truncate">Student / SC / PWD</span>
                    <span className="text-[11px] bg-[var(--ok-bg)] text-[var(--ok-text)] px-1.5 rounded-sm font-semibold shrink-0">
                      20% off
                    </span>
                  </div>
                  <p className="text-[18px] font-bold text-[var(--ink)] tabular-nums mt-0.5">
                    ₱{route.student_discount_fare.toFixed(2)}
                  </p>
                </button>
              </div>

              {/* Passenger Quantity Controls */}
              <div className="pt-2 flex items-center justify-between gap-3 bg-[var(--surface)] border border-[var(--line)] p-3 rounded-xl text-[14px]">
                <span className="text-[var(--ink)] font-semibold">Passengers:</span>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    aria-label="Decrease passengers"
                    onClick={() => setTicketCount((c) => Math.max(1, c - 1))}
                    className="w-11 h-11 rounded-xl bg-[var(--surface-subtle)] border border-[var(--line)] text-[var(--ink)] font-bold flex items-center justify-center hover:bg-[var(--accent-soft)] cursor-pointer"
                  >
                    -
                  </button>
                  <span className="tabular-nums font-bold text-[16px] w-6 text-center text-[var(--ink)]">
                    {ticketCount}
                  </span>
                  <button
                    type="button"
                    aria-label="Increase passengers"
                    onClick={() => setTicketCount((c) => Math.min(10, c + 1))}
                    className="w-11 h-11 rounded-xl bg-[var(--surface-subtle)] border border-[var(--line)] text-[var(--ink)] font-bold flex items-center justify-center hover:bg-[var(--accent-soft)] cursor-pointer"
                  >
                    +
                  </button>
                </div>
                <div className="text-right">
                  <span className="text-[12px] text-[var(--ink-muted)] block">Total</span>
                  <span className="font-bold text-[16px] text-[var(--accent)] tabular-nums">
                    ₱{totalFare.toFixed(2)}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Sticky Bottom Action Bar */}
          <div className="px-4 sm:px-6 py-3.5 border-t border-[var(--line)] bg-[var(--surface)] flex flex-col-reverse sm:flex-row items-stretch sm:items-center gap-2.5 sm:gap-3 shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="w-full sm:w-auto py-3 px-4 rounded-xl border border-[var(--line)] text-[var(--ink)] font-semibold text-[14px] hover:bg-[var(--surface-subtle)] transition cursor-pointer min-h-[48px] shrink-0"
            >
              Close
            </button>
            {activeQueue && (
              <button
                type="button"
                onClick={() => {
                  boardVehicle(activeQueue.queue_id);
                  onClose();
                }}
                className="w-full sm:w-auto py-3 px-4 rounded-xl bg-[var(--brand-700)] hover:bg-[var(--brand-900)] text-white font-semibold text-[14px] flex items-center justify-center gap-2 cursor-pointer min-h-[48px] shrink-0"
              >
                <Bus className="w-4 h-4 shrink-0" />
                <span>I&apos;m riding this jeep</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenReport(route.route_id);
              }}
              className="w-full sm:flex-1 py-3 px-4 rounded-xl bg-[var(--accent)] hover:opacity-95 text-white font-semibold text-[14px] flex items-center justify-center gap-2 cursor-pointer min-h-[48px]"
            >
              <Sparkles className="w-4 h-4 shrink-0" />
              <span>Report seats</span>
            </button>
          </div>
        </div>
      </div>

      {/* Claim Voucher QR Modal */}
      {redeemVoucher && (
        <VoucherRedeemModal voucher={redeemVoucher} onClose={() => setRedeemVoucher(null)} />
      )}

      {/* Add Merchant Modal */}
      {showAddMerchant && (
        <AddMerchantVoucherModal
          initialRouteId={route.route_id}
          onClose={() => setShowAddMerchant(false)}
        />
      )}
    </>
  );
};

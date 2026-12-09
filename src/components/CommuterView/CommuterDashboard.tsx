import React, { useState, useMemo, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import { RouteQueueComposite, Ad_Campaign, OccupancyStatus } from '../../types';
import { ApproachingVehicleCard } from './ApproachingVehicleCard';
import { ActiveRidePanel } from './ActiveRidePanel';
import { RouteDrawerModal } from './RouteDrawerModal';
import { CrowdsourceReportModal } from './CrowdsourceReportModal';
import { HyperlocalAdCard } from './HyperlocalAdCard';
import { TerminalInteractiveMap } from './TerminalInteractiveMap';
import { AddMerchantVoucherModal } from '../Common/AddMerchantVoucherModal';
import { VoucherRedeemModal } from '../Common/VoucherRedeemModal';
import { ClaimedVouchersWalletModal } from '../Common/ClaimedVouchersWalletModal';
import { TrafficHotspotsPanel } from '../Common/TrafficHotspotsPanel';
import { OccupancyBadge } from '../Common/OccupancyBadge';
import { calculateStopEta, CORRIDOR_LOCATION_PRESETS } from '../../utils/etaCalculator';
import { rankApproachingVehicles } from '../../utils/rideMatching';
import { TRAFFIC_LEVEL_META, formatLastUpdatedAgo } from '../../utils/trafficEngine';
import {
  MapPin,
  Store,
  Plus,
  Ticket,
  LayoutList,
  Map as MapIcon,
  LocateFixed,
  Loader2,
  Clock,
  Star,
  UserCheck,
  LogIn,
  ArrowLeftRight,
  Calculator,
  Bus,
  GitBranch,
  ArrowUpRight,
  Compass,
  Info,
  X,
} from 'lucide-react';

const STATUS_TINY_META: Record<
  OccupancyStatus,
  { label: string; dotClass: string; textClass: string; activeTextClass: string }
> = {
  Maluwag: {
    label: 'Luwag',
    dotClass: 'bg-emerald-500',
    textClass: 'text-emerald-700',
    activeTextClass: 'text-emerald-200',
  },
  Kalahati: {
    label: 'Kalahati',
    dotClass: 'bg-amber-400',
    textClass: 'text-amber-700',
    activeTextClass: 'text-amber-200',
  },
  Puno: {
    label: 'Puno',
    dotClass: 'bg-rose-500',
    textClass: 'text-rose-700',
    activeTextClass: 'text-rose-200',
  },
};

function getBayShortName(composite: RouteQueueComposite): string {
  const { route } = composite;
  if (route.route_id.includes('grand-modern')) return 'Grand Terminal (Modern)';
  if (route.route_id.includes('bayan-trad')) return 'Bayan / Poblacion';
  if (route.route_id.includes('passing-corridor')) return 'Mabini & Lemery';
  if (route.route_id.includes('grand-bus')) return 'Provincial Bus';
  if (route.route_id.includes('batangas-bauan-modern')) return 'Bauan (Modern)';
  if (route.route_id.includes('batangas-bauan-trad')) return 'Bauan via Bayan';
  if (route.route_id.includes('batangas-bauan-bus')) return 'Bauan / Lemery Bus';
  return route.destination_name.split('(')[0].trim();
}

export const CommuterDashboard: React.FC = () => {
  const {
    terminals,
    selectedTerminalId,
    setSelectedTerminalId,
    activeTerminal,
    routes,
    routeComposites,
    queues,
    vehicles,
    ads,
    userLatLong,
    locationSource,
    isSimulatedInTerminal,
    locationLabel,
    isLocatingGps,
    gpsError,
    currentTimeMs,
    requestLiveGps,
    setPresetLocation,
    distanceToTerminalMeters,
    isInsideTerminalGeofence,
    claimedVouchers,
    commuterViewMode: viewMode,
    setCommuterViewMode: setViewMode,
    setSelectedMapBay,
    playChime,
    authSession,
    openLoginModal,
    favoriteRouteIds,
    toggleFavoriteRoute,
    favoriteStopIds,
    toggleFavoriteStop,
    trafficEtaMultiplier,
    hotspotsLive,
    trafficUpdatedAtMs,
    activeRide,
    rideReleaseNotice,
    dismissRideReleaseNotice,
    boardVehicle,
  } = useApp();

  const [selectedRouteId, setSelectedRouteId] = useState<string>(
    () => routeComposites[0]?.route.route_id || ''
  );
  const [activeReportRouteId, setActiveReportRouteId] = useState<string | null>(null);
  const [activeReportQueueId, setActiveReportQueueId] = useState<string | null>(null);
  const [closestBoardError, setClosestBoardError] = useState<string | null>(null);
  const [selectedDrawerComposite, setSelectedDrawerComposite] =
    useState<RouteQueueComposite | null>(null);
  const [showAddMerchantModal, setShowAddMerchantModal] = useState(false);
  const [showClaimedWallet, setShowClaimedWallet] = useState(false);
  const [redeemVoucher, setRedeemVoucher] = useState<Ad_Campaign | null>(null);

  // Keep selectedRouteId valid when switching corridor direction (terminal)
  useEffect(() => {
    const exists = routeComposites.some((c) => c.route.route_id === selectedRouteId);
    if (!exists && routeComposites.length > 0) {
      const first = routeComposites[0];
      setSelectedRouteId(first.route.route_id);
      setSelectedMapBay(first.activeQueue?.bay_number || 1);
    }
  }, [routeComposites, selectedRouteId, setSelectedMapBay]);

  const activeComposite = useMemo(() => {
    return (
      routeComposites.find((c) => c.route.route_id === selectedRouteId) || routeComposites[0]
    );
  }, [routeComposites, selectedRouteId]);

  const activeBayNumber = activeComposite?.activeQueue?.bay_number || 1;

  // Sync map bay selection whenever unified route/bay changes
  const handleSelectRouteBay = (comp: RouteQueueComposite) => {
    playChime('click');
    setSelectedRouteId(comp.route.route_id);
    setSelectedMapBay(comp.activeQueue?.bay_number || 1);
  };

  // All approaching & queued vehicles for the active selected route/bay
  const activeBayVehicles = useMemo(() => {
    if (!activeComposite) return [];
    const statusWeight: Record<string, number> = {
      Active_Boarding: 1,
      Next_In_Line: 2,
      Waiting_In_Holding: 3,
    };

    return queues
      .filter(
        (q) =>
          q.route_id === activeComposite.route.route_id &&
          q.dispatch_status !== 'Departed' &&
          q.dispatch_status !== 'Cancelled'
      )
      .sort((a, b) => {
        const wDiff = (statusWeight[a.dispatch_status] || 9) - (statusWeight[b.dispatch_status] || 9);
        if (wDiff !== 0) return wDiff;
        return a.position_in_queue - b.position_in_queue;
      })
      .map((q) => ({
        queueEntry: q,
        vehicle: vehicles.find((v) => v.vehicle_id === q.vehicle_id),
      }));
  }, [activeComposite, queues, vehicles]);

  const activeRouteAd = useMemo(() => {
    if (!activeComposite) return undefined;
    return (
      activeComposite.routeVouchers?.[0] ||
      ads.find((a) => a.terminal_id === activeTerminal.terminal_id && a.is_active)
    );
  }, [activeComposite, ads, activeTerminal]);

  const isRouteFavorited =
    Boolean(activeComposite) &&
    authSession?.role === 'Commuter' &&
    favoriteRouteIds.includes(activeComposite.route.route_id);

  const orderedStops = activeComposite?.route.stops || [];

  const { closestJeepney, matchByQueueId } = useMemo(
    () =>
      rankApproachingVehicles({
        userLatLong,
        routes,
        queues,
        vehicles,
        selectedTerminalId,
        terminal: activeTerminal,
        locationSource,
        isSimulatedInTerminal,
        currentTimeMs,
        trafficEtaMultiplier,
      }),
    [
      userLatLong,
      routes,
      queues,
      vehicles,
      selectedTerminalId,
      activeTerminal,
      locationSource,
      isSimulatedInTerminal,
      currentTimeMs,
      trafficEtaMultiplier,
    ]
  );

  return (
    <div className="space-y-4">
      {/* 0A. AUTO-RELEASE SAFEGUARD NOTICE */}
      {rideReleaseNotice && (
        <div
          role="status"
          className="p-3 rounded-2xl bg-amber-50 border border-amber-200 text-amber-950 text-xs font-semibold flex items-center justify-between gap-2.5 shadow-xs"
        >
          <div className="flex items-start gap-2 min-w-0">
            <Info className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
            <span>{rideReleaseNotice}</span>
          </div>
          <button
            type="button"
            onClick={dismissRideReleaseNotice}
            aria-label="Dismiss ride release notice"
            className="min-h-[36px] min-w-[36px] rounded-xl text-amber-800 hover:bg-amber-100 flex items-center justify-center shrink-0 cursor-pointer transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* 0B. ACTIVE "RIDING NOW" LIVE STATUS & 1-TAP OCCUPANCY CONTROLS */}
      {activeRide && (
        <ActiveRidePanel
          onOpenExactRideReport={(qId) => {
            setActiveReportQueueId(qId);
            setActiveReportRouteId(activeRide.route_id);
          }}
        />
      )}
      {/* 1. SINGLE UNIFIED ROUTE & LOADING BAY SELECTOR */}
      <section
        aria-label="Unified Route and Loading Bay Selector"
        className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden"
      >
        {/* Top Control Row: Corridor Direction + View Mode + Saved Perks */}
        <div className="p-3 sm:p-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2.5">
          {/* Corridor Direction Selector */}
          <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl flex-1 sm:flex-initial min-w-[230px]">
            {terminals.map((term) => {
              const isSelected = term.terminal_id === selectedTerminalId;
              const isBauanOrigin = term.terminal_id === 'term-bauan-pob';
              return (
                <button
                  key={term.terminal_id}
                  type="button"
                  onClick={() => {
                    playChime('click');
                    setSelectedTerminalId(term.terminal_id);
                  }}
                  className={`flex-1 sm:flex-initial px-3 py-2 min-h-[40px] rounded-lg text-xs font-extrabold transition cursor-pointer whitespace-nowrap ${
                    isSelected
                      ? 'bg-cyan-700 text-white shadow-xs'
                      : 'text-slate-600 hover:text-cyan-950'
                  }`}
                >
                  {isBauanOrigin ? 'Bauan ➔ Batangas' : 'Batangas ➔ Bauan'}
                </button>
              );
            })}
          </div>

          {/* Inline Unified Mode Toggle + Perks Wallet */}
          <div className="flex items-center gap-2 w-full sm:w-auto justify-between sm:justify-end">
            <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl flex-1 sm:flex-initial">
              <button
                type="button"
                onClick={() => {
                  playChime('click');
                  setViewMode('list');
                }}
                className={`flex-1 sm:flex-initial px-3 py-2 min-h-[40px] rounded-lg text-xs font-extrabold flex items-center justify-center gap-1.5 transition cursor-pointer whitespace-nowrap ${
                  viewMode === 'list'
                    ? 'bg-cyan-600 text-white shadow-xs'
                    : 'text-slate-600 hover:text-cyan-950'
                }`}
              >
                <LayoutList className="w-3.5 h-3.5 shrink-0" />
                <span>Vehicles &amp; Stops</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  playChime('click');
                  setSelectedMapBay(activeBayNumber);
                  setViewMode('map');
                }}
                className={`flex-1 sm:flex-initial px-3 py-2 min-h-[40px] rounded-lg text-xs font-extrabold flex items-center justify-center gap-1.5 transition cursor-pointer whitespace-nowrap ${
                  viewMode === 'map'
                    ? 'bg-cyan-600 text-white shadow-xs'
                    : 'text-slate-600 hover:text-cyan-950'
                }`}
              >
                <MapIcon className="w-3.5 h-3.5 shrink-0" />
                <span>Live Map</span>
              </button>
            </div>

            {claimedVouchers.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  playChime('click');
                  setShowClaimedWallet(true);
                }}
                className="px-3 py-2 min-h-[40px] rounded-xl text-xs font-extrabold bg-amber-100 hover:bg-amber-200 text-amber-950 border border-amber-300 flex items-center gap-1.5 transition cursor-pointer shrink-0"
              >
                <Ticket className="w-3.5 h-3.5 text-amber-700 shrink-0" />
                <span>{claimedVouchers.length}</span>
              </button>
            )}
          </div>
        </div>

        {/* Unified Bay & Route Selector Grid (Zero Horizontal Overflow on 360px-430px) */}
        <div className="p-3 sm:p-4 bg-slate-50/70 space-y-3">
          <div className="flex items-center justify-between gap-2 text-[11px] font-bold text-slate-600">
            <span>Select Route &amp; Loading Bay ({activeTerminal.name.split(' ')[0]} Corridor)</span>
            <span className="text-cyan-800 font-semibold hidden sm:inline">
              West (BW) Line · Palico–Balayan–Batangas Rd
            </span>
          </div>

          <div
            className={`grid gap-2 ${
              routeComposites.length === 3
                ? 'grid-cols-1 sm:grid-cols-3'
                : 'grid-cols-2 lg:grid-cols-4'
            }`}
          >
            {routeComposites.map((comp) => {
              const bayNum = comp.activeQueue?.bay_number || 1;
              const isSelected = comp.route.route_id === activeComposite?.route.route_id;
              const status = comp.activeQueue?.current_occupancy_status || 'Maluwag';
              const tiny = STATUS_TINY_META[status];

              return (
                <button
                  key={comp.route.route_id}
                  type="button"
                  onClick={() => handleSelectRouteBay(comp)}
                  className={`p-2.5 sm:p-3 rounded-xl border text-left transition cursor-pointer min-h-[58px] flex flex-col justify-between gap-1 ${
                    isSelected
                      ? 'bg-cyan-700 text-white border-cyan-800 shadow-sm ring-2 ring-cyan-300/60'
                      : 'bg-white text-slate-800 border-slate-200 hover:border-cyan-300 hover:bg-cyan-50/50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1.5 w-full">
                    <span className="text-xs font-black tracking-tight whitespace-nowrap">
                      Bay {bayNum} · {comp.route.route_code || 'BW-02'}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 text-[10px] font-extrabold whitespace-nowrap ${
                        isSelected ? tiny.activeTextClass : tiny.textClass
                      }`}
                    >
                      <span className={`w-1.5 h-1.5 rounded-full ${tiny.dotClass}`} />
                      <span>{tiny.label}</span>
                    </span>
                  </div>

                  <p
                    className={`text-[11px] font-semibold leading-tight truncate w-full ${
                      isSelected ? 'text-cyan-100' : 'text-slate-600'
                    }`}
                  >
                    {getBayShortName(comp)}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Always-Visible Active Route & Bay Summary Banner */}
        {activeComposite && (
          <div className="px-3.5 py-3 sm:px-4 bg-cyan-950 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="font-black text-cyan-300 tracking-wide">
                  BAY {activeBayNumber}
                </span>
                <span className="text-cyan-500" aria-hidden="true">
                  ·
                </span>
                <span className="font-black text-white">
                  {activeComposite.route.route_code || 'BW-02'}
                </span>
                <span className="text-cyan-500" aria-hidden="true">
                  ·
                </span>
                <span className="text-cyan-100 font-semibold">
                  {activeComposite.route.is_passing_corridor ? (
                    <span className="inline-flex items-center gap-1 text-amber-300">
                      <GitBranch className="w-3 h-3 shrink-0" />
                      Passing Corridor
                    </span>
                  ) : (
                    'Direct Terminal Origin'
                  )}
                </span>
              </div>

              <h2 className="text-sm sm:text-base font-extrabold text-white leading-snug">
                {activeComposite.route.route_name}
              </h2>

              <p className="text-[11px] text-cyan-200 font-medium">
                Fare ₱{activeComposite.route.base_fare.toFixed(0)} (Disc. ₱
                {activeComposite.route.student_discount_fare.toFixed(0)}) · ~
                {activeComposite.route.estimated_transit_minutes} mins ·{' '}
                {activeComposite.route.distance_km} km
              </p>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => toggleFavoriteRoute(activeComposite.route.route_id)}
                aria-label={isRouteFavorited ? 'Remove favorite route' : 'Save favorite route'}
                className={`min-h-[44px] min-w-[44px] px-3 rounded-xl border flex items-center justify-center gap-1.5 text-xs font-bold transition cursor-pointer ${
                  isRouteFavorited
                    ? 'bg-amber-400 text-slate-950 border-amber-300'
                    : 'bg-cyan-900 text-cyan-100 border-cyan-700 hover:bg-cyan-800'
                }`}
              >
                <Star className={`w-4 h-4 ${isRouteFavorited ? 'fill-slate-950' : ''}`} />
                <span className="sm:hidden">{isRouteFavorited ? 'Saved' : 'Save'}</span>
              </button>

              <button
                type="button"
                onClick={() => setSelectedDrawerComposite(activeComposite)}
                className="min-h-[44px] px-3.5 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-extrabold flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap"
              >
                <Calculator className="w-4 h-4 shrink-0" />
                <span>Fare &amp; Bay Info</span>
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Passing Corridor Note if active route is passing */}
      {activeComposite?.route.passing_corridor_note && (
        <div className="p-3 rounded-2xl bg-amber-50 border border-amber-200 text-xs font-semibold text-amber-950 flex items-start gap-2">
          <GitBranch className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
          <span>
            {activeComposite.route.passing_corridor_note} Approaching units may arrive with onboard
            passengers already seated before reaching Bauan Plaza &amp; San Pascual.
          </span>
        </div>
      )}

      {/* VIEW MODE B: Live Interactive Google Map (Synced to Active Bay) */}
      {viewMode === 'map' && (
        <div className="space-y-4">
          <TerminalInteractiveMap
            onOpenDrawer={(composite) => setSelectedDrawerComposite(composite)}
            onOpenReport={(routeId) => setActiveReportRouteId(routeId)}
          />
          <TrafficHotspotsPanel />
        </div>
      )}

      {/* 2. APPROACHING VEHICLES, PLATE NUMBERS & OCCUPANCY STATUS IN ONE PLACE */}
      {activeComposite && (
        <section
          aria-label="Approaching Vehicles and Occupancy Status"
          className="space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 px-0.5">
            <div className="flex items-center gap-2">
              <Bus className="w-4 h-4 text-cyan-700 shrink-0" />
              <h3 className="text-sm sm:text-base font-black text-slate-900">
                Approaching &amp; Boarding Vehicles — Bay {activeBayNumber}
              </h3>
            </div>
            <span className="text-xs font-semibold text-slate-500">
              {activeBayVehicles.length} vehicle{activeBayVehicles.length === 1 ? '' : 's'} tracked ·{' '}
              {activeComposite.confidenceScore.text}
            </span>
          </div>

          {/* Closest Approaching / Passing Jeepney Quick-Select Spotlight */}
          {closestJeepney && activeRide?.queue_id !== closestJeepney.queueEntry.queue_id && (
            <div className="rounded-2xl bg-cyan-50/90 border border-cyan-200 p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="inline-flex items-center gap-1 font-black uppercase tracking-wide text-cyan-800">
                    <Compass className="w-3.5 h-3.5 text-cyan-700 shrink-0" />
                    Closest to your location
                  </span>
                  <span className="text-cyan-400" aria-hidden="true">
                    ·
                  </span>
                  <span className="text-cyan-900 font-semibold truncate">
                    {locationLabel}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-lg bg-slate-900 text-white font-mono tabular-nums font-black text-xs tracking-wider">
                    {closestJeepney.vehicle?.plate_number || 'DXA-0000'}
                  </span>
                  <span className="text-xs sm:text-sm font-extrabold text-cyan-950">
                    {closestJeepney.vehicle?.body_number?.split('(')[0]?.trim() ||
                      closestJeepney.route.route_code}
                  </span>
                  <span className="text-cyan-400" aria-hidden="true">
                    ·
                  </span>
                  <span className="text-xs font-bold text-cyan-900">
                    Bay {closestJeepney.queueEntry.bay_number} ({closestJeepney.route.route_code})
                  </span>
                  <OccupancyBadge
                    status={closestJeepney.queueEntry.current_occupancy_status}
                    size="sm"
                    labelMode="luwag"
                  />
                </div>

                <p className="text-[11px] text-cyan-900/90 font-medium">
                  {closestJeepney.queueEntry.dispatch_status === 'Active_Boarding'
                    ? 'Boarding now at terminal'
                    : `Arrives in ~${closestJeepney.etaToUserMinutes}m`}{' '}
                  ·{' '}
                  {closestJeepney.distanceMeters < 1000
                    ? `${closestJeepney.distanceMeters}m away`
                    : `${(closestJeepney.distanceMeters / 1000).toFixed(1)} km away`}
                  {' · '}Near {closestJeepney.nearestUserStopName}
                </p>

                {closestBoardError && (
                  <p className="text-[11px] font-semibold text-amber-900 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5 mt-1">
                    {closestBoardError}
                  </p>
                )}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {closestJeepney.route.route_id !== activeComposite.route.route_id && (
                  <button
                    type="button"
                    onClick={() => {
                      playChime('click');
                      setSelectedRouteId(closestJeepney.route.route_id);
                      setSelectedMapBay(closestJeepney.queueEntry.bay_number);
                    }}
                    className="min-h-[44px] px-3 py-2 rounded-xl bg-white hover:bg-cyan-100 text-cyan-900 border border-cyan-200 text-xs font-bold cursor-pointer transition whitespace-nowrap"
                  >
                    Bay {closestJeepney.queueEntry.bay_number}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    const res = boardVehicle(closestJeepney.queueEntry.queue_id);
                    if (!res.success) {
                      setClosestBoardError(res.message);
                      setTimeout(() => setClosestBoardError(null), 4200);
                    } else {
                      setClosestBoardError(null);
                      setSelectedRouteId(closestJeepney.route.route_id);
                      setSelectedMapBay(closestJeepney.queueEntry.bay_number);
                    }
                  }}
                  className="flex-1 sm:flex-initial min-h-[44px] px-4 py-2 rounded-xl bg-cyan-700 hover:bg-cyan-800 text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer transition shadow-xs whitespace-nowrap"
                >
                  <ArrowUpRight className="w-4 h-4 shrink-0" />
                  <span>{activeRide ? 'Switch & Board' : 'Board This Jeepney'}</span>
                </button>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
            {activeBayVehicles.map(({ queueEntry, vehicle }, idx) => {
              const matchInfo = matchByQueueId[queueEntry.queue_id];
              return (
                <ApproachingVehicleCard
                  key={queueEntry.queue_id}
                  queueEntry={queueEntry}
                  vehicle={vehicle}
                  route={activeComposite.route}
                  queueOrder={idx + 1}
                  currentTimeMs={currentTimeMs}
                  updatedAgoText={activeComposite.confidenceScore.updatedAgoText}
                  confidenceInfo={
                    queueEntry.dispatch_status === 'Active_Boarding'
                      ? activeComposite.confidenceScore
                      : undefined
                  }
                  isClosest={Boolean(matchInfo?.isClosestInDirection)}
                  distanceToUserMeters={matchInfo?.distanceMeters}
                  etaToUserMinutes={matchInfo?.etaToUserMinutes}
                  onOpenExactReport={(routeId) => {
                    setActiveReportQueueId(null);
                    setActiveReportRouteId(routeId);
                  }}
                />
              );
            })}
          </div>
        </section>
      )}

      {/* 3. YOUR LOCATION (ETA ORIGIN) + ROUTE STOPS FOR ACTIVE BAY */}
      {viewMode === 'list' && activeComposite && (
        <section aria-label="Route Stops and Expected Arrival" className="space-y-3">
          {/* Location & Optional Commuter Profile Strip */}
          <div className="bg-cyan-50/90 border border-cyan-200 rounded-2xl p-3 sm:p-4 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-xl bg-cyan-700 text-white flex items-center justify-center shrink-0">
                  <MapPin className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-[11px] font-bold text-cyan-800 leading-none">
                    Expected Arrival (ETA) From Your Location
                  </p>
                  <p className="text-xs sm:text-sm font-extrabold text-cyan-950 truncate mt-1">
                    {locationLabel}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  playChime('click');
                  requestLiveGps();
                }}
                disabled={isLocatingGps}
                className={`px-3.5 py-2 min-h-[44px] rounded-xl text-xs font-extrabold flex items-center gap-1.5 transition cursor-pointer shrink-0 ${
                  locationSource === 'gps'
                    ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                    : 'bg-cyan-700 hover:bg-cyan-800 text-white'
                } disabled:opacity-60`}
              >
                {isLocatingGps ? (
                  <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                ) : (
                  <LocateFixed className="w-4 h-4 shrink-0" />
                )}
                <span>
                  {isLocatingGps
                    ? 'Locating...'
                    : locationSource === 'gps'
                    ? 'GPS Active'
                    : 'Use Live GPS'}
                </span>
              </button>
            </div>

            {gpsError && (
              <p className="text-xs font-semibold text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">
                {gpsError}
              </p>
            )}

            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pt-0.5">
              <span className="text-[11px] font-bold text-cyan-800 whitespace-nowrap shrink-0">
                Quick Origin:
              </span>
              {CORRIDOR_LOCATION_PRESETS.slice(0, 6)
                .filter((p): p is NonNullable<typeof p> => Boolean(p))
                .map((preset) => {
                const isCurrent =
                  locationSource !== 'gps' &&
                  Math.abs(userLatLong.lat - preset.lat) < 0.0008 &&
                  Math.abs(userLatLong.lng - preset.lng) < 0.0008;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => {
                      playChime('click');
                      setPresetLocation(preset.lat, preset.lng, preset.label);
                    }}
                    className={`px-2.5 py-1.5 min-h-[34px] rounded-lg text-[11px] font-bold border transition whitespace-nowrap cursor-pointer ${
                      isCurrent
                        ? 'bg-cyan-700 text-white border-cyan-700'
                        : 'bg-white text-cyan-950 border-cyan-200 hover:bg-cyan-100'
                    }`}
                  >
                    {preset.shortLabel}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Ordered Route Stops & Expected Arrival List */}
          {orderedStops.length > 0 && (
            <div className="bg-white rounded-2xl border border-slate-200 p-3.5 sm:p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-black text-slate-900">
                    Ordered Corridor Stops · {activeComposite.route.route_code} (Bay {activeBayNumber})
                  </h3>
                  <p className="text-xs text-slate-500">
                    {activeTerminal.terminal_id === 'term-bauan-pob'
                      ? 'Outbound: Bauan ➔ San Pascual ➔ Batangas City'
                      : 'Return: Batangas City ➔ San Pascual ➔ Bauan'}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    playChime('click');
                    setSelectedMapBay(activeBayNumber);
                    setViewMode('map');
                  }}
                  className="min-h-[40px] px-3 py-1.5 rounded-xl bg-cyan-50 hover:bg-cyan-100 text-cyan-900 border border-cyan-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer transition"
                >
                  <MapIcon className="w-3.5 h-3.5 text-cyan-700 shrink-0" />
                  <span>View on Map</span>
                </button>
              </div>

              <div className="divide-y divide-slate-100">
                {orderedStops.map((stop) => {
                  const eta = calculateStopEta(
                    userLatLong,
                    { lat: stop.lat, lng: stop.lng },
                    activeComposite.route.vehicle_type,
                    currentTimeMs,
                    trafficEtaMultiplier
                  );
                  const matchingPreset = CORRIDOR_LOCATION_PRESETS.find(
                    (p) =>
                      Math.abs(p.lat - stop.lat) < 0.002 && Math.abs(p.lng - stop.lng) < 0.002
                  );
                  const stopFavId = matchingPreset?.id || `stop-${stop.order}`;
                  const isFavStop =
                    authSession?.role === 'Commuter' && favoriteStopIds.includes(stopFavId);

                  return (
                    <div
                      key={stop.order}
                      className={`py-2.5 flex items-center justify-between gap-2.5 ${
                        stop.is_transfer_hub ? 'bg-amber-50/70 -mx-2 px-2 rounded-xl' : ''
                      }`}
                    >
                      <div className="flex items-start gap-2.5 min-w-0">
                        <span
                          className={`w-6 h-6 rounded-full text-[11px] font-black flex items-center justify-center shrink-0 mt-0.5 ${
                            stop.is_transfer_hub
                              ? 'bg-amber-500 text-slate-950'
                              : stop.is_origin_terminal
                              ? 'bg-cyan-700 text-white'
                              : 'bg-slate-100 text-slate-700'
                          }`}
                        >
                          {stop.order}
                        </span>
                        <div className="min-w-0">
                          <p className="text-xs sm:text-sm font-bold text-slate-900 leading-snug">
                            {stop.name}
                          </p>
                          {stop.subtitle && (
                            <p className="text-[11px] text-slate-500 leading-snug">
                              {stop.subtitle}
                            </p>
                          )}
                          {stop.is_transfer_hub && (
                            <p className="text-[11px] font-semibold text-amber-900 mt-1 flex items-start gap-1">
                              <ArrowLeftRight className="w-3.5 h-3.5 text-amber-700 shrink-0 mt-0.5" />
                              <span>
                                {stop.transfer_note ||
                                  'Alight & cross here for jeepneys to Batangas Grand Central Terminal.'}
                              </span>
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <div className="flex flex-col items-end gap-0.5">
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg font-mono tabular-nums text-[11px] font-extrabold whitespace-nowrap ${
                              eta.isAtStop
                                ? 'bg-emerald-100 text-emerald-900'
                                : eta.trafficStatusLabel === 'Slower than usual'
                                ? 'bg-red-50 text-red-900 border border-red-200'
                                : 'bg-cyan-50 text-cyan-900 border border-cyan-200'
                            }`}
                          >
                            <Clock className="w-3 h-3 shrink-0" />
                            <span>{eta.isAtStop ? 'Here' : `ETA ${eta.durationLabel}`}</span>
                          </span>
                          {!eta.isAtStop && (
                            <span
                              className={`text-[9px] font-extrabold ${
                                eta.trafficStatusLabel === 'Slower than usual'
                                  ? 'text-red-700'
                                  : 'text-emerald-700'
                              }`}
                            >
                              {eta.trafficStatusLabel}
                            </span>
                          )}
                        </div>

                        <button
                          type="button"
                          onClick={() => toggleFavoriteStop(stopFavId)}
                          aria-label={
                            isFavStop ? `Remove ${stop.name} from favorites` : `Save ${stop.name}`
                          }
                          className={`min-w-[40px] min-h-[40px] rounded-xl border flex items-center justify-center transition cursor-pointer ${
                            isFavStop
                              ? 'bg-amber-50 border-amber-300 text-amber-500'
                              : 'bg-white border-slate-200 text-slate-400 hover:text-amber-500'
                          }`}
                        >
                          <Star className={`w-3.5 h-3.5 ${isFavStop ? 'fill-amber-400' : ''}`} />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Traffic & Congestion Hotspots Panel (Ranked List, Best Time to Leave & Hourly Chart) */}
          <TrafficHotspotsPanel />

          {/* Optional Commuter Profile / Saved Favorites Strip */}
          {authSession?.role === 'Commuter' ? (
            <div className="bg-white border border-cyan-200 rounded-2xl p-3 flex flex-wrap items-center justify-between gap-2 shadow-xs">
              <div className="flex items-center gap-2 min-w-0">
                <div className="w-8 h-8 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
                  <UserCheck className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-black text-cyan-950 truncate">
                    {authSession.fullName} · Commuter Profile
                  </p>
                  <p className="text-[11px] text-slate-500">
                    {favoriteRouteIds.length} saved route{favoriteRouteIds.length === 1 ? '' : 's'} ·{' '}
                    {favoriteStopIds.length} favorite stop{favoriteStopIds.length === 1 ? '' : 's'}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {CORRIDOR_LOCATION_PRESETS.filter((p) => favoriteStopIds.includes(p.id)).map(
                  (favStop) => (
                    <button
                      key={favStop.id}
                      type="button"
                      onClick={() => {
                        setPresetLocation(favStop.lat, favStop.lng, favStop.label);
                        playChime('click');
                      }}
                      className="px-2.5 py-1.5 min-h-[38px] rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-950 border border-amber-300 text-xs font-bold flex items-center gap-1 cursor-pointer transition"
                    >
                      <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-400 shrink-0" />
                      <span>{favStop.shortLabel}</span>
                    </button>
                  )
                )}
              </div>
            </div>
          ) : (
            <div className="bg-white border border-slate-200 rounded-2xl px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs shadow-xs">
              <span className="text-xs text-slate-600 font-medium">
                Browsing live <strong className="text-cyan-900">BW Line</strong> bays &amp; seat
                reports as Guest. Sign in optionally to save favorite routes &amp; stops.
              </span>
              <button
                type="button"
                onClick={() => openLoginModal('Commuter')}
                className="px-3 py-2 min-h-[40px] rounded-xl bg-cyan-50 hover:bg-cyan-100 text-cyan-950 border border-cyan-200 text-xs font-extrabold flex items-center gap-1.5 cursor-pointer shrink-0 transition"
              >
                <LogIn className="w-3.5 h-3.5 text-cyan-700 shrink-0" />
                <span>Commuter Sign In</span>
              </button>
            </div>
          )}

          {/* Active Route / Terminal Promo Card */}
          {activeRouteAd && <HyperlocalAdCard ad={activeRouteAd} />}

          {/* Merchant Partner & Perks Wallet Strip */}
          <div className="p-3.5 sm:p-4 rounded-2xl bg-gradient-to-r from-cyan-800 via-cyan-700 to-cyan-900 text-white border border-cyan-600/60 shadow-xs space-y-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="h-9 w-9 rounded-xl bg-cyan-600 text-white flex items-center justify-center shrink-0 border border-cyan-400/40">
                <Store className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h4 className="font-extrabold text-xs sm:text-sm text-white">
                  Store Perks Along West (BW) Line · Free Partner Listing
                </h4>
                <p className="text-[11px] text-cyan-100">
                  {activeTerminal.name} ·{' '}
                  {isInsideTerminalGeofence
                    ? 'In Terminal (<200m)'
                    : `${distanceToTerminalMeters}m away`}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  playChime('click');
                  setShowAddMerchantModal(true);
                }}
                className="flex-1 sm:flex-initial px-4 py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-bold transition flex items-center justify-center gap-1.5 border border-cyan-400/40 cursor-pointer whitespace-nowrap min-h-[44px]"
              >
                <Plus className="w-4 h-4 text-white shrink-0" />
                <span>Add Store Voucher</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  playChime('click');
                  setShowClaimedWallet(true);
                }}
                className="px-4 py-2.5 rounded-xl bg-cyan-950/70 hover:bg-cyan-950 text-amber-300 border border-cyan-500/40 text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap min-h-[44px]"
              >
                <Ticket className="w-4 h-4 shrink-0" />
                <span>
                  {claimedVouchers.length > 0
                    ? `Saved Perks (${claimedVouchers.length})`
                    : 'Perks Wallet'}
                </span>
              </button>
            </div>
          </div>
        </section>
      )}

      {/* Modals */}
      {activeReportRouteId && (
        <CrowdsourceReportModal
          routeId={activeReportRouteId}
          queueId={activeReportQueueId || undefined}
          onClose={() => {
            setActiveReportRouteId(null);
            setActiveReportQueueId(null);
          }}
        />
      )}

      {selectedDrawerComposite && (
        <RouteDrawerModal
          composite={selectedDrawerComposite}
          onClose={() => setSelectedDrawerComposite(null)}
          onOpenReport={(id) => {
            setSelectedDrawerComposite(null);
            setActiveReportRouteId(id);
          }}
        />
      )}

      {showAddMerchantModal && (
        <AddMerchantVoucherModal onClose={() => setShowAddMerchantModal(false)} />
      )}

      {showClaimedWallet && (
        <ClaimedVouchersWalletModal onClose={() => setShowClaimedWallet(false)} />
      )}

      {redeemVoucher && (
        <VoucherRedeemModal voucher={redeemVoucher} onClose={() => setRedeemVoucher(null)} />
      )}
    </div>
  );
};

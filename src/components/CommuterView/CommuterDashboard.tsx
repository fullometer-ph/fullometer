import React, { useState, useMemo, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import { RouteQueueComposite, Ad_Campaign, OccupancyStatus } from '../../types';
import { ApproachingVehicleCard } from './ApproachingVehicleCard';
import { ActiveRidePanel } from './ActiveRidePanel';
import { RouteDrawerModal } from './RouteDrawerModal';
import { CrowdsourceReportModal } from './CrowdsourceReportModal';
import { HyperlocalAdCard } from './HyperlocalAdCard';
import { TerminalInteractiveMap } from './TerminalInteractiveMap';
import { MobileBottomNav } from './MobileBottomNav';
import { AddMerchantVoucherModal } from '../Common/AddMerchantVoucherModal';
import { VoucherRedeemModal } from '../Common/VoucherRedeemModal';
import { ClaimedVouchersWalletModal } from '../Common/ClaimedVouchersWalletModal';
import { TrafficHotspotsPanel } from '../Common/TrafficHotspotsPanel';
import { OccupancyBadge } from '../Common/OccupancyBadge';
import { calculateStopEta, CORRIDOR_LOCATION_PRESETS } from '../../utils/etaCalculator';
import { rankApproachingVehicles } from '../../utils/rideMatching';
import { getCommuterCopy } from '../../utils/i18n';
import {
  MapPin,
  Store,
  Ticket,
  LayoutList,
  Map as MapIcon,
  LocateFixed,
  Loader2,
  Clock,
  Star,
  Info,
  X,
  Search,
  MessageSquarePlus,
  RefreshCw,
} from 'lucide-react';

const STATUS_DOT_META: Record<
  OccupancyStatus,
  { label: string; dotClass: string; textClass: string }
> = {
  Maluwag: {
    label: 'Maluwag',
    dotClass: 'bg-[#16A34A]',
    textClass: 'text-[#166534]',
  },
  Kalahati: {
    label: 'Kalahati',
    dotClass: 'bg-[#F5B53D]',
    textClass: 'text-[#92400E]',
  },
  Puno: {
    label: 'Puno',
    dotClass: 'bg-[#E5533D]',
    textClass: 'text-[#991B1B]',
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
    gpsError,
    isLocatingGps,
    currentTimeMs,
    requestLiveGps,
    setPresetLocation,
    claimedVouchers,
    commuterTab,
    setCommuterTab,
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
    activeRide,
    rideReleaseNotice,
    dismissRideReleaseNotice,
    isHydratingRoutes,
    searchQuery,
    setSearchQuery,
    isSearchSheetOpen,
    setIsSearchSheetOpen,
    isQuickReportSheetOpen,
    setIsQuickReportSheetOpen,
    triggerHaptic,
    submitOccupancyReport,
    language,
  } = useApp();

  const t = getCommuterCopy(language);

  const [selectedRouteId, setSelectedRouteId] = useState<string>(
    () => routeComposites[0]?.route.route_id || ''
  );
  const [showAllApproaching, setShowAllApproaching] = useState(false);
  const [activeReportRouteId, setActiveReportRouteId] = useState<string | null>(null);
  const [activeReportQueueId, setActiveReportQueueId] = useState<string | null>(null);
  const [selectedDrawerComposite, setSelectedDrawerComposite] =
    useState<RouteQueueComposite | null>(null);
  const [showAddMerchantModal, setShowAddMerchantModal] = useState(false);
  const [showClaimedWallet, setShowClaimedWallet] = useState(false);
  const [redeemVoucher, setRedeemVoucher] = useState<Ad_Campaign | null>(null);
  const [quickSheetRouteId, setQuickSheetRouteId] = useState<string>('');
  const [quickSheetFeedback, setQuickSheetFeedback] = useState<{ text: string; isError: boolean } | null>(null);

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filteredRouteComposites = useMemo(() => {
    if (!normalizedQuery) return routeComposites;
    return routeComposites.filter((comp) => {
      const routeText = `${comp.route.route_code || ''} ${comp.route.route_name} ${comp.route.destination_name}`.toLowerCase();
      if (routeText.includes(normalizedQuery)) return true;
      const stopMatch = comp.route.stops?.some(
        (s) =>
          s.name.toLowerCase().includes(normalizedQuery) ||
          (s.subtitle || '').toLowerCase().includes(normalizedQuery)
      );
      if (stopMatch) return true;
      const routeVehicleIds = new Set(
        queues.filter((q) => q.route_id === comp.route.route_id).map((q) => q.vehicle_id)
      );
      const plateMatch = vehicles.some(
        (v) =>
          routeVehicleIds.has(v.vehicle_id) &&
          (v.plate_number.toLowerCase().includes(normalizedQuery) ||
            v.body_number.toLowerCase().includes(normalizedQuery))
      );
      return plateMatch;
    });
  }, [routeComposites, normalizedQuery, queues, vehicles]);

  useEffect(() => {
    const pool = filteredRouteComposites.length > 0 ? filteredRouteComposites : routeComposites;
    const exists = pool.some((c) => c.route.route_id === selectedRouteId);
    if (!exists && pool.length > 0) {
      const first = pool[0];
      setSelectedRouteId(first.route.route_id);
      setSelectedMapBay(first.activeQueue?.bay_number || 1);
    }
  }, [filteredRouteComposites, routeComposites, selectedRouteId, setSelectedMapBay]);

  const activeComposite = useMemo(() => {
    const pool = filteredRouteComposites.length > 0 ? filteredRouteComposites : routeComposites;
    return pool.find((c) => c.route.route_id === selectedRouteId) || pool[0];
  }, [filteredRouteComposites, routeComposites, selectedRouteId]);

  useEffect(() => {
    if (activeComposite && !quickSheetRouteId) {
      setQuickSheetRouteId(activeComposite.route.route_id);
    }
  }, [activeComposite, quickSheetRouteId]);

  const activeBayNumber = activeComposite?.activeQueue?.bay_number || 1;

  const handleSelectRouteBay = (comp: RouteQueueComposite) => {
    triggerHaptic(10);
    playChime('click');
    setSelectedRouteId(comp.route.route_id);
    setQuickSheetRouteId(comp.route.route_id);
    setSelectedMapBay(comp.activeQueue?.bay_number || 1);
    setShowAllApproaching(false);
  };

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
    favoriteRouteIds.includes(activeComposite.route.route_id);

  const orderedStops = activeComposite?.route.stops || [];

  const { matchByQueueId } = useMemo(
    () =>
      rankApproachingVehicles({
        userLatLong,
        routes,
        queues,
        vehicles,
        trafficEtaMultiplier,
      }),
    [userLatLong, routes, queues, vehicles, trafficEtaMultiplier]
  );

  const allTerminalStops = useMemo(() => {
    const items: Array<{
      key: string;
      stop: NonNullable<typeof orderedStops>[number];
      route: RouteQueueComposite['route'];
    }> = [];
    const seen = new Set<string>();
    routeComposites.forEach((comp) => {
      (comp.route.stops || []).forEach((s) => {
        const stopKey = `${comp.route.route_id}-stop-${s.order}`;
        if (!seen.has(stopKey)) {
          seen.add(stopKey);
          items.push({ key: stopKey, stop: s, route: comp.route });
        }
      });
    });
    return items;
  }, [routeComposites]);

  const terminalShortName = activeTerminal.name
    .replace(' Municipal Terminal', '')
    .replace(' Central Terminal', ' Terminal');

  const visibleVehicles = showAllApproaching
    ? activeBayVehicles
    : activeBayVehicles.slice(0, 2);

  // Loading Skeleton
  if (isHydratingRoutes) {
    return (
      <div className="space-y-4 pb-20 sm:pb-8" aria-busy="true" aria-label="Loading rides">
        <div className="rounded-2xl bg-white border border-[#E3EEF1] p-4 space-y-3 animate-pulse">
          <div className="h-5 w-48 rounded-lg bg-[#E3EEF1]" />
          <div className="h-24 rounded-xl bg-[#F6FAFB]" />
          <div className="h-11 rounded-xl bg-[#E3EEF1]" />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 animate-pulse">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-24 rounded-2xl bg-white border border-[#E3EEF1]" />
          ))}
        </div>
      </div>
    );
  }

  const showFavoritesOnly = commuterTab === 'favorites';
  const showHotspotsFocused = commuterTab === 'hotspots';

  return (
    <div className="space-y-4 sm:space-y-5 pb-20 sm:pb-8">
      {/* Guest Open Access Notice + Terminal/View Switcher (Desktop) */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[13px] text-[#3F5F6B]">
        {!authSession ? (
          <p className="flex flex-wrap items-center gap-1.5">
            <span>{t.guestBanner}</span>
            <button
              type="button"
              onClick={() => openLoginModal('Commuter')}
              className="font-semibold text-[#0A5A70] hover:underline cursor-pointer"
            >
              Sign In
            </button>
          </p>
        ) : (
          <p className="font-medium text-[#0B3C4C]">
            Signed in as <span className="font-semibold">{authSession.fullName}</span>
          </p>
        )}

        {/* Tablet/Desktop View Switcher + Vouchers */}
        <div className="hidden sm:flex items-center gap-2 shrink-0">
          {claimedVouchers.length > 0 && (
            <button
              type="button"
              onClick={() => setShowClaimedWallet(true)}
              className="min-h-[40px] px-3 rounded-xl border border-[#E3EEF1] bg-white hover:border-[#0A5A70] text-[13px] font-medium text-[#0B3C4C] inline-flex items-center gap-1.5 cursor-pointer transition"
            >
              <Ticket className="w-4 h-4 text-[#0A5A70]" aria-hidden="true" />
              <span>Vouchers ({claimedVouchers.length})</span>
            </button>
          )}

          <div
            role="group"
            aria-label="View mode"
            className="inline-flex items-center bg-white border border-[#E3EEF1] rounded-xl p-1"
          >
            <button
              type="button"
              onClick={() => {
                playChime('click');
                setViewMode('list');
              }}
              className={`min-h-[36px] px-3 rounded-lg text-[13px] font-semibold inline-flex items-center gap-1.5 cursor-pointer transition ${
                viewMode === 'list' ? 'bg-[#0A5A70] text-white' : 'text-[#3F5F6B] hover:text-[#0B3C4C]'
              }`}
            >
              <LayoutList className="w-4 h-4" aria-hidden="true" />
              <span>Rides</span>
            </button>
            <button
              type="button"
              onClick={() => {
                playChime('click');
                setViewMode('map');
              }}
              className={`min-h-[36px] px-3 rounded-lg text-[13px] font-semibold inline-flex items-center gap-1.5 cursor-pointer transition ${
                viewMode === 'map' ? 'bg-[#0A5A70] text-white' : 'text-[#3F5F6B] hover:text-[#0B3C4C]'
              }`}
            >
              <MapIcon className="w-4 h-4" aria-hidden="true" />
              <span>Map</span>
            </button>
          </div>
        </div>
      </div>

      {/* Auto-release notice if active ride ended */}
      {rideReleaseNotice && (
        <div className="rounded-2xl bg-[#FEF7E6] border border-[#FDE68A] px-4 py-3 text-[13px] font-medium text-[#92400E] flex items-center justify-between gap-2">
          <span>{rideReleaseNotice}</span>
          <button
            type="button"
            onClick={dismissRideReleaseNotice}
            aria-label="Dismiss notice"
            className="min-w-[36px] min-h-[36px] rounded-lg hover:bg-black/5 flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Active Ride Panel */}
      {activeRide && (
        <ActiveRidePanel
          onOpenExactRideReport={(qId) => {
            setActiveReportQueueId(qId);
            setActiveReportRouteId(activeRide.route_id);
          }}
        />
      )}

      {/* MOBILE TAB: FAVORITES */}
      {showFavoritesOnly ? (
        <section className="space-y-4">
          <div className="bg-white rounded-2xl border border-[#E3EEF1] p-4 sm:p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h1 className="text-[20px] font-semibold text-[#0B3C4C]">{t.favoritesTitle}</h1>
              {claimedVouchers.length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowClaimedWallet(true)}
                  className="min-h-[44px] px-3 rounded-xl border border-[#0A5A70] text-[#0A5A70] text-[13px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Ticket className="w-4 h-4" aria-hidden="true" />
                  <span>Vouchers ({claimedVouchers.length})</span>
                </button>
              )}
            </div>

            {favoriteRouteIds.length === 0 && favoriteStopIds.length === 0 ? (
              <div className="p-6 text-center rounded-2xl bg-[#F6FAFB] border border-[#E3EEF1] space-y-2">
                <Star className="w-7 h-7 text-[#3F5F6B] mx-auto" aria-hidden="true" />
                <p className="text-[15px] text-[#3F5F6B]">{t.favoritesEmpty}</p>
                <button
                  type="button"
                  onClick={() => setCommuterTab('rides')}
                  className="min-h-[44px] px-4 rounded-xl border border-[#0A5A70] text-[#0A5A70] text-[14px] font-semibold cursor-pointer hover:bg-[#EAF6F8] transition"
                >
                  Browse rides
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                {favoriteRouteIds.length > 0 && (
                  <div className="space-y-2">
                    <h2 className="text-[14px] font-semibold text-[#3F5F6B]">Saved routes</h2>
                    <div className="space-y-2">
                      {routeComposites
                        .filter((c) => favoriteRouteIds.includes(c.route.route_id))
                        .map((comp) => (
                          <div
                            key={comp.route.route_id}
                            className="p-3.5 rounded-xl border border-[#E3EEF1] bg-[#F6FAFB] flex items-center justify-between gap-3"
                          >
                            <button
                              type="button"
                              onClick={() => {
                                handleSelectRouteBay(comp);
                                setCommuterTab('rides');
                              }}
                              className="text-left min-w-0 flex-1 cursor-pointer"
                            >
                              <p className="text-[15px] font-semibold text-[#0B3C4C] truncate">
                                {comp.route.route_code}: {getBayShortName(comp)}
                              </p>
                              <p className="text-[13px] text-[#3F5F6B] tabular-nums">
                                Fare ₱{comp.route.base_fare} · ~{comp.route.estimated_transit_minutes} min
                              </p>
                            </button>
                            <div className="flex items-center gap-2 shrink-0">
                              <OccupancyBadge
                                status={comp.activeQueue?.current_occupancy_status || 'Maluwag'}
                                size="sm"
                              />
                              <button
                                type="button"
                                onClick={() => toggleFavoriteRoute(comp.route.route_id)}
                                aria-label="Remove route from favorites"
                                className="min-w-[44px] min-h-[44px] rounded-xl border border-[#E3EEF1] bg-white flex items-center justify-center cursor-pointer"
                              >
                                <Star className="w-4 h-4 fill-[#F5B53D] text-[#92400E]" />
                              </button>
                            </div>
                          </div>
                        ))}
                    </div>
                  </div>
                )}

                {favoriteStopIds.length > 0 && (
                  <div className="space-y-2">
                    <h2 className="text-[14px] font-semibold text-[#3F5F6B]">Saved stops</h2>
                    <div className="space-y-2">
                      {allTerminalStops
                        .filter((item) => favoriteStopIds.includes(item.key))
                        .map((item) => {
                          const eta = calculateStopEta(
                            userLatLong,
                            { lat: item.stop.lat, lng: item.stop.lng },
                            item.route.vehicle_type,
                            currentTimeMs,
                            trafficEtaMultiplier
                          );
                          return (
                            <div
                              key={item.key}
                              className="p-3.5 rounded-xl border border-[#E3EEF1] bg-[#F6FAFB] flex items-center justify-between gap-3"
                            >
                              <div className="min-w-0">
                                <p className="text-[15px] font-semibold text-[#0B3C4C] truncate">
                                  {item.stop.name}
                                </p>
                                <p className="text-[13px] text-[#3F5F6B] tabular-nums">
                                  {eta.isAtStop
                                    ? t.atThisStop
                                    : `${t.jeepArrivesIn} ~${eta.etaMinutes} min`}
                                </p>
                              </div>
                              <button
                                type="button"
                                onClick={() => toggleFavoriteStop(item.key)}
                                aria-label="Remove stop from favorites"
                                className="min-w-[44px] min-h-[44px] rounded-xl border border-[#E3EEF1] bg-white flex items-center justify-center cursor-pointer shrink-0"
                              >
                                <Star className="w-4 h-4 fill-[#F5B53D] text-[#92400E]" />
                              </button>
                            </div>
                          );
                        })}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </section>
      ) : showHotspotsFocused ? (
        /* MOBILE TAB: HOTSPOTS */
        <section className="space-y-4">
          <TrafficHotspotsPanel initialExpanded />
        </section>
      ) : viewMode === 'map' ? (
        /* INTERACTIVE MAP VIEW */
        <section className="space-y-4">
          <div className="bg-white rounded-2xl border border-[#E3EEF1] p-3.5 sm:p-4 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar max-w-full">
              {routeComposites.map((comp) => {
                const bay = comp.activeQueue?.bay_number || 1;
                const isSel = activeComposite?.route.route_id === comp.route.route_id;
                return (
                  <button
                    key={comp.route.route_id}
                    type="button"
                    onClick={() => handleSelectRouteBay(comp)}
                    className={`min-h-[40px] px-3 rounded-xl text-[13px] font-semibold whitespace-nowrap border transition cursor-pointer shrink-0 ${
                      isSel
                        ? 'bg-[#0A5A70] text-white border-[#0A5A70]'
                        : 'bg-[#F6FAFB] text-[#0B3C4C] border-[#E3EEF1] hover:border-[#0A5A70]'
                    }`}
                  >
                    Bay {bay} · {comp.route.route_code || getBayShortName(comp)}
                  </button>
                );
              })}
            </div>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className="hidden sm:inline-flex min-h-[40px] px-3 rounded-xl border border-[#0A5A70] text-[#0A5A70] text-[13px] font-semibold items-center gap-1.5 cursor-pointer"
            >
              <LayoutList className="w-4 h-4" aria-hidden="true" />
              <span>Back to rides</span>
            </button>
          </div>

          <TerminalInteractiveMap
            onOpenReportModal={(rId) => setActiveReportRouteId(rId)}
            onOpenDetailsModal={(comp) => setSelectedDrawerComposite(comp)}
          />
        </section>
      ) : (
        /* COMMUTER HOME / RIDES VIEW (ABOVE THE FOLD FIRST) */
        <>
          {/* 1. NEXT RIDES FROM [TERMINAL] — Immediate Above-the-Fold Priority */}
          <section aria-labelledby="next-rides-heading" className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h1
                  id="next-rides-heading"
                  className="text-[20px] sm:text-[24px] font-semibold text-[#0B3C4C] leading-tight"
                >
                  {t.nextRidesFrom} {terminalShortName}
                </h1>
                {activeComposite && (
                  <p className="text-[14px] text-[#3F5F6B] mt-0.5">
                    {activeComposite.route.route_code} · Bay {activeBayNumber} — {getBayShortName(activeComposite)}
                  </p>
                )}
              </div>

              {/* THE ONE PRIMARY FILLED BUTTON ON COMMUTER HOME */}
              <button
                type="button"
                onClick={() => {
                  triggerHaptic(12);
                  playChime('click');
                  if (activeComposite) {
                    setQuickSheetRouteId(activeComposite.route.route_id);
                  }
                  setIsQuickReportSheetOpen(true);
                }}
                className="w-full sm:w-auto min-h-[44px] px-5 rounded-xl bg-[#0A5A70] hover:bg-[#08485A] text-white text-[15px] font-semibold inline-flex items-center justify-center gap-2 transition cursor-pointer shadow-xs shrink-0"
              >
                <MessageSquarePlus className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{t.reportSeats}</span>
              </button>
            </div>

            {activeBayVehicles.length === 0 ? (
              <div className="rounded-2xl bg-white border border-[#E3EEF1] px-4 py-3.5 flex flex-wrap items-center justify-between gap-2 text-[14px]">
                <span className="text-[#3F5F6B]">
                  {t.noActiveReports} · {t.beFirstToReport}
                </span>
                <button
                  type="button"
                  onClick={() => activeComposite && setActiveReportRouteId(activeComposite.route.route_id)}
                  className="min-h-[40px] px-3.5 rounded-xl border border-[#0A5A70] text-[#0A5A70] text-[13px] font-semibold hover:bg-[#EAF6F8] transition cursor-pointer"
                >
                  {t.reportSeats}
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                  {visibleVehicles.map((item, idx) => {
                    const match = matchByQueueId[item.queueEntry.queue_id];
                    return (
                      <ApproachingVehicleCard
                        key={item.queueEntry.queue_id}
                        queueEntry={item.queueEntry}
                        vehicle={item.vehicle}
                        route={activeComposite!.route}
                        queueOrder={idx + 1}
                        currentTimeMs={currentTimeMs}
                        updatedAgoText={activeComposite!.confidenceScore.updatedAgoText}
                        confidenceInfo={idx === 0 ? activeComposite!.confidenceScore : undefined}
                        distanceToUserMeters={match?.distanceToUserMeters}
                        etaToUserMinutes={match?.etaToUserMinutes}
                        onOpenExactReport={(rId) => {
                          setActiveReportQueueId(null);
                          setActiveReportRouteId(rId);
                        }}
                      />
                    );
                  })}
                </div>

                {activeBayVehicles.length > 2 && (
                  <button
                    type="button"
                    onClick={() => setShowAllApproaching((s) => !s)}
                    className="min-h-[44px] px-4 rounded-xl border border-[#E3EEF1] bg-white hover:border-[#0A5A70] text-[14px] font-medium text-[#0A5A70] cursor-pointer transition"
                  >
                    {showAllApproaching
                      ? 'Show fewer rides'
                      : `See ${activeBayVehicles.length - 2} more in queue`}
                  </button>
                )}
              </div>
            )}
          </section>

          {/* 2. ROUTE & LOADING BAY CHIPS + SEARCH */}
          <section aria-label="Select route and loading bay" className="space-y-3 pt-1">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-[16px] font-semibold text-[#0B3C4C]">
                  Routes &amp; loading bays
                </h2>
                <div className="inline-flex items-center rounded-xl bg-white border border-[#E3EEF1] p-0.5">
                  {terminals.map((term) => {
                    const isActive = term.terminal_id === selectedTerminalId;
                    const shortLabel = term.terminal_id === 'term-bauan-pob' ? 'Bauan → City' : 'City → Bauan';
                    return (
                      <button
                        key={term.terminal_id}
                        type="button"
                        onClick={() => {
                          playChime('click');
                          setSelectedTerminalId(term.terminal_id);
                        }}
                        className={`min-h-[36px] px-2.5 rounded-lg text-[13px] font-medium transition cursor-pointer ${
                          isActive
                            ? 'bg-[#EAF6F8] text-[#0A5A70] font-semibold'
                            : 'text-[#3F5F6B] hover:text-[#0B3C4C]'
                        }`}
                      >
                        {shortLabel}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Search Input */}
              <div className="relative w-full sm:w-64">
                <Search className="w-4 h-4 text-[#3F5F6B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search route, stop, or plate"
                  aria-label="Search route, stop, or plate"
                  className="w-full min-h-[44px] pl-9 pr-8 rounded-xl bg-white border border-[#E3EEF1] text-[14px] text-[#0B3C4C] placeholder:text-[#3F5F6B]/70 focus:outline-none focus:border-[#0A5A70]"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label="Clear search"
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 min-w-[32px] min-h-[32px] rounded-lg flex items-center justify-center text-[#3F5F6B] hover:bg-[#F6FAFB] cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>

            {filteredRouteComposites.length === 0 ? (
              <div className="rounded-2xl bg-white border border-[#E3EEF1] p-4 flex flex-wrap items-center justify-between gap-3">
                <p className="text-[14px] text-[#3F5F6B]">
                  No routes matched &ldquo;{searchQuery}&rdquo;.
                </p>
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="min-h-[40px] px-3.5 rounded-xl border border-[#0A5A70] text-[#0A5A70] text-[13px] font-semibold cursor-pointer"
                >
                  Clear filter
                </button>
              </div>
            ) : (
              <div className="flex flex-nowrap overflow-x-auto snap-x snap-mandatory gap-3 pb-2 -mx-4 px-4 sm:grid sm:grid-cols-2 lg:grid-cols-4 sm:mx-0 sm:px-0 sm:overflow-visible sm:pb-0 no-scrollbar">
                {filteredRouteComposites.map((comp) => {
                  const bay = comp.activeQueue?.bay_number || 1;
                  const status: OccupancyStatus =
                    comp.activeQueue?.current_occupancy_status || 'Maluwag';
                  const isSelected = activeComposite?.route.route_id === comp.route.route_id;
                  const meta = STATUS_DOT_META[status];
                  const etaMins = comp.activeQueue
                    ? Math.max(
                        1,
                        Math.round(
                          (new Date(comp.activeQueue.estimated_dispatch_time).getTime() -
                            currentTimeMs) /
                            60000
                        )
                      )
                    : 8;

                  return (
                    <button
                      key={comp.route.route_id}
                      type="button"
                      onClick={() => handleSelectRouteBay(comp)}
                      aria-pressed={isSelected}
                      className={`shrink-0 w-[78%] sm:w-auto snap-start text-left rounded-2xl p-3.5 min-h-[96px] border transition cursor-pointer flex flex-col justify-between gap-2 ${
                        isSelected
                          ? 'bg-[#EAF6F8] border-[#0A5A70]'
                          : 'bg-white border-[#E3EEF1] hover:border-[#0A5A70]/50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[13px] font-semibold text-[#0A5A70]">
                          Bay {bay} · {comp.route.route_code || 'BW'}
                        </span>
                        <span className={`inline-flex items-center gap-1.5 text-[13px] font-semibold ${meta.textClass}`}>
                          <span className={`w-2 h-2 rounded-full ${meta.dotClass}`} aria-hidden="true" />
                          <span>{meta.label}</span>
                        </span>
                      </div>

                      <p className="text-[15px] font-semibold text-[#0B3C4C] leading-snug truncate">
                        {getBayShortName(comp)}
                      </p>

                      <div className="flex items-center justify-between text-[13px] text-[#3F5F6B] tabular-nums">
                        <span>~{etaMins} min</span>
                        <span>₱{comp.route.base_fare}</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </section>

          {/* 3. SLIM ROUTE SUMMARY HEADER (Replaces bulky dark gradient banner) */}
          {activeComposite && (
            <section className="bg-white rounded-2xl border border-[#E3EEF1] p-4 sm:p-5 space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 space-y-2">
                  <h2 className="text-[18px] sm:text-[20px] font-semibold text-[#0B3C4C] leading-snug">
                    {activeComposite.route.route_code}: {activeComposite.route.route_name}
                  </h2>

                  {/* 3 Compact Metric Chips */}
                  <div className="flex flex-wrap items-center gap-2 text-[13px] text-[#0B3C4C] tabular-nums">
                    <span className="px-2.5 py-1 rounded-lg bg-[#F6FAFB] border border-[#E3EEF1] font-medium">
                      Fare ₱{activeComposite.route.base_fare} (Disc. ₱{activeComposite.route.student_discount_fare})
                    </span>
                    <span className="px-2.5 py-1 rounded-lg bg-[#F6FAFB] border border-[#E3EEF1] font-medium">
                      ~{activeComposite.route.estimated_transit_minutes} min
                    </span>
                    <span className="px-2.5 py-1 rounded-lg bg-[#F6FAFB] border border-[#E3EEF1] font-medium">
                      {activeComposite.route.distance_km} km
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => toggleFavoriteRoute(activeComposite.route.route_id)}
                  aria-label={isRouteFavorited ? 'Remove favorite route' : 'Save favorite route'}
                  className={`min-w-[44px] min-h-[44px] rounded-xl border flex items-center justify-center transition cursor-pointer shrink-0 ${
                    isRouteFavorited
                      ? 'bg-[#FEF7E6] border-[#F5B53D] text-[#92400E]'
                      : 'bg-white border-[#E3EEF1] text-[#3F5F6B] hover:border-[#0A5A70]'
                  }`}
                >
                  <Star className={`w-4 h-4 ${isRouteFavorited ? 'fill-[#F5B53D]' : ''}`} aria-hidden="true" />
                </button>
              </div>

              {/* Outlined & Text-only Secondary Buttons */}
              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => setSelectedDrawerComposite(activeComposite)}
                  className="min-h-[44px] px-4 rounded-xl border border-[#0A5A70] text-[#0A5A70] hover:bg-[#EAF6F8] text-[14px] font-semibold cursor-pointer transition"
                >
                  {t.fareAndBayInfo}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playChime('click');
                    setViewMode('map');
                  }}
                  className="min-h-[44px] px-3 rounded-xl text-[#0A5A70] hover:bg-[#EAF6F8] text-[14px] font-semibold inline-flex items-center gap-1.5 cursor-pointer transition"
                >
                  <MapIcon className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{t.viewOnMap}</span>
                </button>
              </div>
            </section>
          )}

          {/* 4. SINGLE EXPECTED ARRIVAL (ETA) & STOPS LIST */}
          {activeComposite && (
            <section
              aria-labelledby="eta-stops-heading"
              className="bg-white rounded-2xl border border-[#E3EEF1] p-4 sm:p-5 space-y-4"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#E3EEF1]">
                <div className="min-w-0">
                  <h2 id="eta-stops-heading" className="text-[18px] font-semibold text-[#0B3C4C]">
                    {t.expectedArrivalTitle}
                  </h2>
                  <p className="text-[13px] text-[#3F5F6B] mt-0.5">
                    {t.stopsAndEta}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <select
                    aria-label="Your location along corridor"
                    value={
                      locationSource === 'preset'
                        ? CORRIDOR_LOCATION_PRESETS.find(
                            (p) =>
                              Math.abs(p.lat - userLatLong.lat) < 0.0002 &&
                              Math.abs(p.lng - userLatLong.lng) < 0.0002
                          )?.id || 'custom'
                        : 'terminal'
                    }
                    onChange={(e) => {
                      const val = e.target.value;
                      if (val === 'terminal') {
                        setPresetLocation(
                          activeTerminal.gps_lat,
                          activeTerminal.gps_long,
                          activeTerminal.name
                        );
                        return;
                      }
                      const found = CORRIDOR_LOCATION_PRESETS.find((p) => p.id === val);
                      if (found) setPresetLocation(found.lat, found.lng, found.label);
                    }}
                    className="min-h-[44px] px-3 rounded-xl bg-[#F6FAFB] border border-[#E3EEF1] text-[14px] font-medium text-[#0B3C4C] focus:outline-none focus:border-[#0A5A70]"
                  >
                    <option value="terminal">
                      {isSimulatedInTerminal
                        ? `At ${terminalShortName}`
                        : 'Select your location'}
                    </option>
                    {CORRIDOR_LOCATION_PRESETS.map((preset) => (
                      <option key={preset.id} value={preset.id}>
                        Near {preset.shortLabel}
                      </option>
                    ))}
                  </select>

                  <button
                    type="button"
                    onClick={requestLiveGps}
                    disabled={isLocatingGps}
                    className="min-h-[44px] px-3.5 rounded-xl border border-[#0A5A70] text-[#0A5A70] hover:bg-[#EAF6F8] text-[14px] font-semibold inline-flex items-center gap-1.5 cursor-pointer transition disabled:opacity-60"
                  >
                    {isLocatingGps ? (
                      <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
                    ) : (
                      <LocateFixed className="w-4 h-4 shrink-0" aria-hidden="true" />
                    )}
                    <span>{t.useLiveGps}</span>
                  </button>
                </div>
              </div>

              {gpsError && (
                <div
                  role="alert"
                  className="p-3 rounded-xl bg-[#FEF7E6] border border-[#FDE68A] text-[13px] text-[#92400E] flex flex-wrap items-center justify-between gap-2"
                >
                  <span>{gpsError}</span>
                  <button
                    type="button"
                    onClick={requestLiveGps}
                    className="min-h-[36px] px-3 rounded-lg border border-[#92400E] text-[#92400E] font-semibold inline-flex items-center gap-1 cursor-pointer hover:bg-black/5"
                  >
                    <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{t.tryAgain}</span>
                  </button>
                </div>
              )}

              {/* Stops & ETA List */}
              <div className="divide-y divide-[#E3EEF1]">
                {orderedStops.map((stop) => {
                  const eta = calculateStopEta(
                    userLatLong,
                    { lat: stop.lat, lng: stop.lng },
                    activeComposite.route.vehicle_type,
                    currentTimeMs,
                    trafficEtaMultiplier
                  );
                  const stopKey = `${activeComposite.route.route_id}-stop-${stop.order}`;
                  const isStopFav = favoriteStopIds.includes(stopKey);

                  return (
                    <div key={stop.order} className="py-3 first:pt-0 last:pb-0 space-y-1.5">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0 space-y-0.5">
                          <p className="text-[15px] font-semibold text-[#0B3C4C] leading-snug">
                            {stop.order}. {stop.name}
                          </p>
                          {stop.subtitle && (
                            <p className="text-[13px] text-[#3F5F6B] leading-snug">
                              {stop.subtitle}
                            </p>
                          )}
                          <div className="flex flex-wrap items-center gap-2 pt-0.5 text-[14px] tabular-nums">
                            <span className="inline-flex items-center gap-1 text-[#0B3C4C] font-medium">
                              <Clock className="w-3.5 h-3.5 text-[#3F5F6B] shrink-0" aria-hidden="true" />
                              {eta.isAtStop ? (
                                <span>{t.atThisStop}</span>
                              ) : (
                                <span>
                                  {t.jeepArrivesIn} ~{eta.etaMinutes} min
                                </span>
                              )}
                            </span>
                            {eta.delaySeverity === 'slight' && (
                              <span className="px-2 py-0.5 rounded-lg bg-[#FEF7E6] text-[#92400E] border border-[#FDE68A] text-[13px] font-medium">
                                {t.slowerThanUsual} (+{eta.trafficDelayMinutes} min)
                              </span>
                            )}
                            {eta.delaySeverity === 'heavy' && (
                              <span className="px-2 py-0.5 rounded-lg bg-[#FDECEC] text-[#991B1B] border border-[#FECACA] text-[13px] font-medium">
                                {t.heavyDelay} (+{eta.trafficDelayMinutes} min)
                              </span>
                            )}
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => toggleFavoriteStop(stopKey)}
                          aria-label={isStopFav ? `Remove ${stop.name} from favorites` : `Save ${stop.name} to favorites`}
                          className={`min-w-[44px] min-h-[44px] rounded-xl border flex items-center justify-center transition cursor-pointer shrink-0 ${
                            isStopFav
                              ? 'bg-[#FEF7E6] border-[#F5B53D] text-[#92400E]'
                              : 'bg-white border-[#E3EEF1] text-[#3F5F6B] hover:border-[#0A5A70]'
                          }`}
                        >
                          <Star className={`w-4 h-4 ${isStopFav ? 'fill-[#F5B53D]' : ''}`} aria-hidden="true" />
                        </button>
                      </div>

                      {stop.is_transfer_hub && (
                        <p className="text-[13px] text-[#3F5F6B] inline-flex items-center gap-1.5">
                          <Info className="w-4 h-4 text-[#0A5A70] shrink-0" aria-hidden="true" />
                          <span>Transfer here for Batangas Grand Terminal.</span>
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* 5. TRAFFIC & CONGESTION HOTSPOTS (Collapsed by default, top 3 rows) */}
          <TrafficHotspotsPanel />

          {/* 6. LOCAL PARTNER PERK */}
          {activeRouteAd && (
            <div className="space-y-2">
              <HyperlocalAdCard
                ad={activeRouteAd}
                onRedeem={(ad) => setRedeemVoucher(ad)}
              />
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => setShowAddMerchantModal(true)}
                  className="min-h-[40px] px-3 rounded-xl text-[13px] font-medium text-[#0A5A70] hover:underline inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Store className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Partner as a local merchant</span>
                </button>
              </div>
            </div>
          )}
        </>
      )}

      {/* Search Bottom Sheet */}
      {isSearchSheetOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 p-0 sm:p-4"
          onClick={() => setIsSearchSheetOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Search routes and stops"
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-lg rounded-t-2xl sm:rounded-2xl bg-white p-5 space-y-4 border border-[#E3EEF1] max-h-[85dvh] overflow-y-auto no-scrollbar"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-[18px] font-semibold text-[#0B3C4C]">Search routes &amp; stops</h3>
              <button
                type="button"
                onClick={() => setIsSearchSheetOpen(false)}
                aria-label="Close search"
                className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-[#3F5F6B] hover:bg-[#F6FAFB] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <input
              type="search"
              autoFocus
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search BW-02, Bauan Plaza, San Pascual, or plate"
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#F6FAFB] border border-[#E3EEF1] text-[15px] text-[#0B3C4C] focus:outline-none focus:border-[#0A5A70]"
            />
            <button
              type="button"
              onClick={() => setIsSearchSheetOpen(false)}
              className="w-full min-h-[44px] rounded-xl bg-[#0A5A70] text-white text-[15px] font-semibold cursor-pointer"
            >
              Done
            </button>
          </div>
        </div>
      )}

      {/* Quick Report Bottom Sheet */}
      {isQuickReportSheetOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 p-0 sm:p-4"
          onClick={() => setIsQuickReportSheetOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Report seats"
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-md rounded-t-2xl sm:rounded-2xl bg-white p-5 space-y-4 border border-[#E3EEF1] max-h-[85dvh] overflow-y-auto no-scrollbar"
          >
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="text-[18px] font-semibold text-[#0B3C4C]">{t.reportSeats}</h3>
                <p className="text-[13px] text-[#3F5F6B]">Tap current seat level on the bay</p>
              </div>
              <button
                type="button"
                onClick={() => setIsQuickReportSheetOpen(false)}
                aria-label="Close report sheet"
                className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-[#3F5F6B] hover:bg-[#F6FAFB] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <select
              aria-label="Select route to report"
              value={quickSheetRouteId}
              onChange={(e) => setQuickSheetRouteId(e.target.value)}
              className="w-full min-h-[44px] px-3 rounded-xl bg-[#F6FAFB] border border-[#E3EEF1] text-[14px] font-medium text-[#0B3C4C]"
            >
              {routeComposites.map((comp) => (
                <option key={comp.route.route_id} value={comp.route.route_id}>
                  Bay {comp.activeQueue?.bay_number || 1} · {comp.route.route_code}: {getBayShortName(comp)}
                </option>
              ))}
            </select>

            <div className="grid grid-cols-3 gap-2.5">
              {(['Maluwag', 'Kalahati', 'Puno'] as OccupancyStatus[]).map((st) => {
                const sub =
                  st === 'Maluwag'
                    ? 'Seats open'
                    : st === 'Kalahati'
                    ? 'Half full'
                    : 'Full';
                return (
                  <button
                    key={st}
                    type="button"
                    onClick={() => {
                      const targetId = quickSheetRouteId || activeComposite?.route.route_id;
                      if (!targetId) return;
                      const res = submitOccupancyReport(targetId, st);
                      setQuickSheetFeedback({ text: res.message, isError: !res.success });
                      if (res.success) {
                        setTimeout(() => {
                          setQuickSheetFeedback(null);
                          setIsQuickReportSheetOpen(false);
                        }, 1200);
                      }
                    }}
                    className="min-h-[56px] p-2 rounded-xl border border-[#E3EEF1] bg-[#F6FAFB] hover:bg-[#EAF6F8] text-[#0B3C4C] flex flex-col items-center justify-center cursor-pointer transition"
                  >
                    <span className="text-[14px] font-semibold">{st}</span>
                    <span className="text-[12px] text-[#3F5F6B]">{sub}</span>
                  </button>
                );
              })}
            </div>

            {quickSheetFeedback && (
              <p
                className={`text-[13px] font-medium px-3 py-2 rounded-xl border ${
                  quickSheetFeedback.isError
                    ? 'bg-[#FEF7E6] text-[#92400E] border-[#FDE68A]'
                    : 'bg-[#EAFBF0] text-[#166534] border-[#BBF7D0]'
                }`}
              >
                {quickSheetFeedback.text}
              </p>
            )}

            <button
              type="button"
              onClick={() => {
                const targetId = quickSheetRouteId || activeComposite?.route.route_id;
                setIsQuickReportSheetOpen(false);
                if (targetId) {
                  setActiveReportQueueId(null);
                  setActiveReportRouteId(targetId);
                }
              }}
              className="w-full min-h-[44px] rounded-xl border border-[#0A5A70] text-[#0A5A70] text-[14px] font-semibold hover:bg-[#EAF6F8] cursor-pointer transition"
            >
              Enter exact passenger count
            </button>
          </div>
        </div>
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
          onOpenReport={(rId) => {
            setSelectedDrawerComposite(null);
            setActiveReportRouteId(rId);
          }}
        />
      )}

      {showAddMerchantModal && (
        <AddMerchantVoucherModal
          initialRouteId={activeComposite?.route.route_id}
          onClose={() => setShowAddMerchantModal(false)}
        />
      )}

      {redeemVoucher && (
        <VoucherRedeemModal
          voucher={redeemVoucher}
          onClose={() => setRedeemVoucher(null)}
        />
      )}

      {showClaimedWallet && (
        <ClaimedVouchersWalletModal onClose={() => setShowClaimedWallet(false)} />
      )}

      {/* Mobile Bottom Tab Bar */}
      <MobileBottomNav />
    </div>
  );
};

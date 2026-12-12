import React, { useState, useMemo, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import { RouteQueueComposite, Ad_Campaign } from '../../types';
import { RideCard } from './RideCard';
import { RidingNowPanel } from './RidingNowPanel';
import { BayCard } from './BayCard';
import { StopTimeline } from './StopTimeline';
import { RouteDrawerModal } from './RouteDrawerModal';
import { CrowdsourceReportModal } from './CrowdsourceReportModal';
import { HyperlocalAdCard } from './HyperlocalAdCard';
import { TerminalInteractiveMap } from './TerminalInteractiveMap';
import { MobileBottomNav } from './MobileBottomNav';
import { VoucherRedeemModal } from '../Common/VoucherRedeemModal';
import { ClaimedVouchersWalletModal } from '../Common/ClaimedVouchersWalletModal';
import { TrafficCard } from '../Common/TrafficCard';
import { OccupancyBadge } from '../Common/OccupancyBadge';
import { calculateStopEta, CORRIDOR_LOCATION_PRESETS } from '../../utils/etaCalculator';
import { rankApproachingVehicles } from '../../utils/rideMatching';
import { getCommuterCopy } from '../../utils/i18n';
import {
  Ticket,
  Map as MapIcon,
  LocateFixed,
  Loader2,
  Bookmark,
  Star,
  Info,
  X,
  Search,
  MessageSquarePlus,
  RefreshCw,
  ChevronDown,
  ChevronUp,
  AlertTriangle,
  HelpCircle,
} from 'lucide-react';

const SEAT_LEGEND_SEEN_KEY = 'fullometer_seat_legend_seen_v1';

function getCleanRouteSubtitle(composite: RouteQueueComposite): string {
  const { route } = composite;
  if (route.route_id === 'route-bauan-batangas') {
    return 'BPI Bauan Loading Area → Baymall / Jollibee Rizal Ave.';
  }
  if (route.route_id === 'route-lemery-batangas') {
    return 'Passing Bauan & San Pascual → Shell Lawas Terminal';
  }
  if (route.route_id === 'route-mabini-batangas') {
    return 'Passing Bauan & San Pascual → Total / BatStateU Pablo Borbon';
  }
  if (route.route_id === 'route-batangas-bauan') {
    return 'Baymall / Jollibee Rizal Ave. → BPI Bauan / Plaza';
  }
  if (route.route_id === 'route-batangas-lemery') {
    return 'Shell Lawas Terminal → San Pascual & Bauan (to Lemery)';
  }
  if (route.route_id === 'route-batangas-mabini') {
    return 'Total / BatStateU → San Pascual & Bauan (to Mabini)';
  }
  return `${route.origin_name} → ${route.destination_name}`;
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
    setSelectedMapBay,
    playChime,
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
    triggerHaptic,
    language,
    forceRefreshTraffic,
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
  const [showClaimedWallet, setShowClaimedWallet] = useState(false);
  const [redeemVoucher, setRedeemVoucher] = useState<Ad_Campaign | null>(null);
  const [passingNoticeExpanded, setPassingNoticeExpanded] = useState(false);
  const [showLegendTooltip, setShowLegendTooltip] = useState<boolean>(() => {
    try {
      return localStorage.getItem(SEAT_LEGEND_SEEN_KEY) !== 'true';
    } catch {
      return true;
    }
  });

  const dismissLegendTooltip = () => {
    setShowLegendTooltip(false);
    try {
      localStorage.setItem(SEAT_LEGEND_SEEN_KEY, 'true');
    } catch {
      // ignore
    }
  };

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
      return vehicles.some(
        (v) =>
          routeVehicleIds.has(v.vehicle_id) &&
          (v.plate_number.toLowerCase().includes(normalizedQuery) ||
            v.body_number.toLowerCase().includes(normalizedQuery))
      );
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

  const handleSelectRouteBay = (comp: RouteQueueComposite) => {
    triggerHaptic(10);
    playChime('click');
    setSelectedRouteId(comp.route.route_id);
    setSelectedMapBay(comp.activeQueue?.bay_number || 1);
    setShowAllApproaching(false);
    setPassingNoticeExpanded(false);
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
    .replace(' Central Terminal', ' Terminal')
    .replace(' Loading Area', '');

  const visibleVehicles = showAllApproaching
    ? activeBayVehicles
    : activeBayVehicles.slice(0, 3);

  // Loading Skeleton
  if (isHydratingRoutes) {
    return (
      <div className="space-y-4 pb-20 lg:pb-8" aria-busy="true" aria-label="Loading rides">
        <div className="flex gap-3 overflow-hidden animate-pulse">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="h-28 w-[76%] sm:w-60 shrink-0 rounded-2xl bg-[var(--surface)] border border-[var(--line)]"
            />
          ))}
        </div>
        <div className="rounded-2xl bg-[var(--surface)] border border-[var(--line)] p-5 space-y-3 animate-pulse">
          <div className="h-8 w-36 rounded-lg bg-[var(--line)]" />
          <div className="h-4 w-56 rounded-lg bg-[var(--line)]" />
          <div className="h-11 rounded-xl bg-[var(--line)]" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5 pb-20 lg:pb-8">
      {/* Auto-release notice if active ride ended */}
      {rideReleaseNotice && (
        <div className="rounded-2xl bg-[var(--warn-bg)] border border-[var(--warn)]/30 px-4 py-3 text-[14px] font-medium text-[var(--warn-text)] flex items-center justify-between gap-2">
          <span>{rideReleaseNotice}</span>
          <button
            type="button"
            onClick={dismissRideReleaseNotice}
            aria-label="Dismiss notice"
            className="min-w-[44px] min-h-[44px] rounded-xl hover:bg-black/5 flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* TAB 1: RIDES */}
      {commuterTab === 'rides' && (
        <div className="space-y-5">
          {/* Active "Riding now" dark brand-900 card */}
          {activeRide && (
            <RidingNowPanel
              onOpenExactRideReport={(qId) => {
                setActiveReportQueueId(qId);
                setActiveReportRouteId(activeRide.route_id);
              }}
            />
          )}

          {/* Bay / Route Horizontal Scroll-Snap Selector */}
          <section aria-label="Select route">
            <div className="flex flex-nowrap overflow-x-auto snap-x snap-mandatory gap-3 pb-1 -mx-4 px-4 lg:grid lg:grid-cols-3 lg:mx-0 lg:px-0 lg:overflow-visible lg:pb-0 no-scrollbar">
              {routeComposites.map((comp) => (
                <BayCard
                  key={comp.route.route_id}
                  composite={comp}
                  isSelected={activeComposite?.route.route_id === comp.route.route_id}
                  onSelect={handleSelectRouteBay}
                />
              ))}
            </div>
          </section>

          {/* Next Jeeps Section Header */}
          <section aria-labelledby="next-rides-heading" className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <h1
                    id="next-rides-heading"
                    className="text-[20px] sm:text-[24px] font-bold text-[var(--ink)] leading-tight"
                  >
                    {t.nextRidesFrom} {terminalShortName}
                  </h1>
                  <button
                    type="button"
                    onClick={() => setShowLegendTooltip((s) => !s)}
                    aria-label="Seat status legend"
                    aria-expanded={showLegendTooltip}
                    className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-[var(--ink-muted)] hover:bg-[var(--surface)] cursor-pointer shrink-0"
                  >
                    <HelpCircle className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
                {activeComposite && (
                  <p className="text-[14px] text-[var(--ink-muted)]">
                    {activeComposite.route.route_code} · {getCleanRouteSubtitle(activeComposite)}
                  </p>
                )}
              </div>

              <button
                type="button"
                onClick={() => {
                  triggerHaptic(12);
                  playChime('click');
                  if (activeComposite) {
                    setActiveReportQueueId(null);
                    setActiveReportRouteId(activeComposite.route.route_id);
                  }
                }}
                className="w-full sm:w-auto min-h-[44px] px-5 rounded-xl bg-[var(--accent)] hover:opacity-95 text-white text-[15px] font-semibold inline-flex items-center justify-center gap-2 transition cursor-pointer shrink-0"
              >
                <MessageSquarePlus className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{t.reportSeats}</span>
              </button>
            </div>

            {/* One-Time Tooltip Legend for New Users (Luwag, Kalahati, Puno) */}
            {showLegendTooltip && (
              <div
                role="note"
                className="rounded-2xl bg-[var(--surface)] border border-[var(--line)] p-3.5 flex flex-wrap items-center justify-between gap-3 text-[14px]"
              >
                <div className="flex flex-wrap items-center gap-3 text-[var(--ink)]">
                  <span>
                    <strong className="text-[var(--ok-text)]">Luwag</strong> = plenty of seats
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    <strong className="text-[var(--warn-text)]">Kalahati</strong> = half full
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    <strong className="text-[var(--bad-text)]">Puno</strong> = full
                  </span>
                </div>
                <button
                  type="button"
                  onClick={dismissLegendTooltip}
                  className="min-h-[40px] px-3 rounded-xl bg-[var(--accent-soft)] text-[var(--ink)] font-semibold text-[14px] cursor-pointer shrink-0"
                >
                  Got it
                </button>
              </div>
            )}

            {/* Passing Corridor Notice (1 amber notice, max 2 lines, expandable) */}
            {activeComposite?.route.is_passing_corridor &&
              activeComposite.route.passing_corridor_note && (
                <div className="rounded-2xl bg-[var(--warn-bg)] border border-[var(--warn)]/35 p-3.5 text-[var(--warn-text)] flex items-start gap-2.5">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                  <div className="min-w-0 flex-1 space-y-1">
                    <p
                      className={`text-[14px] leading-snug ${
                        passingNoticeExpanded ? '' : 'line-clamp-2'
                      }`}
                    >
                      {activeComposite.route.passing_corridor_note}
                    </p>
                    <button
                      type="button"
                      onClick={() => setPassingNoticeExpanded((e) => !e)}
                      className="text-[14px] font-semibold underline-offset-2 hover:underline cursor-pointer inline-flex items-center gap-1"
                    >
                      <span>{passingNoticeExpanded ? t.less : t.more}</span>
                      {passingNoticeExpanded ? (
                        <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
                      ) : (
                        <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                </div>
              )}

            {/* Empty State vs Ride Cards */}
            {activeBayVehicles.length === 0 ? (
              <div className="rounded-2xl bg-[var(--surface)] border border-[var(--line)] p-6 text-center space-y-3">
                <p className="text-[16px] font-semibold text-[var(--ink)]">
                  {t.noActiveReports} {t.beFirstToReport}
                </p>
                <div className="flex flex-wrap items-center justify-center gap-2.5">
                  <button
                    type="button"
                    onClick={() =>
                      activeComposite && setActiveReportRouteId(activeComposite.route.route_id)
                    }
                    className="min-h-[44px] px-4 rounded-xl bg-[var(--accent)] text-white text-[14px] font-semibold cursor-pointer"
                  >
                    {t.reportSeats}
                  </button>
                  <button
                    type="button"
                    onClick={forceRefreshTraffic}
                    className="min-h-[44px] px-4 rounded-xl border border-[var(--line)] text-[var(--ink)] text-[14px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <RefreshCw className="w-4 h-4" aria-hidden="true" />
                    <span>{t.tryAgain}</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {visibleVehicles.map((item, idx) => {
                    const match = matchByQueueId[item.queueEntry.queue_id];
                    return (
                      <RideCard
                        key={item.queueEntry.queue_id}
                        queueEntry={item.queueEntry}
                        vehicle={item.vehicle}
                        route={activeComposite!.route}
                        queueOrder={idx + 1}
                        currentTimeMs={currentTimeMs}
                        updatedAgoText={activeComposite!.confidenceScore.updatedAgoText}
                        confidenceInfo={idx === 0 ? activeComposite!.confidenceScore : undefined}
                        distanceToUserMeters={match?.distanceMeters}
                        etaToUserMinutes={match?.etaToUserMinutes}
                        onReportSeats={(rId, qId) => {
                          setActiveReportQueueId(qId || null);
                          setActiveReportRouteId(rId);
                        }}
                      />
                    );
                  })}
                </div>

                {activeBayVehicles.length > 3 && (
                  <button
                    type="button"
                    onClick={() => setShowAllApproaching((s) => !s)}
                    className="min-h-[44px] px-4 rounded-xl border border-[var(--line)] bg-[var(--surface)] hover:border-[var(--accent)] text-[14px] font-semibold text-[var(--accent)] cursor-pointer transition"
                  >
                    {showAllApproaching
                      ? 'Show fewer jeeps'
                      : `See ${activeBayVehicles.length - 3} more in queue`}
                  </button>
                )}
              </div>
            )}
          </section>

          {/* Contextual Perk Inside Rides Near Waiting Stop */}
          {activeRouteAd && (
            <section aria-label="Nearby stop perk">
              <HyperlocalAdCard
                ad={activeRouteAd}
                onRedeem={(ad) => setRedeemVoucher(ad)}
              />
            </section>
          )}

          {/* Traffic Summary Card */}
          <TrafficCard
            compact
            selectedRouteCode={activeComposite?.route.route_code}
          />
        </div>
      )}

      {/* TAB 2: ROUTES (Direction Toggle, Bay Selector, Route Banner, Stop Timeline) */}
      {commuterTab === 'routes' && (
        <div className="space-y-5">
          {/* Direction Toggle + Search */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div
              role="group"
              aria-label="Corridor direction"
              className="inline-flex items-center rounded-xl bg-[var(--surface)] border border-[var(--line)] p-1 self-start"
            >
              {terminals.map((term) => {
                const isActive = term.terminal_id === selectedTerminalId;
                const label =
                  term.terminal_id === 'term-bauan-pob'
                    ? 'Bauan → Batangas'
                    : 'Batangas → Bauan';
                return (
                  <button
                    key={term.terminal_id}
                    type="button"
                    onClick={() => {
                      playChime('click');
                      setSelectedTerminalId(term.terminal_id);
                    }}
                    aria-pressed={isActive}
                    className={`min-h-[40px] px-3.5 rounded-lg text-[14px] font-semibold transition cursor-pointer whitespace-nowrap ${
                      isActive
                        ? 'bg-[var(--brand-700)] text-white'
                        : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>

            <div className="relative w-full sm:w-64">
              <Search
                className="w-4 h-4 text-[var(--ink-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search route or stop"
                aria-label="Search route or stop"
                className="w-full min-h-[44px] pl-9 pr-9 rounded-xl bg-[var(--surface)] border border-[var(--line)] text-[14px] text-[var(--ink)] placeholder:text-[var(--ink-muted)] focus:outline-none focus:border-[var(--accent)]"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search"
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 min-w-[36px] min-h-[36px] rounded-lg flex items-center justify-center text-[var(--ink-muted)] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>

          {/* Horizontal Scroll-Snap Bay / Route Selector */}
          {filteredRouteComposites.length === 0 ? (
            <div className="rounded-2xl bg-[var(--surface)] border border-[var(--line)] p-5 flex flex-wrap items-center justify-between gap-3">
              <p className="text-[14px] text-[var(--ink-muted)]">
                No routes matched &ldquo;{searchQuery}&rdquo;.
              </p>
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="min-h-[44px] px-4 rounded-xl border border-[var(--accent)] text-[var(--accent)] text-[14px] font-semibold cursor-pointer"
              >
                Clear search
              </button>
            </div>
          ) : (
            <div className="flex flex-nowrap overflow-x-auto snap-x snap-mandatory gap-3 pb-1 -mx-4 px-4 lg:grid lg:grid-cols-3 lg:mx-0 lg:px-0 lg:overflow-visible lg:pb-0 no-scrollbar">
              {filteredRouteComposites.map((comp) => (
                <BayCard
                  key={comp.route.route_id}
                  composite={comp}
                  isSelected={activeComposite?.route.route_id === comp.route.route_id}
                  onSelect={handleSelectRouteBay}
                />
              ))}
            </div>
          )}

          {/* Clean Route Banner (No duplicate text, small metric chips, Fare & Bay Info bottom sheet) */}
          {activeComposite && (
            <section
              aria-label="Selected route details"
              className="rounded-2xl bg-[var(--brand-700)] text-white p-4 sm:p-5 space-y-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 space-y-1">
                  <p className="text-[14px] font-medium text-white/85">
                    {activeComposite.route.is_passing_corridor
                      ? 'Passing jeepney · Roadside pickup'
                      : 'Origin loading · BPI Bauan'}
                  </p>
                  <h1 className="text-[20px] sm:text-[24px] font-bold leading-snug">
                    {activeComposite.route.route_code || activeComposite.route.route_name}
                  </h1>
                  <p className="text-[14px] text-white/90">
                    {getCleanRouteSubtitle(activeComposite)}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => toggleFavoriteRoute(activeComposite.route.route_id)}
                  aria-label={isRouteFavorited ? 'Remove saved route' : 'Save route'}
                  className="min-w-[44px] min-h-[44px] rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 flex items-center justify-center cursor-pointer shrink-0 transition"
                >
                  <Star
                    className={`w-5 h-5 ${
                      isRouteFavorited ? 'fill-[var(--warn)] text-[var(--warn)]' : 'text-white'
                    }`}
                    aria-hidden="true"
                  />
                </button>
              </div>

              {/* Fare, Discounted Fare, Duration, Distance Chips */}
              <div className="flex flex-wrap items-center gap-2 text-[14px] tabular-nums">
                <span className="px-2.5 py-1 rounded-lg bg-white/15 text-white font-medium">
                  Fare ₱{activeComposite.route.base_fare}
                </span>
                <span className="px-2.5 py-1 rounded-lg bg-white/15 text-white font-medium">
                  Discounted ₱{activeComposite.route.student_discount_fare}
                </span>
                <span className="px-2.5 py-1 rounded-lg bg-white/15 text-white font-medium">
                  ~{activeComposite.route.estimated_transit_minutes} min
                </span>
                <span className="px-2.5 py-1 rounded-lg bg-white/15 text-white font-medium">
                  {activeComposite.route.distance_km} km
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setSelectedDrawerComposite(activeComposite)}
                  className="min-h-[44px] px-4 rounded-xl bg-white text-[var(--brand-900)] hover:bg-white/95 text-[14px] font-semibold cursor-pointer transition"
                >
                  {t.fareAndBayInfo}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playChime('click');
                    setCommuterTab('map');
                  }}
                  className="min-h-[44px] px-4 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-white text-[14px] font-semibold inline-flex items-center gap-1.5 cursor-pointer transition"
                >
                  <MapIcon className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{t.viewOnMap}</span>
                </button>
              </div>
            </section>
          )}

          {/* One Amber Passing Corridor Notice (max 2 lines, expandable) */}
          {activeComposite?.route.is_passing_corridor &&
            activeComposite.route.passing_corridor_note && (
              <div className="rounded-2xl bg-[var(--warn-bg)] border border-[var(--warn)]/35 p-3.5 text-[var(--warn-text)] flex items-start gap-2.5">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                <div className="min-w-0 flex-1 space-y-1">
                  <p
                    className={`text-[14px] leading-snug ${
                      passingNoticeExpanded ? '' : 'line-clamp-2'
                    }`}
                  >
                    {activeComposite.route.passing_corridor_note}
                  </p>
                  <button
                    type="button"
                    onClick={() => setPassingNoticeExpanded((e) => !e)}
                    className="text-[14px] font-semibold underline-offset-2 hover:underline cursor-pointer inline-flex items-center gap-1"
                  >
                    <span>{passingNoticeExpanded ? t.less : t.more}</span>
                    {passingNoticeExpanded ? (
                      <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
                    ) : (
                      <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>
            )}

          {/* Stop Timeline */}
          {activeComposite && (
            <section
              aria-labelledby="eta-stops-heading"
              className="bg-[var(--surface)] rounded-2xl border border-[var(--line)] p-4 sm:p-5 space-y-4"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[var(--line)]">
                <div className="min-w-0">
                  <h2 id="eta-stops-heading" className="text-[18px] font-bold text-[var(--ink)]">
                    {t.expectedArrivalTitle}
                  </h2>
                  <p className="text-[14px] text-[var(--ink-muted)] mt-0.5">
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
                          activeTerminal.geo_latitude,
                          activeTerminal.geo_longitude,
                          activeTerminal.name
                        );
                        return;
                      }
                      const found = CORRIDOR_LOCATION_PRESETS.find((p) => p.id === val);
                      if (found) setPresetLocation(found.lat, found.lng, found.label);
                    }}
                    className="min-h-[44px] px-3 rounded-xl bg-[var(--accent-soft)] border border-[var(--line)] text-[14px] font-medium text-[var(--ink)] focus:outline-none focus:border-[var(--accent)]"
                  >
                    <option value="terminal">
                      {isSimulatedInTerminal ? `At ${terminalShortName}` : 'Choose stop'}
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
                    className="min-h-[44px] px-3.5 rounded-xl border border-[var(--accent)] text-[var(--accent)] hover:bg-[var(--accent-soft)] text-[14px] font-semibold inline-flex items-center gap-1.5 cursor-pointer transition disabled:opacity-60"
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
                  className="p-3 rounded-xl bg-[var(--warn-bg)] border border-[var(--warn)]/30 text-[14px] text-[var(--warn-text)] flex flex-wrap items-center justify-between gap-2"
                >
                  <span>{gpsError}</span>
                  <button
                    type="button"
                    onClick={requestLiveGps}
                    className="min-h-[40px] px-3 rounded-lg border border-current font-semibold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{t.tryAgain}</span>
                  </button>
                </div>
              )}

              <StopTimeline
                routeId={activeComposite.route.route_id}
                stops={orderedStops}
                vehicleType={activeComposite.route.vehicle_type}
                userLatLong={userLatLong}
                currentTimeMs={currentTimeMs}
                trafficEtaMultiplier={trafficEtaMultiplier}
                favoriteStopIds={favoriteStopIds}
                onToggleFavoriteStop={toggleFavoriteStop}
                language={language}
              />
            </section>
          )}
        </div>
      )}

      {/* TAB 3: MAP (Live Map + Traffic Hotspot Layer Toggle + Traffic Card) */}
      {commuterTab === 'map' && (
        <div className="space-y-5">
          <TerminalInteractiveMap
            onOpenReport={(rId) => {
              setActiveReportQueueId(null);
              setActiveReportRouteId(rId);
            }}
            onOpenDrawer={(comp) => setSelectedDrawerComposite(comp)}
          />

          <TrafficCard
            initialExpanded
            selectedRouteCode={activeComposite?.route.route_code}
          />
        </div>
      )}

      {/* TAB 4: SAVED (Starred Routes & Stops + Vouchers) */}
      {commuterTab === 'saved' && (
        <section className="space-y-4">
          <div className="bg-[var(--surface)] rounded-2xl border border-[var(--line)] p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h1 className="text-[20px] font-bold text-[var(--ink)]">{t.savedTitle}</h1>
              {claimedVouchers.length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowClaimedWallet(true)}
                  className="min-h-[44px] px-3.5 rounded-xl border border-[var(--perk)] bg-[var(--perk-bg)] text-[var(--perk-text)] text-[14px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Ticket className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Perks ({claimedVouchers.length})</span>
                </button>
              )}
            </div>

            {favoriteRouteIds.length === 0 && favoriteStopIds.length === 0 ? (
              <div className="p-6 text-center rounded-2xl bg-[var(--surface-subtle)] border border-[var(--line)] space-y-3">
                <Bookmark className="w-7 h-7 text-[var(--ink-muted)] mx-auto" aria-hidden="true" />
                <p className="text-[15px] text-[var(--ink-muted)]">{t.savedEmpty}</p>
                <button
                  type="button"
                  onClick={() => setCommuterTab('routes')}
                  className="min-h-[44px] px-4 rounded-xl bg-[var(--accent)] text-white text-[14px] font-semibold cursor-pointer"
                >
                  Browse routes &amp; stops
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                {favoriteRouteIds.length > 0 && (
                  <div className="space-y-2">
                    <h2 className="text-[14px] font-semibold text-[var(--ink-muted)]">
                      Saved routes
                    </h2>
                    <div className="space-y-2">
                      {routeComposites
                        .filter((c) => favoriteRouteIds.includes(c.route.route_id))
                        .map((comp) => (
                          <div
                            key={comp.route.route_id}
                            className="p-3.5 rounded-xl border border-[var(--line)] bg-[var(--surface-subtle)] flex items-center justify-between gap-3"
                          >
                            <button
                              type="button"
                              onClick={() => {
                                handleSelectRouteBay(comp);
                                setCommuterTab('rides');
                              }}
                              className="text-left min-w-0 flex-1 cursor-pointer"
                            >
                              <p className="text-[16px] font-semibold text-[var(--ink)] truncate">
                                {comp.route.route_code}
                              </p>
                              <p className="text-[14px] text-[var(--ink-muted)] truncate tabular-nums">
                                {getCleanRouteSubtitle(comp)} · ₱{comp.route.base_fare}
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
                                aria-label="Remove route from saved"
                                className="min-w-[44px] min-h-[44px] rounded-xl border border-[var(--line)] bg-[var(--surface)] flex items-center justify-center cursor-pointer"
                              >
                                <Star className="w-4 h-4 fill-[var(--warn)] text-[var(--warn)]" />
                              </button>
                            </div>
                          </div>
                        ))}
                    </div>
                  </div>
                )}

                {favoriteStopIds.length > 0 && (
                  <div className="space-y-2">
                    <h2 className="text-[14px] font-semibold text-[var(--ink-muted)]">
                      Saved stops
                    </h2>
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
                              className="p-3.5 rounded-xl border border-[var(--line)] bg-[var(--surface-subtle)] flex items-center justify-between gap-3"
                            >
                              <div className="min-w-0">
                                <p className="text-[15px] font-semibold text-[var(--ink)] truncate">
                                  {item.stop.name}
                                </p>
                                <p className="text-[14px] text-[var(--ink-muted)] tabular-nums">
                                  {item.route.route_code} ·{' '}
                                  {eta.isAtStop ? t.atThisStop : `~${eta.etaMinutes} min`}
                                </p>
                              </div>
                              <button
                                type="button"
                                onClick={() => toggleFavoriteStop(item.key)}
                                aria-label="Remove stop from saved"
                                className="min-w-[44px] min-h-[44px] rounded-xl border border-[var(--line)] bg-[var(--surface)] flex items-center justify-center cursor-pointer shrink-0"
                              >
                                <Star className="w-4 h-4 fill-[var(--warn)] text-[var(--warn)]" />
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

      {redeemVoucher && (
        <VoucherRedeemModal
          voucher={redeemVoucher}
          onClose={() => setRedeemVoucher(null)}
        />
      )}

      {showClaimedWallet && (
        <ClaimedVouchersWalletModal onClose={() => setShowClaimedWallet(false)} />
      )}

      {/* Mobile Bottom Tab Bar (< 1024px) */}
      <MobileBottomNav />
    </div>
  );
};

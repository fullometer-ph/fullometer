import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import {
  APIProvider,
  Map as GoogleMap,
  AdvancedMarker,
  InfoWindow,
  useMap,
  useMapsLibrary,
  useApiLoadingStatus,
  APILoadingStatus,
} from '@vis.gl/react-google-maps';
import { useApp } from '../../context/AppContext';
import { calculateStopEta } from '../../utils/etaCalculator';
import { loadOfflineCorridorStops } from '../../utils/offlineCorridorCache';
import {
  TRAFFIC_LEVEL_META,
  TRAFFIC_ROUTES_CACHE_TTL_MS,
  computeTrafficAdjustedEta,
  formatLastUpdatedAgo,
  getRoutesTrafficCacheKey,
  isCorridorInBounds,
} from '../../utils/trafficEngine';
import {
  RouteQueueComposite,
  Ad_Campaign,
  VehicleType,
  RouteLiveTrafficSummary,
  TrafficSpeedPathSegment,
  TrafficCongestionLevel,
} from '../../types';
import { OccupancyBadge } from '../Common/OccupancyBadge';
import { LiveDispatchIndicator } from '../Common/LiveDispatchIndicator';
import { VisualizerBar } from '../Common/VisualizerBar';
import { VoucherRedeemModal } from '../Common/VoucherRedeemModal';
import {
  MapPin,
  Bus,
  Store,
  Sparkles,
  ArrowRight,
  ChevronRight,
  X,
  Compass,
  Tag,
  ArrowLeftRight,
  AlertTriangle,
  LocateFixed,
  Loader2,
  Activity,
  Flame,
  Info,
} from 'lucide-react';

interface TerminalInteractiveMapProps {
  onOpenDrawer: (composite: RouteQueueComposite) => void;
  onOpenReport: (routeId: string) => void;
}

interface ApproachingVehicleTelemetry {
  vehicleId: string;
  plateNumber: string;
  bodyNumber: string;
  driverName: string;
  routeId: string;
  routeCode: string;
  routeName: string;
  vehicleType: VehicleType;
  bayNumber: number;
  currentEtaMinutes: number;
  baselineEtaMinutes: number;
  trafficStatusLabel: 'Slower than usual' | 'Normal';
  speedKmh: number;
  distanceKm: number;
  currentLocationName: string;
  progressFraction: number;
  fallbackLatLng: google.maps.LatLngLiteral;
}

interface CorridorWaypoint {
  baseOrder: number;
  name: string;
  shortLabel: string;
  subtitle: string;
  position: google.maps.LatLngLiteral;
  isOriginBauan?: boolean;
  isTransfer?: boolean;
  transferNote?: string;
}

interface CachedRouteData {
  path: google.maps.LatLngLiteral[];
  distanceMeters: number;
  durationMillis: number;
  viewport: {
    south: number;
    west: number;
    north: number;
    east: number;
  } | null;
  resolvedStops?: Record<number, google.maps.LatLngLiteral>;
  cachedAt?: number;
}

interface CachedMapCamera {
  center: google.maps.LatLngLiteral;
  zoom: number;
  userAdjusted: boolean;
}

const ROUTE_CACHE_STORAGE_KEY = 'fullometer_corridor_route_cache_v7';
const STOP_COORDS_STORAGE_KEY = 'fullometer_corridor_stop_coords_v7';
const MAP_CAMERA_STORAGE_KEY = 'fullometer_bw_map_camera_v1';
const ROUTE_CACHE_TTL_MS = 1000 * 60 * 60 * 24; // 24 hours

// Ordered Corridor Landmarks — Outbound (Bauan -> San Pascual -> Batangas City)
const OUTBOUND_WAYPOINTS: CorridorWaypoint[] = [
  {
    baseOrder: 1,
    name: 'In front of BPI Bauan (Origin Loading Area)',
    shortLabel: 'BPI Bauan',
    subtitle: 'In front of BPI Bauan / Bauan Plaza · J.P. Rizal St., Bauan',
    position: { lat: 13.7913875, lng: 121.0072969 },
    isOriginBauan: true,
  },
  {
    baseOrder: 2,
    name: 'In front of Petron Bauan',
    shortLabel: 'Petron Bauan',
    subtitle: 'Bauan – Batangas Provincial Rd, Poblacion, Bauan',
    position: { lat: 13.7905625, lng: 121.0096406 },
  },
  {
    baseOrder: 3,
    name: 'Past Citimart Bauan',
    shortLabel: 'Citimart Bauan',
    subtitle: 'Poblacion, Bauan, Batangas',
    position: { lat: 13.7904625, lng: 121.0111094 },
  },
  {
    baseOrder: 4,
    name: 'WalterMart San Pascual',
    shortLabel: 'WalterMart SP',
    subtitle: 'Palico–Balayan–Batangas Rd, San Pascual, Batangas',
    position: { lat: 13.7882625, lng: 121.0201719 },
  },
  {
    baseOrder: 5,
    name: 'In front of San Pascual Public Market',
    shortLabel: 'San Pascual Market',
    subtitle: 'Poblacion, San Pascual, Batangas',
    position: { lat: 13.7876625, lng: 121.0212656 },
  },
  {
    baseOrder: 6,
    name: 'Across Diversion Road (Bolbok)',
    shortLabel: 'Diversion Rd (Bolbok)',
    subtitle: 'Bolbok / Diversion Junction, Batangas City',
    position: { lat: 13.7707375, lng: 121.0512656 },
    isTransfer: true,
    transferNote:
      'Alight across Diversion Road (Bolbok) for connecting jeepneys to Batangas Grand Central Terminal or BatStateU.',
  },
  {
    baseOrder: 7,
    name: 'Caedo Commercial Center / Calicanto, Batangas City',
    shortLabel: 'Caedo / Calicanto',
    subtitle: 'Calicanto, Batangas City',
    position: { lat: 13.7648375, lng: 121.0556406 },
  },
  {
    baseOrder: 8,
    name: 'WalterMart Lawas',
    shortLabel: 'WalterMart Lawas',
    subtitle: 'Calicanto / Lawas, Batangas City',
    position: { lat: 13.7639625, lng: 121.0563906 },
  },
  {
    baseOrder: 9,
    name: 'Shell Lawas Terminal (across WalterMart Lawas)',
    shortLabel: 'Shell Lawas Terminal',
    subtitle: 'Across WalterMart Lawas · Lemery – Batangas Last Stop & Terminal',
    position: { lat: 13.76415, lng: 121.05595 },
    isTransfer: true,
    transferNote: 'Last Stop & Terminal for Lemery – Batangas passing jeepneys.',
  },
  {
    baseOrder: 10,
    name: 'Nuciti Central Batangas',
    shortLabel: 'Nuciti Central',
    subtitle: 'P. Burgos St., Poblacion, Batangas City',
    position: { lat: 13.7599125, lng: 121.0575469 },
  },
  {
    baseOrder: 11,
    name: 'Baymall / In front of Jollibee (Rizal Avenue, Batangas City)',
    shortLabel: 'Baymall / Jollibee Rizal',
    subtitle: 'Rizal Avenue, Batangas City · Bauan – Batangas Final Unloading',
    position: { lat: 13.7563625, lng: 121.0579844 },
    isTransfer: true,
    transferNote: 'Final unloading & turnaround point for Bauan – Batangas jeepneys.',
  },
  {
    baseOrder: 12,
    name: 'Total Gas Station / Near BatStateU Pablo Borbon (DJPMM Access Rd)',
    shortLabel: 'Total / BatStateU PB',
    subtitle: 'DJPMM Access Rd, Batangas City · Mabini – Batangas Last Stop & Terminal',
    position: { lat: 13.756022, lng: 121.051742 },
    isTransfer: true,
    transferNote: 'Last Stop & Terminal for Mabini – Batangas passing jeepneys.',
  },
];

// Return Corridor Landmarks (Batangas City -> San Pascual -> Bauan)
const RETURN_WAYPOINTS: CorridorWaypoint[] = [
  {
    baseOrder: 13,
    name: 'Baymall / In front of Jollibee (Rizal Avenue)',
    shortLabel: 'Baymall / Jollibee',
    subtitle: 'Rizal Avenue Return Origin · Batangas City',
    position: { lat: 13.7563625, lng: 121.0579844 },
  },
  {
    baseOrder: 14,
    name: 'Shell Lawas Terminal / WalterMart Lawas',
    shortLabel: 'Shell Lawas',
    subtitle: 'Lawas Return Terminal · Batangas City',
    position: { lat: 13.76415, lng: 121.05595 },
  },
  {
    baseOrder: 15,
    name: 'Caedo Commercial Center / Calicanto',
    shortLabel: 'Caedo / Calicanto',
    subtitle: 'Calicanto northbound',
    position: { lat: 13.7648375, lng: 121.0556406 },
  },
  {
    baseOrder: 16,
    name: 'Diversion Road (Bolbok)',
    shortLabel: 'Diversion Rd (Bolbok)',
    subtitle: 'Bolbok / Diversion Junction (Return)',
    position: { lat: 13.7720125, lng: 121.0497969 },
    isTransfer: true,
    transferNote:
      'Diversion Road pickup for commuters transferring from Batangas Grand Central Terminal toward San Pascual & Bauan.',
  },
  {
    baseOrder: 17,
    name: 'In front of San Pascual Public Market',
    shortLabel: 'San Pascual Market',
    subtitle: 'San Pascual Public Market westbound',
    position: { lat: 13.7877875, lng: 121.0212344 },
  },
  {
    baseOrder: 18,
    name: 'WalterMart San Pascual',
    shortLabel: 'WalterMart SP',
    subtitle: 'WalterMart San Pascual westbound',
    position: { lat: 13.7883375, lng: 121.0202031 },
  },
  {
    baseOrder: 19,
    name: 'Past Citimart Bauan & Petron Bauan',
    shortLabel: 'Citimart / Petron Bauan',
    subtitle: 'Bauan Poblacion westbound',
    position: { lat: 13.7905625, lng: 121.0108594 },
  },
  {
    baseOrder: 20,
    name: 'In front of BPI Bauan / Bauan Plaza',
    shortLabel: 'BPI Bauan (Return)',
    subtitle: 'J.P. Rizal St., Bauan · Final Return Terminal',
    position: { lat: 13.7913875, lng: 121.0072969 },
    isOriginBauan: true,
  },
];

const CORRIDOR_WAYPOINTS: CorridorWaypoint[] = [...OUTBOUND_WAYPOINTS, ...RETURN_WAYPOINTS];

// Outbound routing points (1..12 <= 25 Routes API max)
const OUTBOUND_FALLBACK_POSITIONS: google.maps.LatLngLiteral[] = OUTBOUND_WAYPOINTS.map(
  (wp) => wp.position
);

// Return routing points (12 -> 13..20 <= 25 Routes API max)
const RETURN_ROUTING_POSITIONS: google.maps.LatLngLiteral[] = [
  OUTBOUND_WAYPOINTS[OUTBOUND_WAYPOINTS.length - 1].position,
  ...RETURN_WAYPOINTS.map((wp) => wp.position),
];

const CLEAN_ROUTING_WAYPOINTS: google.maps.LatLngLiteral[] = CORRIDOR_WAYPOINTS.map(
  (wp) => wp.position
);

const GRAND_TERMINAL_POSITION: google.maps.LatLngLiteral = {
  lat: 13.7912,
  lng: 121.0617,
};

// Module-level + localStorage route, stop, and camera caches to protect Routes API quota and preserve zoom across role/view switches
const routeResultCache: Record<string, CachedRouteData> = (() => {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(ROUTE_CACHE_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, CachedRouteData>;
    const now = Date.now();
    const valid: Record<string, CachedRouteData> = {};
    for (const [key, entry] of Object.entries(parsed)) {
      if (
        entry &&
        Array.isArray(entry.path) &&
        entry.path.length > 0 &&
        (!entry.cachedAt || now - entry.cachedAt < ROUTE_CACHE_TTL_MS)
      ) {
        valid[key] = entry;
      }
    }
    return valid;
  } catch {
    return {};
  }
})();

function saveRouteCacheToStorage(cache: Record<string, CachedRouteData>): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(ROUTE_CACHE_STORAGE_KEY, JSON.stringify(cache));
  } catch {
    // Ignore storage quota errors
  }
}

// Cache ordered stop coordinates in localStorage for offline/instant lookup
(() => {
  if (typeof window === 'undefined') return;
  try {
    if (!window.localStorage.getItem(STOP_COORDS_STORAGE_KEY)) {
      window.localStorage.setItem(
        STOP_COORDS_STORAGE_KEY,
        JSON.stringify(
          CORRIDOR_WAYPOINTS.map((wp) => ({
            order: wp.baseOrder,
            name: wp.name,
            lat: wp.position.lat,
            lng: wp.position.lng,
          }))
        )
      );
    }
  } catch {
    // Ignore storage errors
  }
})();

let persistedMapCamera: CachedMapCamera | null = (() => {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(MAP_CAMERA_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CachedMapCamera;
    if (
      parsed &&
      parsed.center &&
      typeof parsed.center.lat === 'number' &&
      typeof parsed.center.lng === 'number' &&
      typeof parsed.zoom === 'number'
    ) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
})();

function saveMapCameraToStorage(cam: CachedMapCamera): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(MAP_CAMERA_STORAGE_KEY, JSON.stringify(cam));
  } catch {
    // Ignore storage errors
  }
}

let persistedCorridorLeg: 'outbound' | 'return' | 'full' | null = null;
let persistedTerminalId: string | null = null;

function getRouteCacheKey(corridorLeg: 'outbound' | 'return' | 'full'): string {
  return `corridor-v7-${corridorLeg}`;
}

// 90s in-memory cache for TRAFFIC_AWARE + speedPaths Routes API responses keyed by leg & bounds
const trafficRoutesCache: Record<string, RouteLiveTrafficSummary> = {};

function speedReadingToLevel(speed?: string | null): {
  speed: 'NORMAL' | 'SLOW' | 'TRAFFIC_JAM';
  level: TrafficCongestionLevel;
} {
  if (speed === 'TRAFFIC_JAM') return { speed: 'TRAFFIC_JAM', level: 'heavy' };
  if (speed === 'SLOW') return { speed: 'SLOW', level: 'slow' };
  return { speed: 'NORMAL', level: 'smooth' };
}

// Strip tight inner-city side-street loops, block detours, or U-turn spurs while preserving terminal endpoints
function sanitizeCorridorPath(rawPath: google.maps.LatLngLiteral[]): google.maps.LatLngLiteral[] {
  if (rawPath.length < 8) return rawPath;
  const cleaned: google.maps.LatLngLiteral[] = [];
  let i = 0;
  while (i < rawPath.length) {
    cleaned.push(rawPath[i]);
    let jumped = false;
    const searchLimit = Math.min(rawPath.length - 1, i + 48);
    for (let j = searchLimit; j >= i + 4; j--) {
      const directDeg = Math.hypot(rawPath[j].lat - rawPath[i].lat, rawPath[j].lng - rawPath[i].lng);
      // ~0.0020 deg ≈ 220 meters — catches one-block side-street loops only if path distance significantly detours
      if (directDeg < 0.002) {
        let walkedDeg = 0;
        for (let k = i + 1; k <= j; k++) {
          walkedDeg += Math.hypot(
            rawPath[k].lat - rawPath[k - 1].lat,
            rawPath[k].lng - rawPath[k - 1].lng
          );
        }
        if (directDeg < 0.00085 || walkedDeg > Math.max(0.0014, directDeg * 2.15)) {
          i = j;
          jumped = true;
          break;
        }
      }
    }
    if (!jumped) {
      i += 1;
    }
  }
  const lastRaw = rawPath[rawPath.length - 1];
  const lastCleaned = cleaned[cleaned.length - 1];
  if (
    lastRaw &&
    lastCleaned &&
    (lastCleaned.lat !== lastRaw.lat || lastCleaned.lng !== lastRaw.lng)
  ) {
    cleaned.push(lastRaw);
  }
  return cleaned;
}

// Orthogonal projection of a waypoint onto the nearest segment of the computed road polyline
function snapPointToPath(
  point: google.maps.LatLngLiteral,
  path: google.maps.LatLngLiteral[],
  maxSnapMeters = 350
): google.maps.LatLngLiteral {
  if (!path || path.length < 2) return point;
  let bestDistSq = Infinity;
  let bestPoint = point;

  for (let i = 0; i < path.length - 1; i++) {
    const a = path[i];
    const b = path[i + 1];
    const dx = b.lng - a.lng;
    const dy = b.lat - a.lat;
    const lenSq = dx * dx + dy * dy;
    let t = 0;
    if (lenSq > 1e-12) {
      t = ((point.lng - a.lng) * dx + (point.lat - a.lat) * dy) / lenSq;
      t = Math.max(0, Math.min(1, t));
    }
    const projLat = a.lat + t * dy;
    const projLng = a.lng + t * dx;
    const dLat = projLat - point.lat;
    const dLng = projLng - point.lng;
    const distSq = dLat * dLat + dLng * dLng;
    if (distSq < bestDistSq) {
      bestDistSq = distSq;
      bestPoint = { lat: projLat, lng: projLng };
    }
  }

  const approxMeters = Math.sqrt(bestDistSq) * 111320;
  return approxMeters <= maxSnapMeters ? bestPoint : point;
}

// Keep traffic speed-path vertices aligned to the clean corridor spine so one-way detours never branch off-corridor
function clampTrafficSegmentToCorridor(
  segPath: google.maps.LatLngLiteral[],
  corridorPath: google.maps.LatLngLiteral[]
): google.maps.LatLngLiteral[] {
  const sanitized = sanitizeCorridorPath(segPath);
  if (!corridorPath || corridorPath.length < 2) return sanitized;
  return sanitized.map((pt) => snapPointToPath(pt, corridorPath, 500));
}

function getGoogleMapsApiKey(): string {
  const viteKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY;
  if (viteKey && viteKey.trim()) return viteKey.trim();
  if (typeof __GOOGLE_MAPS_API_KEY__ !== 'undefined' && __GOOGLE_MAPS_API_KEY__.trim()) {
    return __GOOGLE_MAPS_API_KEY__.trim();
  }
  return '';
}

function interpolateAlongPath(
  path: google.maps.LatLngLiteral[],
  fraction: number,
  fallback: google.maps.LatLngLiteral
): google.maps.LatLngLiteral {
  if (!path || path.length === 0) return fallback;
  if (path.length === 1) return path[0];

  const clamped = Math.max(0, Math.min(1, fraction));
  const cumulativeLengths: number[] = [0];
  let totalLength = 0;

  for (let i = 1; i < path.length; i++) {
    const dLat = path[i].lat - path[i - 1].lat;
    const dLng = path[i].lng - path[i - 1].lng;
    totalLength += Math.hypot(dLat, dLng);
    cumulativeLengths.push(totalLength);
  }

  if (totalLength === 0) return path[0];

  const targetDist = clamped * totalLength;
  for (let i = 1; i < path.length; i++) {
    if (cumulativeLengths[i] >= targetDist) {
      const segStart = cumulativeLengths[i - 1];
      const segLen = cumulativeLengths[i] - segStart;
      const t = segLen > 0 ? (targetDist - segStart) / segLen : 0;
      const p1 = path[i - 1];
      const p2 = path[i];
      return {
        lat: p1.lat + (p2.lat - p1.lat) * t,
        lng: p1.lng + (p2.lng - p1.lng) * t,
      };
    }
  }

  return path[path.length - 1];
}

interface CorridorMapInnerProps {
  corridorLeg: 'outbound' | 'return' | 'full';
  isBauanTerminal: boolean;
  showBays: boolean;
  showApproaching: boolean;
  showMerchants: boolean;
  selectedBayNumber: number | null;
  onSelectBay: (bayNum: number) => void;
  selectedVehicle: ApproachingVehicleTelemetry | null;
  onSelectVehicle: (veh: ApproachingVehicleTelemetry) => void;
  selectedMerchantVoucher: Ad_Campaign | null;
  onSelectMerchant: (ad: Ad_Campaign) => void;
  approachingVehicles: ApproachingVehicleTelemetry[];
  bayCoordinates: Record<
    number,
    { position: google.maps.LatLngLiteral; label: string; shortTag: string }
  >;
  activeBayNumbers: number[];
  merchantPins: Array<{
    id: string;
    name: string;
    category: string;
    landmark: string;
    discount: string;
    code: string;
    position: google.maps.LatLngLiteral;
  }>;
  routeComposites: RouteQueueComposite[];
  ads: Ad_Campaign[];
  onRouteSummary: (summary: {
    distanceKm: string;
    durationMins: number;
    fromCache: boolean;
    error: string | null;
    loading: boolean;
  }) => void;
  onRoutePathReady: (path: google.maps.LatLngLiteral[]) => void;
  mapsErrorBanner: string | null;
}

const CorridorMapInner: React.FC<CorridorMapInnerProps> = ({
  corridorLeg,
  isBauanTerminal,
  showBays,
  showApproaching,
  showMerchants,
  selectedBayNumber,
  onSelectBay,
  selectedVehicle,
  onSelectVehicle,
  selectedMerchantVoucher,
  onSelectMerchant,
  approachingVehicles,
  bayCoordinates,
  activeBayNumbers,
  merchantPins,
  routeComposites,
  ads,
  onRouteSummary,
  onRoutePathReady,
  mapsErrorBanner,
}) => {
  const map = useMap();
  const mapsLib = useMapsLibrary('maps');
  const routesLib = useMapsLibrary('routes');
  const apiStatus = useApiLoadingStatus();
  const {
    userLatLong,
    currentTimeMs,
    playChime,
    showTrafficLayer,
    setShowTrafficLayer,
    trafficSimMode,
    trafficEtaMultiplier,
    hotspotsLive,
    trafficSegments,
    trafficUpdatedAtMs,
    trafficRefreshNonce,
    liveRoutesTraffic,
    updateLiveRoutesTraffic,
    setTrafficApiStatus,
    setTrafficError,
    selectedHotspotId,
    setSelectedHotspotId,
    focusedHotspotId,
    setFocusedHotspotId,
  } = useApp();

  const polylinesRef = useRef<google.maps.Polyline[]>([]);
  const trafficOverlayPolylinesRef = useRef<google.maps.Polyline[]>([]);
  const trafficLayerRef = useRef<google.maps.TrafficLayer | null>(null);
  const isMountedRef = useRef(true);
  const idleSettledCountRef = useRef(0);

  const [mapZoom, setMapZoom] = useState<number>(persistedMapCamera?.zoom || 13);
  const [activeRoutePath, setActiveRoutePath] = useState<google.maps.LatLngLiteral[]>(() => {
    const initialCached = routeResultCache[getRouteCacheKey(corridorLeg)];
    if (initialCached?.path?.length) return initialCached.path;
    if (corridorLeg === 'outbound') return OUTBOUND_FALLBACK_POSITIONS;
    if (corridorLeg === 'return') return RETURN_ROUTING_POSITIONS;
    return CLEAN_ROUTING_WAYPOINTS;
  });
  const [showTrafficLegend, setShowTrafficLegend] = useState<boolean>(true);
  const [activeStopInfo, setActiveStopInfo] = useState<
    (CorridorWaypoint & { displayOrder: number }) | null
  >(null);
  const [showGrandTerminalInfo, setShowGrandTerminalInfo] = useState(false);
  const [activeHotspotInfoId, setActiveHotspotInfoId] = useState<string | null>(null);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  // Persist camera pan & zoom across view/role switches so user zoom is never lost
  useEffect(() => {
    if (!map) return;
    const zoomListener = map.addListener('zoom_changed', () => {
      const z = map.getZoom();
      if (typeof z === 'number') setMapZoom(z);
    });
    const idleListener = map.addListener('idle', () => {
      const center = map.getCenter();
      const zoom = map.getZoom();
      if (center && typeof zoom === 'number') {
        setMapZoom(zoom);
        const nextCam: CachedMapCamera = {
          center: { lat: center.lat(), lng: center.lng() },
          zoom,
          userAdjusted:
            idleSettledCountRef.current > 0 || Boolean(persistedMapCamera?.userAdjusted),
        };
        idleSettledCountRef.current += 1;
        persistedMapCamera = nextCam;
        saveMapCameraToStorage(nextCam);
      }
    });
    return () => {
      google.maps.event.removeListener(zoomListener);
      google.maps.event.removeListener(idleListener);
    };
  }, [map]);

  const orderedLandmarks = useMemo(() => {
    const activeCached = routeResultCache[getRouteCacheKey(corridorLeg)];
    const resolvedStops = activeCached?.resolvedStops || {};
    const list =
      corridorLeg === 'outbound'
        ? OUTBOUND_WAYPOINTS
        : corridorLeg === 'return'
        ? RETURN_WAYPOINTS
        : CORRIDOR_WAYPOINTS;
    return list.map((wp) => {
      const basePos = resolvedStops[wp.baseOrder] || wp.position;
      return {
        ...wp,
        position: snapPointToPath(basePos, activeRoutePath, 140),
        displayOrder: wp.baseOrder,
      };
    });
  }, [corridorLeg, activeRoutePath]);

  const drawCachedRoute = useCallback(
    (
      googleMap: google.maps.Map,
      cached: CachedRouteData,
      shouldFitBounds = true,
      trafficActive = false
    ) => {
      // Clear any previous polylines so ONLY the sole active corridor route is rendered
      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];

      const casing = new google.maps.Polyline({
        path: cached.path,
        geodesic: true,
        strokeColor: '#064E3B',
        strokeOpacity: trafficActive ? 0.35 : 0.78,
        strokeWeight: trafficActive ? 9 : 9,
        zIndex: 1,
        map: googleMap,
      });

      const primaryLine = new google.maps.Polyline({
        path: cached.path,
        geodesic: true,
        strokeColor: '#10B981',
        strokeOpacity: trafficActive ? 0.25 : 0.96,
        strokeWeight: 5.5,
        zIndex: 2,
        icons: [
          {
            icon: {
              path: google.maps.SymbolPath.FORWARD_CLOSED_ARROW,
              scale: 2.5,
              strokeColor: '#FFFFFF',
              strokeWeight: 1.5,
              fillColor: '#FFFFFF',
              fillOpacity: trafficActive ? 0.85 : 1,
            },
            offset: '70px',
            repeat: '180px',
          },
        ],
        map: googleMap,
      });

      polylinesRef.current = [casing, primaryLine];

      if (shouldFitBounds && cached.viewport) {
        const bounds = new google.maps.LatLngBounds(
          { lat: cached.viewport.south, lng: cached.viewport.west },
          { lat: cached.viewport.north, lng: cached.viewport.east }
        );
        googleMap.fitBounds(bounds, { top: 44, bottom: 32, left: 24, right: 24 });
      }
    },
    []
  );

  // Fetch and cache the clean corridor polyline from Google Maps Routes API
  useEffect(() => {
    if (!map || !routesLib || apiStatus !== APILoadingStatus.LOADED) return;

    const cacheKey = getRouteCacheKey(corridorLeg);
    const existingMain = routeResultCache[cacheKey];

    if (existingMain) {
      const shouldFitOnMount = !persistedMapCamera?.userAdjusted;
      setActiveRoutePath(existingMain.path);
      drawCachedRoute(map, existingMain, shouldFitOnMount, showTrafficLayer);
      onRoutePathReady(existingMain.path);
      onRouteSummary({
        distanceKm: (existingMain.distanceMeters / 1000).toFixed(1),
        durationMins: Math.max(1, Math.round(existingMain.durationMillis / 60000)),
        fromCache: true,
        error: null,
        loading: false,
      });
      return () => {
        polylinesRef.current.forEach((p) => p.setMap(null));
        polylinesRef.current = [];
      };
    }

    let cancelled = false;
    onRouteSummary({
      distanceKm: corridorLeg === 'full' ? '21.6' : corridorLeg === 'return' ? '10.8' : '10.8',
      durationMins: corridorLeg === 'full' ? 59 : corridorLeg === 'return' ? 30 : 29,
      fromCache: false,
      error: null,
      loading: true,
    });

    const extractLatLng = (loc: unknown): google.maps.LatLngLiteral | null => {
      if (!loc || typeof loc !== 'object') return null;
      const obj = loc as { lat?: number | (() => number); lng?: number | (() => number) };
      const lat = typeof obj.lat === 'function' ? obj.lat() : obj.lat;
      const lng = typeof obj.lng === 'function' ? obj.lng() : obj.lng;
      return typeof lat === 'number' && typeof lng === 'number' ? { lat, lng } : null;
    };

    const buildOutboundRequest = (useAddressStrings: boolean): google.maps.routes.ComputeRoutesRequest => ({
      origin: useAddressStrings
        ? '2-296 J.P. Rizal Street, Poblacion, Bauan, Batangas, Philippines'
        : OUTBOUND_FALLBACK_POSITIONS[0],
      destination: OUTBOUND_FALLBACK_POSITIONS[OUTBOUND_FALLBACK_POSITIONS.length - 1],
      intermediates: OUTBOUND_FALLBACK_POSITIONS.slice(1, -1).map((pos) => ({
        location: pos,
      })),
      travelMode: routesLib.TravelMode.DRIVING,
      routingPreference: 'TRAFFIC_UNAWARE',
      polylineQuality: 'HIGH_QUALITY',
      fields: ['path', 'distanceMeters', 'durationMillis', 'viewport', 'legs'],
    });

    const returnRequest: google.maps.routes.ComputeRoutesRequest = {
      origin: RETURN_ROUTING_POSITIONS[0],
      destination: RETURN_ROUTING_POSITIONS[RETURN_ROUTING_POSITIONS.length - 1],
      intermediates: RETURN_ROUTING_POSITIONS.slice(1, -1).map((pos) => ({
        location: pos,
      })),
      travelMode: routesLib.TravelMode.DRIVING,
      routingPreference: 'TRAFFIC_UNAWARE',
      polylineQuality: 'HIGH_QUALITY',
      fields: ['path', 'distanceMeters', 'durationMillis', 'viewport'],
    };

    const ensureOutboundCached = async (): Promise<CachedRouteData | null> => {
      const cached = routeResultCache[getRouteCacheKey('outbound')];
      if (cached) return cached;

      let mainResp: Awaited<ReturnType<typeof routesLib.Route.computeRoutes>>;
      try {
        mainResp = await routesLib.Route.computeRoutes(buildOutboundRequest(true));
      } catch {
        mainResp = await routesLib.Route.computeRoutes(buildOutboundRequest(false));
      }

      const primaryRoute = mainResp.routes?.[0];
      if (!primaryRoute) return null;

      const exactPath: google.maps.LatLngLiteral[] = (primaryRoute.path || []).map((pt) => ({
        lat: Number(pt.lat),
        lng: Number(pt.lng),
      }));

      const resolvedStops: Record<number, google.maps.LatLngLiteral> = {};
      const leg0Start = extractLatLng(primaryRoute.legs?.[0]?.startLocation);
      const leg1Start = extractLatLng(primaryRoute.legs?.[1]?.startLocation);
      if (leg0Start) resolvedStops[1] = leg0Start;
      if (leg1Start) resolvedStops[2] = leg1Start;

      const vp = primaryRoute.viewport;
      const entry: CachedRouteData = {
        path: exactPath,
        distanceMeters: primaryRoute.distanceMeters ?? 10800,
        durationMillis: primaryRoute.durationMillis ?? 1800000,
        viewport: vp ? vp.toJSON() : null,
        resolvedStops,
        cachedAt: Date.now(),
      };
      routeResultCache[getRouteCacheKey('outbound')] = entry;
      saveRouteCacheToStorage(routeResultCache);
      return entry;
    };

    const ensureReturnCached = async (): Promise<CachedRouteData | null> => {
      const cached = routeResultCache[getRouteCacheKey('return')];
      if (cached) return cached;

      const returnResp = await routesLib.Route.computeRoutes(returnRequest);
      const primaryRoute = returnResp.routes?.[0];
      if (!primaryRoute) return null;

      const exactPath: google.maps.LatLngLiteral[] = (primaryRoute.path || []).map((pt) => ({
        lat: Number(pt.lat),
        lng: Number(pt.lng),
      }));

      const vp = primaryRoute.viewport;
      const entry: CachedRouteData = {
        path: exactPath,
        distanceMeters: primaryRoute.distanceMeters ?? 11500,
        durationMillis: primaryRoute.durationMillis ?? 2340000,
        viewport: vp ? vp.toJSON() : null,
        cachedAt: Date.now(),
      };
      routeResultCache[getRouteCacheKey('return')] = entry;
      saveRouteCacheToStorage(routeResultCache);
      return entry;
    };

    const computeAll = async () => {
      try {
        let activeCached: CachedRouteData | null = null;

        if (corridorLeg === 'outbound') {
          activeCached = await ensureOutboundCached();
        } else if (corridorLeg === 'return') {
          activeCached = await ensureReturnCached();
        } else {
          const [outEntry, retEntry] = await Promise.all([
            ensureOutboundCached(),
            ensureReturnCached(),
          ]);
          if (outEntry && retEntry) {
            const combinedVp =
              outEntry.viewport && retEntry.viewport
                ? {
                    south: Math.min(outEntry.viewport.south, retEntry.viewport.south),
                    west: Math.min(outEntry.viewport.west, retEntry.viewport.west),
                    north: Math.max(outEntry.viewport.north, retEntry.viewport.north),
                    east: Math.max(outEntry.viewport.east, retEntry.viewport.east),
                  }
                : outEntry.viewport || retEntry.viewport;

            activeCached = {
              path: [...outEntry.path, ...retEntry.path],
              distanceMeters: outEntry.distanceMeters + retEntry.distanceMeters,
              durationMillis: outEntry.durationMillis + retEntry.durationMillis,
              viewport: combinedVp,
              resolvedStops: outEntry.resolvedStops,
              cachedAt: Date.now(),
            };
            routeResultCache[getRouteCacheKey('full')] = activeCached;
            saveRouteCacheToStorage(routeResultCache);
          } else {
            activeCached = outEntry || retEntry;
          }
        }

        if (cancelled || !isMountedRef.current) return;

        if (!activeCached) {
          onRouteSummary({
            distanceKm: '—',
            durationMins: 0,
            fromCache: false,
            error: 'Google Maps Routes API returned 0 routes for the Bauan – Batangas corridor waypoints.',
            loading: false,
          });
          return;
        }

        const shouldFit = !persistedMapCamera?.userAdjusted;
        setActiveRoutePath(activeCached.path);
        drawCachedRoute(map, activeCached, shouldFit, showTrafficLayer);
        onRoutePathReady(activeCached.path);
        onRouteSummary({
          distanceKm: (activeCached.distanceMeters / 1000).toFixed(1),
          durationMins: Math.max(1, Math.round(activeCached.durationMillis / 60000)),
          fromCache: false,
          error: null,
          loading: false,
        });
      } catch (err: unknown) {
        if (cancelled || !isMountedRef.current) return;
        const errMessage = err instanceof Error ? err.message : String(err);
        if (
          errMessage.includes('RESOURCE_EXHAUSTED') ||
          errMessage.includes('OVER_QUERY_LIMIT') ||
          errMessage.includes('429')
        ) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        }
        onRouteSummary({
          distanceKm: '—',
          durationMins: 0,
          fromCache: false,
          error: `Google Maps Routes API error: ${errMessage}`,
          loading: false,
        });
      }
    };

    computeAll();

    return () => {
      cancelled = true;
      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];
    };
  }, [map, routesLib, apiStatus, corridorLeg, showTrafficLayer, drawCachedRoute, onRoutePathReady, onRouteSummary]);

  // Attach/detach Google Maps TrafficLayer when Traffic mode is toggled
  useEffect(() => {
    if (!map || !mapsLib || apiStatus !== APILoadingStatus.LOADED) return;
    if (!trafficLayerRef.current) {
      trafficLayerRef.current = new mapsLib.TrafficLayer();
    }
    trafficLayerRef.current.setMap(showTrafficLayer ? map : null);

    return () => {
      if (trafficLayerRef.current) {
        trafficLayerRef.current.setMap(null);
      }
    };
  }, [map, mapsLib, apiStatus, showTrafficLayer]);

  // Cost-controlled Routes API TRAFFIC_AWARE + TRAFFIC_ON_POLYLINE query (90s cache, only when Traffic ON & corridor in viewport)
  useEffect(() => {
    if (!showTrafficLayer || !map || !routesLib || apiStatus !== APILoadingStatus.LOADED) {
      return;
    }

    if (trafficSimMode !== 'auto') {
      setTrafficApiStatus('simulated');
      setTrafficError(null);
      return;
    }

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setTrafficApiStatus('offline');
      return;
    }

    const bounds = map.getBounds();
    if (!isCorridorInBounds(bounds, CLEAN_ROUTING_WAYPOINTS)) {
      return;
    }

    const cacheKey = getRoutesTrafficCacheKey(corridorLeg, bounds);
    const cachedTraffic = trafficRoutesCache[cacheKey];
    const now = Date.now();

    if (cachedTraffic && now - cachedTraffic.fetchedAtMs < TRAFFIC_ROUTES_CACHE_TTL_MS) {
      updateLiveRoutesTraffic({ ...cachedTraffic, fromCache: true });
      setTrafficApiStatus('cached');
      setTrafficError(null);
      return;
    }

    let cancelled = false;
    setTrafficApiStatus('loading');

    const buildTrafficRequest = (
      points: google.maps.LatLngLiteral[]
    ): google.maps.routes.ComputeRoutesRequest => ({
      origin: points[0],
      destination: points[points.length - 1],
      intermediates: points.slice(1, -1).map((pos) => ({
        location: pos,
      })),
      travelMode: routesLib.TravelMode.DRIVING,
      routingPreference: 'TRAFFIC_AWARE',
      extraComputations: ['TRAFFIC_ON_POLYLINE'],
      polylineQuality: 'HIGH_QUALITY',
      fields: [
        'path',
        'distanceMeters',
        'durationMillis',
        'staticDurationMillis',
        'speedPaths',
        'viewport',
      ],
    });

    const extractSpeedPaths = (routeObj: google.maps.routes.Route): TrafficSpeedPathSegment[] =>
      (routeObj.speedPaths || []).map((sp) => {
        const mapped = speedReadingToLevel(sp.speed ? String(sp.speed) : 'NORMAL');
        return {
          speed: mapped.speed,
          level: mapped.level,
          path: (sp.path || []).map((pt) => ({
            lat: Number(pt.lat),
            lng: Number(pt.lng),
          })),
        };
      });

    (async () => {
      try {
        const requests =
          corridorLeg === 'outbound'
            ? [buildTrafficRequest(OUTBOUND_FALLBACK_POSITIONS)]
            : corridorLeg === 'return'
            ? [buildTrafficRequest(RETURN_ROUTING_POSITIONS)]
            : [
                buildTrafficRequest(OUTBOUND_FALLBACK_POSITIONS),
                buildTrafficRequest(RETURN_ROUTING_POSITIONS),
              ];

        const responses = await Promise.all(
          requests.map((req) => routesLib.Route.computeRoutes(req))
        );
        if (cancelled || !isMountedRef.current) return;

        const routeObjs = responses
          .map((r) => r.routes?.[0])
          .filter((r): r is google.maps.routes.Route => Boolean(r));

        if (routeObjs.length === 0) {
          setTrafficApiStatus('error');
          setTrafficError('Routes API returned no live traffic segments for this viewport.');
          return;
        }

        const speedPaths = routeObjs.flatMap(extractSpeedPaths);
        const totalDist = routeObjs.reduce((acc, r) => acc + (r.distanceMeters ?? 10800), 0);
        const totalDur = routeObjs.reduce((acc, r) => acc + (r.durationMillis ?? 1800000), 0);
        const totalStatic = routeObjs.reduce(
          (acc, r) => acc + (r.staticDurationMillis ?? r.durationMillis ?? 1620000),
          0
        );

        const summary: RouteLiveTrafficSummary = {
          corridorLeg,
          routeId:
            corridorLeg === 'return'
              ? 'route-batangas-bauan'
              : 'route-bauan-batangas',
          distanceMeters: totalDist,
          durationMillis: totalDur,
          staticDurationMillis: totalStatic,
          speedPaths,
          fetchedAtMs: Date.now(),
          source: 'routes_api',
          fromCache: false,
          error: null,
        };

        trafficRoutesCache[cacheKey] = summary;
        updateLiveRoutesTraffic(summary);
        setTrafficApiStatus('live');
        setTrafficError(null);
      } catch (err: unknown) {
        if (cancelled || !isMountedRef.current) return;
        const msg = err instanceof Error ? err.message : String(err);
        if (
          msg.includes('RESOURCE_EXHAUSTED') ||
          msg.includes('OVER_QUERY_LIMIT') ||
          msg.includes('429')
        ) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        }
        setTrafficApiStatus('error');
        setTrafficError(msg);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [
    showTrafficLayer,
    map,
    routesLib,
    apiStatus,
    corridorLeg,
    trafficSimMode,
    trafficRefreshNonce,
    updateLiveRoutesTraffic,
    setTrafficApiStatus,
    setTrafficError,
  ]);

  // Draw speed-colored polylines over the corridor whenever Traffic mode is active
  useEffect(() => {
    trafficOverlayPolylinesRef.current.forEach((p) => p.setMap(null));
    trafficOverlayPolylinesRef.current = [];

    if (!map || !showTrafficLayer || apiStatus !== APILoadingStatus.LOADED) {
      return;
    }

    const liveLeg = liveRoutesTraffic[corridorLeg];
    const shouldUseLiveSpeedPaths =
      trafficSimMode === 'auto' && liveLeg && liveLeg.speedPaths.length > 0;
    const corridorReferencePath =
      routeResultCache[getRouteCacheKey(corridorLeg)]?.path || activeRoutePath;

    if (shouldUseLiveSpeedPaths) {
      const drawn = liveLeg.speedPaths
        .filter((sp) => sp.path.length > 1)
        .map(
          (sp) =>
            new google.maps.Polyline({
              path: sp.path,
              geodesic: true,
              strokeColor: TRAFFIC_LEVEL_META[sp.level].colorHex,
              strokeOpacity: 0.94,
              strokeWeight: 7,
              zIndex: 6,
              map,
            })
        );
      trafficOverlayPolylinesRef.current = drawn;
    } else {
      const drawn = trafficSegments
        .map((seg) => ({
          ...seg,
          path: clampTrafficSegmentToCorridor(seg.path, corridorReferencePath),
        }))
        .filter((seg) => seg.path.length > 1)
        .map(
          (seg) =>
            new google.maps.Polyline({
              path: seg.path,
              geodesic: true,
              strokeColor: TRAFFIC_LEVEL_META[seg.level].colorHex,
              strokeOpacity: 0.92,
              strokeWeight: 7,
              zIndex: 6,
              map,
            })
        );
      trafficOverlayPolylinesRef.current = drawn;
    }

    return () => {
      trafficOverlayPolylinesRef.current.forEach((p) => p.setMap(null));
      trafficOverlayPolylinesRef.current = [];
    };
  }, [map, showTrafficLayer, apiStatus, corridorLeg, trafficSimMode, liveRoutesTraffic, trafficSegments, activeRoutePath]);

  // Focus & zoom map on hotspot when user selects one from ranked list
  useEffect(() => {
    if (!map || !focusedHotspotId) return;
    const target = hotspotsLive.find((h) => h.id === focusedHotspotId);
    if (!target) return;
    map.panTo({ lat: target.lat, lng: target.lng });
    map.setZoom(15);
    setActiveHotspotInfoId(target.id);
    setActiveStopInfo(null);
    setShowGrandTerminalInfo(false);
    setFocusedHotspotId(null);
  }, [map, focusedHotspotId, hotspotsLive, setFocusedHotspotId]);

  const handleRecenterRoute = () => {
    playChime('click');
    if (!map) return;
    const cached = routeResultCache[getRouteCacheKey(corridorLeg)];
    if (cached?.viewport) {
      const bounds = new google.maps.LatLngBounds(
        { lat: cached.viewport.south, lng: cached.viewport.west },
        { lat: cached.viewport.north, lng: cached.viewport.east }
      );
      map.fitBounds(bounds, { top: 44, bottom: 32, left: 24, right: 24 });
    } else {
      const bounds = new google.maps.LatLngBounds();
      CORRIDOR_WAYPOINTS.forEach((wp) => bounds.extend(wp.position));
      map.fitBounds(bounds, { top: 44, bottom: 32, left: 24, right: 24 });
    }
  };

  if (apiStatus === APILoadingStatus.FAILED || apiStatus === APILoadingStatus.AUTH_FAILURE || mapsErrorBanner) {
    const offlineSnapshot = loadOfflineCorridorStops();
    const fallbackStops =
      corridorLeg === 'outbound'
        ? offlineSnapshot.outboundBauanStops
        : corridorLeg === 'return'
        ? offlineSnapshot.returnBauanStops
        : [...offlineSnapshot.outboundBauanStops, ...offlineSnapshot.returnBauanStops];

    return (
      <div className="w-full h-full overflow-y-auto no-scrollbar p-4 sm:p-5 bg-cyan-50/90 text-cyan-950 flex flex-col justify-between gap-3">
        <div className="bg-white border border-amber-300 rounded-2xl p-3.5 shadow-xs flex items-start gap-2.5">
          <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
          <div className="min-w-0 space-y-0.5">
            <h4 className="font-black text-xs sm:text-sm text-amber-950">
              Map Tile Offline / API Fallback Active ({apiStatus})
            </h4>
            <p className="text-[11px] text-amber-900 break-words">
              {mapsErrorBanner ||
                'Showing locally cached Bauan – San Pascual – Batangas City corridor stops & Bolbok transfer guidance. All route queues, reporting, and simulation controls remain active.'}
            </p>
          </div>
        </div>

        <div className="bg-white border border-cyan-200 rounded-2xl p-3.5 shadow-xs space-y-2.5 flex-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="px-2 py-0.5 rounded bg-cyan-700 text-white text-[10px] font-black uppercase">
              {corridorLeg === 'outbound'
                ? 'OUTBOUND: Bauan → Batangas City'
                : corridorLeg === 'return'
                ? 'RETURN: Batangas City → Bauan'
                : 'FULL LOOP: Bauan ⇄ Batangas City'}
            </span>
            <span className="text-[10px] font-bold text-cyan-700">
              Cached Offline Stop Guide ({fallbackStops.length} Stops)
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px]">
            {fallbackStops.map((stop) => (
              <div
                key={stop.order}
                className={`p-2 rounded-xl border ${
                  stop.is_transfer_hub
                    ? 'bg-amber-50 border-amber-400 text-amber-950'
                    : 'bg-slate-50 border-slate-200 text-slate-800'
                }`}
              >
                <p className="font-extrabold">
                  {stop.order}. {stop.name}
                </p>
                {stop.subtitle && (
                  <p className="text-[10px] text-slate-500 mt-0.5">{stop.subtitle}</p>
                )}
              </div>
            ))}
          </div>

          <div className="p-2.5 rounded-xl bg-amber-100 border border-amber-300 text-[11px] font-semibold text-amber-950 flex items-start gap-1.5">
            <ArrowLeftRight className="w-3.5 h-3.5 text-amber-800 shrink-0 mt-0.5" />
            <span>{offlineSnapshot.bolbokTransferGuidance}</span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="relative w-full h-full">
      <GoogleMap
        mapId="DEMO_MAP_ID"
        defaultCenter={persistedMapCamera?.center || { lat: 13.779, lng: 121.032 }}
        defaultZoom={persistedMapCamera?.zoom || 13}
        gestureHandling="greedy"
        mapTypeControl={false}
        streetViewControl={false}
        fullscreenControl={true}
        zoomControl={true}
        internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
        style={{ width: '100%', height: '100%' }}
        onClick={() => {
          setActiveStopInfo(null);
          setShowGrandTerminalInfo(false);
          setActiveHotspotInfoId(null);
        }}
      >
        {/* Ordered Corridor Waypoint Markers */}
        {orderedLandmarks.map((lm) => {
          const isActiveStop = activeStopInfo?.baseOrder === lm.baseOrder;
          const showInlineLabel = mapZoom >= 15 || isActiveStop;
          const startLoopOffsetClass =
            lm.baseOrder === 1
              ? 'translate-x-2 translate-y-1.5'
              : lm.baseOrder === 20
              ? '-translate-x-2 -translate-y-1.5'
              : '';
          return (
            <AdvancedMarker
              key={`${corridorLeg}-${lm.baseOrder}`}
              position={lm.position}
              zIndex={isActiveStop ? 48 : lm.isTransfer ? 35 : lm.baseOrder === 20 ? 25 : 22}
              title={`${lm.displayOrder}. ${lm.name}`}
              onClick={() => {
                playChime('click');
                setActiveStopInfo(lm);
                setShowGrandTerminalInfo(false);
              }}
            >
              <div
                className={`${startLoopOffsetClass} flex items-center gap-1 rounded-full shadow-md border-2 text-[10px] font-black cursor-pointer transition-transform hover:scale-110 ${
                  showInlineLabel ? 'px-2 py-0.5' : 'p-0.5'
                } ${
                  lm.isTransfer
                    ? 'bg-amber-400 text-slate-950 border-white'
                    : lm.isOriginBauan
                    ? 'bg-emerald-700 text-white border-white'
                    : 'bg-white text-emerald-950 border-emerald-600'
                }`}
              >
                <span
                  className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-black shrink-0 ${
                    lm.isTransfer
                      ? 'bg-slate-950 text-amber-300'
                      : lm.isOriginBauan
                      ? 'bg-white text-emerald-800'
                      : 'bg-emerald-600 text-white'
                  }`}
                >
                  {lm.displayOrder}
                </span>
                {showInlineLabel && (
                  <span className="max-w-[140px] truncate pr-0.5">{lm.shortLabel}</span>
                )}
              </div>
            </AdvancedMarker>
          );
        })}

        {/* Batangas Grand Central Terminal Marker (Compact icon pin when zoomed out to prevent route marker overlap) */}
        <AdvancedMarker
          position={GRAND_TERMINAL_POSITION}
          zIndex={showGrandTerminalInfo ? 46 : 26}
          title="Batangas Grand Central Terminal"
          onClick={() => {
            playChime('click');
            setShowGrandTerminalInfo(true);
            setActiveStopInfo(null);
          }}
        >
          <div
            className={`rounded-xl border-2 shadow-md text-[10px] font-black cursor-pointer flex items-center gap-1 transition-transform hover:scale-105 ${
              mapZoom >= 14 || isBauanTerminal || showGrandTerminalInfo ? 'px-2 py-1' : 'px-1.5 py-1'
            } ${
              !isBauanTerminal
                ? 'bg-cyan-700 text-white border-white'
                : 'bg-slate-900 text-amber-300 border-amber-400'
            }`}
          >
            <Bus className="w-3 h-3 shrink-0" />
            <span>{mapZoom >= 14 || isBauanTerminal || showGrandTerminalInfo ? 'Grand Terminal' : 'GT'}</span>
          </div>
        </AdvancedMarker>

        {/* Route Origin/Landmark Pins */}
        {showBays &&
          activeBayNumbers.map((bNum) => {
            const coord = bayCoordinates[bNum];
            if (!coord) return null;
            const composite = routeComposites.find(
              (c) => (c.activeQueue?.bay_number || 1) === bNum
            );
            const currentStatus =
              composite?.activeQueue?.current_occupancy_status || 'Maluwag';
            const count = composite?.activeQueue?.current_passenger_count || 0;
            const cap = composite?.activeVehicle?.max_passenger_capacity || 18;
            const isSelected = selectedBayNumber === bNum;
            const showFullBay = isSelected || mapZoom >= 15;

            const statusBg = {
              Maluwag: 'bg-emerald-600 border-white text-white',
              Kalahati: 'bg-amber-400 border-white text-slate-950',
              Puno: 'bg-rose-600 border-white text-white',
            }[currentStatus];

            return (
              <AdvancedMarker
                key={`route-pin-${bNum}`}
                position={coord.position}
                zIndex={isSelected ? 55 : 29}
                title={coord.label}
                onClick={() => {
                  playChime('click');
                  onSelectBay(bNum);
                }}
              >
                <div
                  className={`rounded-lg border-2 shadow-md text-[10px] font-black cursor-pointer transition-transform ${
                    showFullBay ? 'px-2 py-1' : 'px-1.5 py-0.5'
                  } ${isSelected ? 'scale-105 ring-2 ring-cyan-300' : 'hover:scale-105'} ${statusBg}`}
                >
                  {showFullBay ? (
                    <>
                      <div>{coord.shortTag}</div>
                      <div className="font-mono text-[9px] opacity-95">
                        {count}/{cap}
                      </div>
                    </>
                  ) : (
                    <span>{coord.shortTag}</span>
                  )}
                </div>
              </AdvancedMarker>
            );
          })}

        {/* Live Approaching PUV Markers (Spaced cleanly between stops & raised slightly above highway line) */}
        {showApproaching &&
          approachingVehicles.map((veh) => {
            const isSelected = selectedVehicle?.vehicleId === veh.vehicleId;
            const cachedMain = routeResultCache[getRouteCacheKey(corridorLeg)];
            const livePos = cachedMain?.path?.length
              ? interpolateAlongPath(cachedMain.path, veh.progressFraction, veh.fallbackLatLng)
              : veh.fallbackLatLng;

            return (
              <AdvancedMarker
                key={veh.vehicleId}
                position={livePos}
                zIndex={isSelected ? 65 : 45}
                title={`${veh.bodyNumber} (${veh.currentEtaMinutes}m ETA)`}
                onClick={() => {
                  playChime('click');
                  onSelectVehicle(veh);
                }}
              >
                <div
                  className={`-translate-y-4 px-2 py-0.5 rounded-full border-2 shadow-md text-[10px] font-black flex items-center gap-1 cursor-pointer transition-transform ${
                    isSelected
                      ? 'bg-cyan-600 text-white border-white scale-110'
                      : 'bg-slate-900 text-emerald-300 border-emerald-400 hover:scale-105'
                  }`}
                >
                  <Bus className="w-3 h-3 shrink-0" />
                  <span className="font-mono">
                    {veh.bodyNumber}
                    {(isSelected || mapZoom >= 14) ? ` · ${veh.currentEtaMinutes}m` : ''}
                  </span>
                </div>
              </AdvancedMarker>
            );
          })}

        {/* Along-Route Merchant Voucher Pins (Offset south of road line; compact icon pin at overview zoom to avoid covering stops) */}
        {showMerchants &&
          merchantPins.map((m) => {
            const isSelected = selectedMerchantVoucher?.campaign_id === m.id;
            const showPromoText = isSelected || mapZoom >= 14;
            return (
              <AdvancedMarker
                key={m.id}
                position={m.position}
                zIndex={isSelected ? 60 : 24}
                title={`${m.name} (${m.discount})`}
                onClick={() => {
                  playChime('click');
                  const fullAd = ads.find((a) => a.discount_code === m.code) || {
                    campaign_id: m.id,
                    merchant_name: m.name,
                    merchant_category: m.category,
                    headline: `${m.discount} Perk at ${m.landmark}`,
                    body_text: `Show screen to cashier for ${m.discount} discount at ${m.landmark}.`,
                    discount_code: m.code,
                    badge_text: m.discount,
                    call_to_action_url: '#voucher',
                    distance_meters: 50,
                    geofence_radius_meters: 300,
                    start_date: new Date().toISOString(),
                    end_date: new Date().toISOString(),
                    is_active: true,
                    click_count: 14,
                    impression_count: 240,
                    stop_landmark: m.landmark,
                  };
                  onSelectMerchant(fullAd);
                }}
              >
                <div
                  className={`translate-y-2 rounded-lg border-2 shadow-md text-[10px] font-black flex items-center gap-1 cursor-pointer transition-transform ${
                    showPromoText ? 'px-2 py-0.5' : 'p-1'
                  } ${
                    isSelected
                      ? 'bg-amber-600 text-white border-white scale-110'
                      : 'bg-amber-400 text-slate-950 border-white hover:scale-105'
                  }`}
                >
                  <Tag className="w-3 h-3 shrink-0" />
                  {showPromoText && <span>{m.discount}</span>}
                </div>
              </AdvancedMarker>
            );
          })}

        {/* Congestion Hotspot Pins (offset slightly NE so numbered corridor stops remain unobstructed) */}
        {showTrafficLayer &&
          hotspotsLive.map((h) => {
            const meta = TRAFFIC_LEVEL_META[h.level];
            const isSelected = activeHotspotInfoId === h.id || selectedHotspotId === h.id;
            return (
              <AdvancedMarker
                key={`hotspot-${h.id}`}
                position={{ lat: h.lat, lng: h.lng }}
                zIndex={isSelected ? 75 : 52}
                title={`${h.name} · Score ${h.congestionScore}/100`}
                onClick={() => {
                  playChime('click');
                  setSelectedHotspotId(h.id);
                  setActiveHotspotInfoId(h.id);
                  setActiveStopInfo(null);
                  setShowGrandTerminalInfo(false);
                }}
              >
                <div
                  className={`translate-x-5 -translate-y-4 px-2 py-1 rounded-xl border-2 border-white shadow-lg text-[10px] font-black text-white flex items-center gap-1 cursor-pointer transition-transform ${
                    isSelected ? 'scale-115 ring-2 ring-cyan-300' : 'hover:scale-105'
                  }`}
                  style={{ backgroundColor: meta.colorHex }}
                >
                  <Flame className="w-3 h-3 shrink-0" />
                  <span className="font-mono tabular-nums">{h.congestionScore}</span>
                  {(isSelected || mapZoom >= 14) && (
                    <span className="max-w-[96px] truncate">{h.shortName}</span>
                  )}
                </div>
              </AdvancedMarker>
            );
          })}

        {/* InfoWindow for Clicked Congestion Hotspot */}
        {showTrafficLayer &&
          activeHotspotInfoId &&
          (() => {
            const hotspot = hotspotsLive.find((h) => h.id === activeHotspotInfoId);
            if (!hotspot) return null;
            const meta = TRAFFIC_LEVEL_META[hotspot.level];
            return (
              <InfoWindow
                position={{ lat: hotspot.lat, lng: hotspot.lng }}
                maxWidth={290}
                onCloseClick={() => setActiveHotspotInfoId(null)}
              >
                <div className="p-1 text-slate-900 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className="px-2 py-0.5 rounded text-white text-[10px] font-black uppercase"
                      style={{ backgroundColor: meta.colorHex }}
                    >
                      {meta.label} · {hotspot.congestionScore}/100
                    </span>
                    <span className="text-[10px] font-semibold text-slate-500">
                      Updated {formatLastUpdatedAgo(hotspot.updatedAtMs, currentTimeMs)}
                    </span>
                  </div>

                  <div>
                    <p className="font-extrabold text-xs text-cyan-950">{hotspot.name}</p>
                    <p className="text-[11px] text-slate-600 tabular-nums">
                      {hotspot.currentSpeedKph} km/h · +{Math.max(1, Math.round(hotspot.delayMinsPerKm * 1.8))} min delay
                    </p>
                  </div>

                  <p className="text-[11px] font-bold text-amber-900 bg-amber-50 border border-amber-200 px-2 py-1 rounded">
                    {hotspot.recurringPeakLabel}
                  </p>

                  {/* Mini Hour-by-Hour Bar Chart */}
                  <div className="bg-slate-50 p-1.5 rounded border border-slate-200">
                    <div className="text-[9px] font-bold text-slate-500 mb-1 flex justify-between">
                      <span>Hourly Profile (5a–9p)</span>
                      <span>{hotspot.nearbyPunoCount} Puno reports</span>
                    </div>
                    <div className="h-12 flex items-end gap-0.5">
                      {hotspot.hourlyProfile.map((pt) => (
                        <div
                          key={pt.hour}
                          className="flex-1 rounded-t-xs"
                          style={{
                            height: `${Math.max(12, pt.score)}%`,
                            backgroundColor: TRAFFIC_LEVEL_META[pt.level].colorHex,
                          }}
                          title={`${pt.label}: ${pt.score}/100`}
                        />
                      ))}
                    </div>
                  </div>

                  <p className="text-[10px] font-semibold text-emerald-800">
                    {hotspot.bestTimeToLeave}
                  </p>
                </div>
              </InfoWindow>
            );
          })()}

        {/* InfoWindow for Ordered BW Stop */}
        {activeStopInfo && (
          <InfoWindow
            position={activeStopInfo.position}
            maxWidth={270}
            onCloseClick={() => setActiveStopInfo(null)}
          >
            {(() => {
              const eta = calculateStopEta(
                userLatLong,
                activeStopInfo.position,
                'Modern_Jeepney',
                currentTimeMs,
                trafficEtaMultiplier
              );
              return (
                <div className="p-1 text-slate-900 space-y-1.5">
                  <div className="flex items-center gap-1.5">
                    <span className="px-1.5 py-0.5 rounded bg-cyan-600 text-white text-[10px] font-black">
                      STOP {activeStopInfo.displayOrder}
                    </span>
                    {activeStopInfo.isTransfer && (
                      <span className="px-1.5 py-0.5 rounded bg-amber-400 text-slate-950 text-[10px] font-black">
                        TRANSFER HUB
                      </span>
                    )}
                    <span
                      className={`px-1.5 py-0.5 rounded text-[10px] font-black ${
                        eta.trafficStatusLabel === 'Slower than usual'
                          ? 'bg-red-100 text-red-900'
                          : 'bg-emerald-100 text-emerald-800'
                      }`}
                    >
                      {eta.trafficStatusLabel}
                    </span>
                  </div>
                  <p className="font-extrabold text-xs">{activeStopInfo.name}</p>
                  <p className="text-[11px] text-slate-600">{activeStopInfo.subtitle}</p>
                  <div className="px-2 py-1 rounded bg-cyan-50 border border-cyan-200 text-[11px] font-bold text-cyan-950">
                    Expected Arrival: {eta.expectedArrivalLabel} ({eta.distanceLabel})
                  </div>
                  {activeStopInfo.transferNote && (
                    <p className="text-[11px] font-semibold text-amber-900 bg-amber-50 p-1.5 rounded border border-amber-200">
                      {activeStopInfo.transferNote}
                    </p>
                  )}
                </div>
              );
            })()}
          </InfoWindow>
        )}

        {/* InfoWindow for Batangas Grand Central Terminal */}
        {showGrandTerminalInfo && (
          <InfoWindow
            position={GRAND_TERMINAL_POSITION}
            maxWidth={260}
            onCloseClick={() => setShowGrandTerminalInfo(false)}
          >
            <div className="p-1 text-slate-900 space-y-1">
              <span className="px-1.5 py-0.5 rounded bg-cyan-800 text-amber-300 text-[10px] font-black inline-block">
                INTERMODAL HUB
              </span>
              <p className="font-extrabold text-xs">Batangas Grand Central Terminal</p>
              <p className="text-[11px] text-slate-600">
                Reached via connecting jeepneys from Across Diversion Road (Bolbok).
              </p>
            </div>
          </InfoWindow>
        )}
      </GoogleMap>

      {/* Floating Traffic Toggle & Collapsible Color Legend inside Map Viewport */}
      <div className="absolute top-3 left-3 z-20 flex flex-col items-start gap-2 max-w-[calc(100%-64px)]">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              playChime('click');
              setShowTrafficLayer(!showTrafficLayer);
            }}
            aria-pressed={showTrafficLayer}
            className={`px-3.5 py-2 min-h-[44px] rounded-xl border shadow-lg text-xs font-black flex items-center gap-2 cursor-pointer transition ${
              showTrafficLayer
                ? 'bg-cyan-700 text-white border-cyan-400'
                : 'bg-white/95 hover:bg-white text-cyan-950 border-cyan-200'
            }`}
          >
            <Activity
              className={`w-4 h-4 shrink-0 ${
                showTrafficLayer ? 'text-emerald-300' : 'text-cyan-600'
              }`}
            />
            <span>Traffic {showTrafficLayer ? 'ON' : 'OFF'}</span>
          </button>

          {showTrafficLayer && (
            <button
              type="button"
              onClick={() => setShowTrafficLegend((v) => !v)}
              className="px-2.5 py-2 min-h-[44px] rounded-xl bg-white/95 hover:bg-white text-cyan-950 border border-cyan-200 shadow-lg text-[11px] font-bold flex items-center gap-1 cursor-pointer"
              title="Toggle traffic legend"
            >
              <Info className="w-3.5 h-3.5 text-cyan-600 shrink-0" />
              <span>{showTrafficLegend ? 'Hide Legend' : 'Legend'}</span>
            </button>
          )}
        </div>

        {showTrafficLayer && showTrafficLegend && (
          <div className="bg-white/95 backdrop-blur-xs border border-slate-200 rounded-xl px-3 py-2 shadow-lg text-[10px] text-slate-800 space-y-1">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 font-bold">
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                Smooth (Luwag)
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-full bg-amber-500" />
                Slow (Kalahati)
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-full bg-red-500" />
                Heavy (Puno)
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-full bg-rose-900" />
                Standstill
              </span>
            </div>
            <div className="text-slate-500 font-semibold flex items-center gap-1.5">
              <span>Last updated {formatLastUpdatedAgo(trafficUpdatedAtMs, currentTimeMs)}</span>
              <span>·</span>
              <span>Tap numbered pins for hourly chart</span>
            </div>
          </div>
        )}
      </div>

      {/* Re-center Route Floating Map Control */}
      <button
        type="button"
        onClick={handleRecenterRoute}
        className="absolute bottom-4 left-3 z-10 px-3 py-2 min-h-[44px] rounded-xl bg-white/95 hover:bg-white text-cyan-950 border border-cyan-200 shadow-lg text-xs font-black flex items-center gap-1.5 cursor-pointer"
        title="Fit Bauan – Batangas Corridor"
      >
        <LocateFixed className="w-4 h-4 text-cyan-600 shrink-0" />
        <span>Fit Corridor</span>
      </button>
    </div>
  );
};

export const TerminalInteractiveMap: React.FC<TerminalInteractiveMapProps> = ({
  onOpenDrawer,
  onOpenReport,
}) => {
  const {
    activeTerminal,
    routeComposites,
    ads,
    selectedMapBay: selectedBayNumber,
    setSelectedMapBay: setSelectedBayNumber,
    playChime,
    showTrafficLayer,
    setShowTrafficLayer,
    trafficEtaMultiplier,
    trafficSegments,
    hotspotsLive,
    trafficUpdatedAtMs,
    currentTimeMs,
    pitchModeEnabled,
  } = useApp();
  const apiKey = useMemo(() => getGoogleMapsApiKey(), []);

  const [showBays, setShowBays] = useState<boolean>(true);
  const [showApproaching, setShowApproaching] = useState<boolean>(true);
  const [showMerchants, setShowMerchants] = useState<boolean>(true);

  const isBauanTerminal = activeTerminal.terminal_id === 'term-bauan-pob';
  const [corridorLeg, setCorridorLeg] = useState<'outbound' | 'return' | 'full'>(() => {
    if (persistedTerminalId === activeTerminal.terminal_id && persistedCorridorLeg) {
      return persistedCorridorLeg;
    }
    return isBauanTerminal ? 'outbound' : 'return';
  });

  useEffect(() => {
    if (persistedTerminalId !== activeTerminal.terminal_id) {
      const nextLeg = isBauanTerminal ? 'outbound' : 'return';
      persistedTerminalId = activeTerminal.terminal_id;
      persistedCorridorLeg = nextLeg;
      setCorridorLeg(nextLeg);
    }
  }, [activeTerminal.terminal_id, isBauanTerminal]);

  const updateCorridorLeg = useCallback((leg: 'outbound' | 'return' | 'full') => {
    persistedCorridorLeg = leg;
    setCorridorLeg(leg);
  }, []);

  const [selectedVehicle, setSelectedVehicle] = useState<ApproachingVehicleTelemetry | null>(null);
  const [selectedMerchantVoucher, setSelectedMerchantVoucher] = useState<Ad_Campaign | null>(null);
  const [redeemVoucherModal, setRedeemVoucherModal] = useState<Ad_Campaign | null>(null);

  const [routeSummary, setRouteSummary] = useState<{
    distanceKm: string;
    durationMins: number;
    fromCache: boolean;
    error: string | null;
    loading: boolean;
  }>({
    distanceKm: '10.8',
    durationMins: 30,
    fromCache: false,
    error: null,
    loading: false,
  });

  const [cachedPathLength, setCachedPathLength] = useState<number>(0);
  const [mapsErrorBanner, setMapsErrorBanner] = useState<string | null>(null);
  const [telemetryTime, setTelemetryTime] = useState<number>(0);

  useEffect(() => {
    const handleMapsErr = (ev: Event) => {
      const customEv = ev as CustomEvent<{ code?: string; message?: string }>;
      if (customEv.detail?.message) {
        setMapsErrorBanner(`${customEv.detail.code || 'MAPS_ERROR'}: ${customEv.detail.message}`);
      }
    };
    window.addEventListener('gmp-maps-error', handleMapsErr);
    return () => window.removeEventListener('gmp-maps-error', handleMapsErr);
  }, []);

  useEffect(() => {
    const timer = setInterval(() => {
      setTelemetryTime((t) => t + 1);
    }, 1500);
    return () => clearInterval(timer);
  }, []);

  const handleRoutePathReady = useCallback((path: google.maps.LatLngLiteral[]) => {
    setCachedPathLength(path.length);
  }, []);

  // Route origin/terminal landmark pins (Bauan -> San Pascual -> Batangas City)
  const bayCoordinates = useMemo<
    Record<number, { position: google.maps.LatLngLiteral; label: string; shortTag: string }>
  >(() => {
    const coords: Record<
      number,
      { position: google.maps.LatLngLiteral; label: string; shortTag: string }
    > = isBauanTerminal
      ? {
          1: {
            position: { lat: 13.7913875, lng: 121.0072969 },
            label: 'Bauan – Batangas (Origin · In front of BPI Bauan)',
            shortTag: 'Bauan–Bat',
          },
          2: {
            position: { lat: 13.7905625, lng: 121.0096406 },
            label: 'Lemery – Batangas (Passing · Petron / BPI Bauan)',
            shortTag: 'Lemery–Bat',
          },
          3: {
            position: { lat: 13.7904625, lng: 121.0111094 },
            label: 'Mabini – Batangas (Passing · Citimart / BPI Bauan)',
            shortTag: 'Mabini–Bat',
          },
        }
      : {
          1: {
            position: { lat: 13.7563625, lng: 121.0579844 },
            label: 'Batangas – Bauan (Baymall / Jollibee Rizal Ave.)',
            shortTag: 'Bat–Bauan',
          },
          2: {
            position: { lat: 13.76415, lng: 121.05595 },
            label: 'Batangas – Lemery (Shell Lawas Terminal)',
            shortTag: 'Bat–Lemery',
          },
          3: {
            position: { lat: 13.756022, lng: 121.051742 },
            label: 'Batangas – Mabini (Total Gas Station / Near BatStateU Pablo Borbon)',
            shortTag: 'Bat–Mabini',
          },
        };
    return coords;
  }, [isBauanTerminal]);

  const activeBayNumbers = useMemo(
    () => Object.keys(bayCoordinates).map((k) => Number(k)),
    [bayCoordinates]
  );

  useEffect(() => {
    if (selectedBayNumber && !bayCoordinates[selectedBayNumber]) {
      setSelectedBayNumber(1);
    }
  }, [bayCoordinates, selectedBayNumber, setSelectedBayNumber]);

  // Approaching live PUVs spaced cleanly between stops along the active green corridor polyline
  const approachingVehicles = useMemo<ApproachingVehicleTelemetry[]>(() => {
    const step = (telemetryTime % 20) / 20;
    const adjust = (baseMins: number) =>
      computeTrafficAdjustedEta({
        baseMinutes: baseMins,
        trafficMultiplier: trafficEtaMultiplier,
      });

    if (corridorLeg === 'outbound') {
      const e1 = adjust(Math.max(1, Math.round(3 - step * 2)));
      const e2 = adjust(Math.max(1, Math.round(4 - step * 2)));
      const e3 = adjust(Math.max(2, Math.round(5 - step * 2)));
      return [
        {
          vehicleId: 'veh-bau-119',
          plateNumber: 'DYB-1192',
          bodyNumber: 'BBJ-119',
          driverName: 'Mario Evangelista',
          routeId: 'route-bauan-batangas',
          routeCode: 'Bauan – Batangas',
          routeName: 'Bauan – Batangas (Originating · BPI Bauan)',
          vehicleType: 'Traditional_Jeepney',
          bayNumber: 1,
          currentEtaMinutes: e1.adjustedMinutes,
          baselineEtaMinutes: e1.baselineMinutes,
          trafficStatusLabel: e1.statusLabel,
          speedKmh: Math.max(8, Math.round(30 / trafficEtaMultiplier)),
          distanceKm: 1.1,
          currentLocationName: 'In front of BPI Bauan → Petron Bauan',
          progressFraction: 0.08 + step * 0.04,
          fallbackLatLng: { lat: 13.7908, lng: 121.0089 },
        },
        {
          vehicleId: 'veh-lem-218',
          plateNumber: 'DXB-2180',
          bodyNumber: 'LBJ-218',
          driverName: 'Berting Hernandez',
          routeId: 'route-lemery-batangas',
          routeCode: 'Lemery – Batangas',
          routeName: 'Lemery – Batangas (Passing · Via Bauan & San Pascual)',
          vehicleType: 'Traditional_Jeepney',
          bayNumber: 2,
          currentEtaMinutes: e2.adjustedMinutes,
          baselineEtaMinutes: e2.baselineMinutes,
          trafficStatusLabel: e2.statusLabel,
          speedKmh: Math.max(9, Math.round(34 / trafficEtaMultiplier)),
          distanceKm: 1.8,
          currentLocationName: 'Past Citimart Bauan → WalterMart San Pascual',
          progressFraction: 0.25 + step * 0.04,
          fallbackLatLng: { lat: 13.7889, lng: 121.0185 },
        },
        {
          vehicleId: 'veh-mab-314',
          plateNumber: 'DXB-3148',
          bodyNumber: 'MBJ-314',
          driverName: 'Mang Carding Morales',
          routeId: 'route-mabini-batangas',
          routeCode: 'Mabini – Batangas',
          routeName: 'Mabini – Batangas (Passing · Via Bauan & San Pascual)',
          vehicleType: 'Traditional_Jeepney',
          bayNumber: 3,
          currentEtaMinutes: e3.adjustedMinutes,
          baselineEtaMinutes: e3.baselineMinutes,
          trafficStatusLabel: e3.statusLabel,
          speedKmh: Math.max(8, Math.round(32 / trafficEtaMultiplier)),
          distanceKm: 2.4,
          currentLocationName: 'San Pascual Public Market → Diversion Road (Bolbok)',
          progressFraction: 0.52 + step * 0.04,
          fallbackLatLng: { lat: 13.7765, lng: 121.0412 },
        },
      ];
    }

    const r1 = adjust(Math.max(1, Math.round(5 - step * 2)));
    const r2 = adjust(Math.max(1, Math.round(3 - step * 2)));
    const r3 = adjust(Math.max(2, Math.round(6 - step * 2)));
    return [
      {
        vehicleId: 'veh-bat-301',
        plateNumber: 'DXA-3015',
        bodyNumber: 'BBJ-301',
        driverName: 'Kuya Aris Atienza',
        routeId: 'route-batangas-bauan',
        routeCode: 'Batangas – Bauan',
        routeName: 'Batangas – Bauan (Baymall / Jollibee Rizal Ave.)',
        vehicleType: 'Modern_Jeepney',
        bayNumber: 1,
        currentEtaMinutes: r1.adjustedMinutes,
        baselineEtaMinutes: r1.baselineMinutes,
        trafficStatusLabel: r1.statusLabel,
        speedKmh: Math.max(8, Math.round(28 / trafficEtaMultiplier)),
        distanceKm: 1.9,
        currentLocationName: 'WalterMart Lawas → Caedo Commercial Center',
        progressFraction: 0.17 + step * 0.04,
        fallbackLatLng: { lat: 13.7655, lng: 121.0558 },
      },
      {
        vehicleId: 'veh-bat-412',
        plateNumber: 'DXB-4129',
        bodyNumber: 'LBJ-412',
        driverName: 'Mang Lando De Torres',
        routeId: 'route-batangas-lemery',
        routeCode: 'Batangas – Lemery',
        routeName: 'Batangas – Lemery (Shell Lawas Terminal)',
        vehicleType: 'Traditional_Jeepney',
        bayNumber: 2,
        currentEtaMinutes: r2.adjustedMinutes,
        baselineEtaMinutes: r2.baselineMinutes,
        trafficStatusLabel: r2.statusLabel,
        speedKmh: Math.max(10, Math.round(38 / trafficEtaMultiplier)),
        distanceKm: 1.4,
        currentLocationName: 'Diversion Road (Bolbok) → San Pascual Public Market',
        progressFraction: 0.48 + step * 0.04,
        fallbackLatLng: { lat: 13.7825, lng: 121.0462 },
      },
      {
        vehicleId: 'veh-bat-519',
        plateNumber: 'DXB-5194',
        bodyNumber: 'MBJ-519',
        driverName: 'Ramoncito Atienza',
        routeId: 'route-batangas-mabini',
        routeCode: 'Batangas – Mabini',
        routeName: 'Batangas – Mabini (Total / BatStateU Pablo Borbon)',
        vehicleType: 'Traditional_Jeepney',
        bayNumber: 3,
        currentEtaMinutes: r3.adjustedMinutes,
        baselineEtaMinutes: r3.baselineMinutes,
        trafficStatusLabel: r3.statusLabel,
        speedKmh: Math.max(10, Math.round(36 / trafficEtaMultiplier)),
        distanceKm: 3.1,
        currentLocationName: 'WalterMart San Pascual → Petron Bauan',
        progressFraction: 0.78 + step * 0.04,
        fallbackLatLng: { lat: 13.7905, lng: 121.0155 },
      },
    ];
  }, [telemetryTime, corridorLeg, trafficEtaMultiplier]);

  // Along-route Merchant Pins offset south of the highway so they never cover stop pins
  const merchantPins = useMemo(
    () => [
      {
        id: 'ad-bauan-lomi',
        name: 'Lomi King Bauan Plaza',
        category: 'Batangas Lomi & Chicharon',
        landmark: 'In front of BPI Bauan / Bauan Plaza',
        discount: 'FREE TOPPINGS',
        code: 'BAUANLOMI',
        position: { lat: 13.7892, lng: 121.0078 },
      },
      {
        id: 'ad-manghinao-bakery',
        name: 'Poblacion Bauan Heritage Panaderia',
        category: 'Bakery & Pastries',
        landmark: 'In front of Petron Bauan / Past Citimart Bauan',
        discount: 'B1T1 BREAD',
        code: 'BONETE2X',
        position: { lat: 13.7891, lng: 121.0124 },
      },
      {
        id: 'ad-sanpascual-lomi',
        name: 'San Pascual Crispy Bagnet Lomi',
        category: 'Lomi & Grill',
        landmark: 'In front of San Pascual Public Market / WalterMart San Pascual',
        discount: '₱25 OFF',
        code: 'SANPASCUAL25',
        position: { lat: 13.7868, lng: 121.0222 },
      },
      {
        id: 'ad-calicanto-bulalo',
        name: 'Caedo–Lawas Bulalo & Goto Express',
        category: 'Native Carinderia',
        landmark: 'Caedo Commercial Center / WalterMart Lawas',
        discount: '₱30 OFF',
        code: 'CAEDOBULALO30',
        position: { lat: 13.7652, lng: 121.0522 },
      },
    ],
    []
  );

  const selectedComposite = useMemo(() => {
    if (!selectedBayNumber) return null;
    return (
      routeComposites.find((c) => (c.activeQueue?.bay_number || 1) === selectedBayNumber) ||
      routeComposites[0]
    );
  }, [selectedBayNumber, routeComposites]);

  return (
    <div className="space-y-4">
      {/* Map Control & Direction Header Bar */}
      <div className="bg-[var(--surface)] p-3.5 sm:p-4 rounded-2xl border border-[var(--line)] shadow-xs space-y-3">
        <div className="flex flex-col gap-3">
          <div className="flex items-start sm:items-center gap-2.5 w-full min-w-0">
            <div className="h-9 w-9 rounded-xl bg-[var(--brand-700)] text-white flex items-center justify-center shrink-0">
              <Compass className="w-5 h-5" />
            </div>
            <div className="min-w-0 flex-1">
              <h3 className="font-bold text-[15px] text-[var(--ink)] flex flex-wrap items-center gap-1.5">
                <span>{activeTerminal.name}</span>
                <span className="bg-[var(--brand-700)] text-white text-[11px] font-semibold px-2 py-0.5 rounded-md shrink-0 tabular-nums">
                  {routeSummary.distanceKm} km
                </span>
              </h3>
              <p className="text-[13px] text-[var(--ink-muted)] tabular-nums">
                {routeSummary.loading
                  ? 'Loading Bauan – San Pascual – Batangas City corridor...'
                  : `${
                      corridorLeg === 'outbound'
                        ? 'Outbound: Bauan → San Pascual → Batangas City'
                        : corridorLeg === 'return'
                        ? 'Return: Batangas City → San Pascual → Bauan'
                        : 'Full loop: Bauan ⇄ San Pascual ⇄ Batangas City'
                    } (~${routeSummary.durationMins} min)`}
              </p>
            </div>
          </div>

          {/* Direction Leg Toggle (Outbound / Return / Full Loop) */}
          <div className="grid grid-cols-3 items-center gap-1 bg-[var(--accent-soft)] border border-[var(--line)] p-1 rounded-xl w-full">
            <button
              type="button"
              onClick={() => {
                playChime('click');
                updateCorridorLeg('outbound');
              }}
              className={`px-2 sm:px-3 py-2 rounded-lg text-[13px] font-semibold transition cursor-pointer min-h-[44px] whitespace-nowrap truncate text-center ${
                corridorLeg === 'outbound'
                  ? 'bg-[var(--brand-700)] text-white shadow-xs'
                  : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
              }`}
            >
              Outbound
            </button>
            <button
              type="button"
              onClick={() => {
                playChime('click');
                updateCorridorLeg('return');
              }}
              className={`px-2 sm:px-3 py-2 rounded-lg text-[13px] font-semibold transition cursor-pointer min-h-[44px] whitespace-nowrap truncate text-center ${
                corridorLeg === 'return'
                  ? 'bg-[var(--brand-700)] text-white shadow-xs'
                  : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
              }`}
            >
              Return
            </button>
            <button
              type="button"
              onClick={() => {
                playChime('click');
                updateCorridorLeg('full');
              }}
              className={`px-2 sm:px-3 py-2 rounded-lg text-[13px] font-semibold transition cursor-pointer min-h-[44px] whitespace-nowrap truncate text-center ${
                corridorLeg === 'full'
                  ? 'bg-[var(--brand-700)] text-white shadow-xs'
                  : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
              }`}
            >
              Full loop
            </button>
          </div>
        </div>

        {/* Layer Filter Buttons */}
        <div className="grid grid-cols-3 sm:flex sm:flex-wrap items-center gap-2 sm:gap-3 text-[13px]">
          <button
            type="button"
            onClick={() => {
              playChime('click');
              setShowBays(!showBays);
            }}
            className={`px-2 sm:px-3 py-2 rounded-xl font-semibold transition flex items-center justify-center gap-1.5 cursor-pointer min-h-[44px] whitespace-nowrap truncate ${
              showBays
                ? 'bg-[var(--brand-700)] text-white shadow-xs'
                : 'bg-[var(--surface-subtle)] text-[var(--ink-muted)] border border-[var(--line)]'
            }`}
          >
            <MapPin className="w-3.5 h-3.5 shrink-0" />
            <span>Routes ({activeBayNumbers.length})</span>
          </button>

          <button
            type="button"
            onClick={() => {
              playChime('click');
              setShowApproaching(!showApproaching);
            }}
            className={`px-2 sm:px-3 py-2 rounded-xl font-semibold transition flex items-center justify-center gap-1.5 cursor-pointer min-h-[44px] whitespace-nowrap truncate ${
              showApproaching
                ? 'bg-[var(--accent)] text-white shadow-xs'
                : 'bg-[var(--surface-subtle)] text-[var(--ink-muted)] border border-[var(--line)]'
            }`}
          >
            <Bus className="w-3.5 h-3.5 shrink-0" />
            <span>Live jeeps ({approachingVehicles.length})</span>
          </button>

          <button
            type="button"
            onClick={() => {
              playChime('click');
              setShowMerchants(!showMerchants);
            }}
            className={`px-2 sm:px-3 py-2 rounded-xl font-semibold transition flex items-center justify-center gap-1.5 cursor-pointer min-h-[44px] whitespace-nowrap truncate ${
              showMerchants
                ? 'bg-[var(--perk)] text-slate-950 font-bold shadow-xs'
                : 'bg-[var(--surface-subtle)] text-[var(--ink-muted)] border border-[var(--line)]'
            }`}
          >
            <Tag className="w-3.5 h-3.5 shrink-0" />
            <span>Perks ({merchantPins.length})</span>
          </button>
        </div>
      </div>

      {/* Non-blocking Diagnostic Banner for Routes API errors (when Map itself loaded) */}
      {routeSummary.error && pitchModeEnabled && (
        <div className="p-3.5 rounded-2xl bg-[var(--warn-bg)] border border-[var(--warn)]/40 text-[var(--warn-text)] text-xs flex items-start gap-2.5 shadow-xs">
          <AlertTriangle className="w-4 h-4 text-[var(--warn)] shrink-0 mt-0.5" />
          <div className="min-w-0">
            <p className="font-bold">
              Routes API Unavailable — Using Cached Stop Coordinates &amp; Live Route Queues
            </p>
            <p className="text-[11px] break-words mt-0.5">{routeSummary.error}</p>
          </div>
        </div>
      )}

      {/* Responsive Split View: Map Viewport + Inspector Card side-by-side on lg: */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-6 items-start">
        {/* Real Google Map Viewport Container */}
        <div className="lg:col-span-7 xl:col-span-8 relative w-full h-[380px] sm:h-[440px] md:h-[500px] lg:h-[580px] rounded-2xl bg-[var(--surface-subtle)] border border-[var(--line)] shadow-sm overflow-hidden">
        {!apiKey ? (
          (() => {
            const offlineSnapshot = loadOfflineCorridorStops();
            const fallbackStops =
              corridorLeg === 'outbound'
                ? offlineSnapshot.outboundBauanStops
                : corridorLeg === 'return'
                ? offlineSnapshot.returnBauanStops
                : [...offlineSnapshot.outboundBauanStops, ...offlineSnapshot.returnBauanStops];
            return (
              <div className="w-full h-full overflow-y-auto no-scrollbar p-4 sm:p-5 bg-[var(--accent-soft)] text-[var(--ink)] space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 bg-[var(--surface)] border border-[var(--line)] rounded-2xl p-3.5 shadow-xs">
                  <div className="flex items-start gap-2.5 min-w-0 flex-1">
                    {pitchModeEnabled ? (
                      <AlertTriangle className="w-5 h-5 text-[var(--warn)] shrink-0 mt-0.5" />
                    ) : (
                      <MapPin className="w-5 h-5 text-[var(--accent)] shrink-0 mt-0.5" />
                    )}
                    <div className="space-y-1 min-w-0">
                      <h4 className="font-bold text-[15px] text-[var(--ink)]">
                        {pitchModeEnabled
                          ? 'Corridor Simulation Map Active (API Key Not Configured)'
                          : 'Bauan ⇄ Batangas Corridor Map'}
                      </h4>
                      <p className="text-[14px] text-[var(--ink-muted)]">
                        Showing Bauan – San Pascual – Batangas City stops &amp; traffic hotspots. Updated{' '}
                        {formatLastUpdatedAgo(trafficUpdatedAtMs, currentTimeMs)}.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      playChime('click');
                      setShowTrafficLayer(!showTrafficLayer);
                    }}
                    className={`px-3.5 py-2 min-h-[44px] rounded-xl text-[14px] font-semibold border flex items-center gap-1.5 cursor-pointer shrink-0 ${
                      showTrafficLayer
                        ? 'bg-[var(--brand-700)] text-white border-[var(--brand-700)]'
                        : 'bg-[var(--surface-subtle)] text-[var(--ink)] border-[var(--line)]'
                    }`}
                  >
                    <Activity className="w-4 h-4 shrink-0" />
                    <span>Traffic {showTrafficLayer ? 'On' : 'Off'}</span>
                  </button>
                </div>

                {showTrafficLayer && (
                  <div className="bg-[var(--surface)] rounded-2xl border border-[var(--line)] p-3 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[12px]">
                      <span className="font-semibold text-[var(--ink)]">
                        Corridor traffic segments
                      </span>
                      <span className="text-[var(--ink-muted)]">
                        Updated {formatLastUpdatedAgo(trafficUpdatedAtMs, currentTimeMs)}
                      </span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {trafficSegments.map((seg) => {
                        const meta = TRAFFIC_LEVEL_META[seg.level];
                        const addedMin = Math.max(1, Math.round(seg.delayMinsPerKm * 1.6));
                        return (
                          <div
                            key={seg.id}
                            className="p-2.5 rounded-xl border border-[var(--line)] bg-[var(--surface-subtle)] flex items-center justify-between gap-2 text-[13px]"
                          >
                            <div className="min-w-0">
                              <p className="font-semibold text-[var(--ink)] truncate">{seg.label}</p>
                              <p className="text-[12px] tabular-nums text-[var(--ink-muted)]">
                                {seg.speedKph} km/h · +{addedMin} min
                              </p>
                            </div>
                            <span
                              className={`px-2 py-0.5 rounded text-[11px] font-semibold border shrink-0 ${meta.badgeClass}`}
                            >
                              {meta.label}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[13px]">
                  {fallbackStops.map((stop) => (
                    <div
                      key={stop.order}
                      className={`p-2.5 rounded-xl border ${
                        stop.is_transfer_hub
                          ? 'bg-[var(--warn-bg)] border-[var(--warn)]/40 text-[var(--warn-text)]'
                          : 'bg-[var(--surface)] border-[var(--line)] text-[var(--ink)]'
                      }`}
                    >
                      <p className="font-semibold">
                        {stop.order}. {stop.name}
                      </p>
                      {stop.subtitle && (
                        <p className="text-[12px] text-[var(--ink-muted)] mt-0.5">{stop.subtitle}</p>
                      )}
                    </div>
                  ))}
                </div>
                <div className="p-3 rounded-xl bg-[var(--warn-bg)] border border-[var(--warn)]/40 text-[13px] font-medium text-[var(--warn-text)] flex items-start gap-2">
                  <ArrowLeftRight className="w-4 h-4 text-[var(--warn)] shrink-0 mt-0.5" />
                  <span>{offlineSnapshot.bolbokTransferGuidance}</span>
                </div>
              </div>
            );
          })()
        ) : (
          <APIProvider apiKey={apiKey} libraries={['maps', 'routes', 'marker']} language="en" region="PH">
            {routeSummary.loading && (
              <div className="absolute top-3 left-1/2 -translate-x-1/2 z-20 px-3 py-1.5 rounded-full bg-white/95 border border-cyan-200 shadow-md text-[11px] font-bold text-cyan-800 flex items-center gap-1.5 pointer-events-none">
                <Loader2 className="w-3.5 h-3.5 animate-spin text-cyan-600" />
                <span>Snapping corridor to Palico–Balayan–Batangas Rd...</span>
              </div>
            )}

            <CorridorMapInner
              corridorLeg={corridorLeg}
              isBauanTerminal={isBauanTerminal}
              showBays={showBays}
              showApproaching={showApproaching}
              showMerchants={showMerchants}
              selectedBayNumber={selectedBayNumber}
              onSelectBay={(bNum) => {
                setSelectedBayNumber(bNum);
                setSelectedVehicle(null);
                setSelectedMerchantVoucher(null);
              }}
              selectedVehicle={selectedVehicle}
              onSelectVehicle={(veh) => {
                setSelectedVehicle(veh);
                setSelectedMerchantVoucher(null);
              }}
              selectedMerchantVoucher={selectedMerchantVoucher}
              onSelectMerchant={(ad) => {
                setSelectedMerchantVoucher(ad);
                setSelectedVehicle(null);
              }}
              approachingVehicles={approachingVehicles}
              bayCoordinates={bayCoordinates}
              activeBayNumbers={activeBayNumbers}
              merchantPins={merchantPins}
              routeComposites={routeComposites}
              ads={ads}
              onRouteSummary={setRouteSummary}
              onRoutePathReady={handleRoutePathReady}
              mapsErrorBanner={mapsErrorBanner}
            />
          </APIProvider>
        )}
      </div>

      {/* Selected Inspector Card (Stacked on Mobile/Tablet, Side-by-Side on Desktop) */}
      <div className="lg:col-span-5 xl:col-span-4 bg-[var(--surface)] text-[var(--ink)] rounded-2xl border border-[var(--line)] shadow-sm p-4 sm:p-5 lg:max-h-[580px] lg:overflow-y-auto no-scrollbar transition-all">
        {selectedComposite && !selectedVehicle && !selectedMerchantVoucher && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-[var(--line)]">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="px-2.5 py-1 rounded-lg font-semibold text-xs bg-[var(--brand-700)] text-white">
                  {selectedComposite.route.is_passing_corridor
                    ? 'Passing jeepney'
                    : 'Origin loading'}
                </span>

                {selectedComposite.route.route_code && (
                  <span
                    className="px-2.5 py-1 rounded-lg text-white font-semibold text-xs"
                    style={{ backgroundColor: selectedComposite.route.line_color || '#0b5c70' }}
                  >
                    {selectedComposite.route.route_code}
                  </span>
                )}

                <OccupancyBadge
                  status={selectedComposite.activeQueue?.current_occupancy_status || 'Maluwag'}
                  size="md"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <span className="px-2 py-0.5 rounded-md bg-[var(--accent-soft)] border border-[var(--line)] text-[var(--ink)] font-semibold text-[12px]">
                  {selectedComposite.confidenceScore.updatedAgoText}
                </span>
                <LiveDispatchIndicator
                  estimatedDispatchTime={selectedComposite.activeQueue?.estimated_dispatch_time}
                  status={selectedComposite.activeQueue?.current_occupancy_status}
                  size="md"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-1 gap-3">
              <div className="md:col-span-2 space-y-2">
                <h4 className="font-bold text-[18px] text-[var(--ink)]">
                  {selectedComposite.route.route_name}
                </h4>
                <p className="text-[14px] text-[var(--ink-muted)]">
                  {selectedComposite.route.origin_name} → {selectedComposite.route.destination_name}
                </p>

                {selectedComposite.route.passing_corridor_note && (
                  <p className="text-[13px] text-[var(--warn-text)] bg-[var(--warn-bg)] border border-[var(--warn)]/40 px-3 py-2 rounded-xl">
                    {selectedComposite.route.passing_corridor_note}
                  </p>
                )}

                <div className="pt-1">
                  <VisualizerBar
                    currentCount={selectedComposite.activeQueue?.current_passenger_count || 0}
                    maxCapacity={
                      selectedComposite.activeVehicle?.max_passenger_capacity || 18
                    }
                    status={selectedComposite.activeQueue?.current_occupancy_status || 'Maluwag'}
                  />
                </div>
              </div>

              <div className="p-3 bg-[var(--surface-subtle)] rounded-2xl border border-[var(--line)] space-y-1.5 text-[14px]">
                <div className="flex items-center justify-between">
                  <span className="text-[var(--ink-muted)]">Vehicle:</span>
                  <span className="font-semibold text-[var(--ink)] tabular-nums">
                    {selectedComposite.activeVehicle?.body_number || 'PUV'}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[var(--ink-muted)]">Plate:</span>
                  <span className="font-semibold text-[var(--accent)] tabular-nums">
                    {selectedComposite.activeVehicle?.plate_number}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[var(--ink-muted)]">Fare:</span>
                  <span className="font-semibold text-[var(--ink)] tabular-nums">
                    ₱{selectedComposite.route.base_fare.toFixed(2)}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row items-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => onOpenDrawer(selectedComposite)}
                className="w-full sm:flex-1 py-3 px-4 rounded-xl bg-[var(--brand-700)] hover:bg-[var(--brand-900)] text-white font-semibold text-[14px] flex items-center justify-center gap-1.5 cursor-pointer min-h-[46px]"
              >
                <span>Fare &amp; Bay Info</span>
                <ArrowRight className="w-4 h-4 shrink-0" />
              </button>

              <button
                type="button"
                onClick={() => onOpenReport(selectedComposite.route.route_id)}
                className="w-full sm:w-auto py-3 px-4 rounded-xl bg-[var(--accent)] text-white font-semibold text-[14px] flex items-center justify-center gap-1.5 cursor-pointer min-h-[46px]"
              >
                <Sparkles className="w-4 h-4 shrink-0" />
                <span>Report seats</span>
              </button>
            </div>
          </div>
        )}

        {selectedVehicle && (
          <div className="space-y-3">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <div className="flex items-center gap-2 min-w-0">
                <span className="p-2 rounded-xl bg-cyan-100 text-cyan-700 shrink-0">
                  <Bus className="w-5 h-5" />
                </span>
                <div className="min-w-0">
                  <h4 className="font-black text-sm text-cyan-950 flex flex-wrap items-center gap-2">
                    <span className="px-2 py-0.5 rounded-md bg-cyan-700 text-white text-[10px] font-black">
                      {selectedVehicle.routeCode}
                    </span>
                    <span>Approaching: {selectedVehicle.bodyNumber}</span>
                    <span className="px-2 py-0.5 rounded-full bg-cyan-600 text-white text-[10px] font-black uppercase font-mono">
                      {selectedVehicle.speedKmh} km/h
                    </span>
                  </h4>
                  <p className="text-xs text-slate-500 truncate">
                    Driver: {selectedVehicle.driverName} • Plate: {selectedVehicle.plateNumber}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setSelectedVehicle(null)}
                aria-label="Close vehicle card"
                className="min-h-[44px] min-w-[44px] rounded-full text-slate-400 hover:text-slate-600 flex items-center justify-center shrink-0 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-1 gap-3 text-xs">
              <div className="p-3 bg-cyan-50 rounded-2xl border border-cyan-200">
                <span className="text-cyan-900/70 block text-[11px]">Current Landmark:</span>
                <span className="font-extrabold text-cyan-950 mt-0.5 block">
                  {selectedVehicle.currentLocationName}
                </span>
              </div>

              <div className="p-3 bg-emerald-50 rounded-2xl border border-emerald-200">
                <span className="text-slate-500 block text-[11px]">
                  Estimated Stop Arrival ({selectedVehicle.trafficStatusLabel}):
                </span>
                <span className="font-extrabold text-emerald-800 text-sm mt-0.5 block">
                  ~{selectedVehicle.currentEtaMinutes} mins ({selectedVehicle.distanceKm} km out)
                </span>
              </div>

              <div className="p-3 bg-slate-50 rounded-2xl border border-slate-200">
                <span className="text-slate-500 block text-[11px]">Route Signboard:</span>
                <span className="font-extrabold text-cyan-950 mt-0.5 block">
                  {selectedVehicle.routeName}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                setSelectedBayNumber(selectedVehicle.bayNumber);
                setSelectedVehicle(null);
              }}
              className="w-full py-3 min-h-[44px] rounded-xl bg-cyan-700 hover:bg-cyan-800 text-white font-bold text-xs flex items-center justify-center gap-1 cursor-pointer"
            >
              <span>View Route Queue Status</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        )}

        {selectedMerchantVoucher && (
          <div className="space-y-3">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <div className="flex items-center gap-2 min-w-0">
                <span className="p-2 rounded-xl bg-amber-100 text-amber-800 shrink-0">
                  <Store className="w-5 h-5" />
                </span>
                <div className="min-w-0">
                  <h4 className="font-black text-sm text-cyan-950 truncate">
                    {selectedMerchantVoucher.merchant_name}
                  </h4>
                  <p className="text-xs text-slate-500 truncate">
                    Alight Landmark: {selectedMerchantVoucher.stop_landmark}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setSelectedMerchantVoucher(null)}
                aria-label="Close merchant voucher"
                className="min-h-[44px] min-w-[44px] rounded-full text-slate-400 hover:text-slate-600 flex items-center justify-center shrink-0 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3 rounded-2xl bg-gradient-to-r from-amber-500/10 via-orange-500/10 to-amber-500/5 border border-amber-300 flex items-center justify-between gap-3 text-xs">
              <div className="min-w-0">
                <p className="font-bold text-slate-800">{selectedMerchantVoucher.headline}</p>
                <p className="text-[11px] text-slate-600">{selectedMerchantVoucher.body_text}</p>
              </div>
              <span className="bg-cyan-800 text-amber-300 px-3 py-1.5 rounded-xl text-xs font-black shrink-0">
                {selectedMerchantVoucher.badge_text || 'PERK'}
              </span>
            </div>

            <button
              type="button"
              onClick={() => setRedeemVoucherModal(selectedMerchantVoucher)}
              className="w-full py-3 min-h-[46px] rounded-xl bg-cyan-600 hover:bg-cyan-700 text-white font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer shadow-md shadow-cyan-600/20"
            >
              <Tag className="w-4 h-4" />
              <span>Claim Perk &amp; Show Barcode</span>
            </button>
          </div>
        )}
      </div>
      </div>

      {redeemVoucherModal && (
        <VoucherRedeemModal
          voucher={redeemVoucherModal}
          onClose={() => setRedeemVoucherModal(null)}
        />
      )}
    </div>
  );
};

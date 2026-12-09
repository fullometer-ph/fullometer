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
  GitBranch,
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

const ROUTE_CACHE_STORAGE_KEY = 'fullometer_bw_route_cache_v6';
const STOP_COORDS_STORAGE_KEY = 'fullometer_bw_stop_coords_v6';
const MAP_CAMERA_STORAGE_KEY = 'fullometer_bw_map_camera_v1';
const ROUTE_CACHE_TTL_MS = 1000 * 60 * 60 * 24; // 24 hours

// Exact 30-Stop Sequence — Outbound (Stops 1–14: Bauan → Batangas City)
const OUTBOUND_WAYPOINTS: CorridorWaypoint[] = [
  {
    baseOrder: 1,
    name: 'In front of BPI Bauan',
    shortLabel: 'BPI Bauan',
    subtitle: '2-296 J.P. Rizal Street, Poblacion, Bauan, Batangas',
    position: { lat: 13.7913875, lng: 121.0072969 },
    isOriginBauan: true,
  },
  {
    baseOrder: 2,
    name: 'In front of Bauan Plaza / In front of Bauan Church',
    shortLabel: 'Bauan Plaza / Church',
    subtitle: '1-9 J.P. Rizal Street, Poblacion, Bauan, Batangas',
    position: { lat: 13.7912, lng: 121.0084 },
    isOriginBauan: true,
  },
  {
    baseOrder: 3,
    name: 'Petron Gas Station',
    shortLabel: 'Petron Bauan',
    subtitle: 'Q2R5+6VC, Bauan - Batangas Provincial Rd, Poblacion, Bauan, 4201 Batangas',
    position: { lat: 13.7905625, lng: 121.0096406 },
  },
  {
    baseOrder: 4,
    name: 'Citimart Bauan',
    shortLabel: 'Citimart Bauan',
    subtitle: 'Q2R6+5CQ Bauan, Batangas',
    position: { lat: 13.7904625, lng: 121.0111094 },
  },
  {
    baseOrder: 5,
    name: 'WalterMart San Pascual',
    shortLabel: 'WalterMart SP',
    subtitle: 'Q2QC+833 San Pascual, Batangas',
    position: { lat: 13.7882625, lng: 121.0201719 },
  },
  {
    baseOrder: 6,
    name: 'In front of San Pascual Market',
    shortLabel: 'San Pascual Market',
    subtitle: 'Q2QC+3G6 San Pascual, Batangas',
    position: { lat: 13.7876625, lng: 121.0212656 },
  },
  {
    baseOrder: 7,
    name: 'Caltex San Pascual',
    shortLabel: 'Caltex SP',
    subtitle: 'Q2JJ+W7W San Pascual, Batangas',
    position: { lat: 13.7823625, lng: 121.0307031 },
  },
  {
    baseOrder: 8,
    name: 'In front of Sports Complex Batangas',
    shortLabel: 'Sports Complex',
    subtitle: 'Q2GV+7V3 Batangas City, Batangas',
    position: { lat: 13.7756375, lng: 121.0446719 },
  },
  {
    baseOrder: 9,
    name: 'Diversion Road',
    shortLabel: 'Diversion Road',
    subtitle: 'Q3C2+7GR Batangas City, Batangas',
    position: { lat: 13.7707375, lng: 121.0512656 },
    isTransfer: true,
    transferNote:
      'Diversion Road transfer hub for connecting jeepneys to Batangas Grand Central Terminal.',
  },
  {
    baseOrder: 10,
    name: 'Caedo Batangas',
    shortLabel: 'Caedo Batangas',
    subtitle: 'Q374+W7J Batangas City, Batangas',
    position: { lat: 13.7648375, lng: 121.0556406 },
  },
  {
    baseOrder: 11,
    name: 'WalterMart Batangas',
    shortLabel: 'WalterMart Batangas',
    subtitle: 'Q374+HHJ Batangas City, Batangas',
    position: { lat: 13.7639625, lng: 121.0563906 },
  },
  {
    baseOrder: 12,
    name: 'Nuciti Central Mall',
    shortLabel: 'Nuciti Central Mall',
    subtitle: 'Q355+X27 Batangas City, Batangas',
    position: { lat: 13.7599125, lng: 121.0575469 },
  },
  {
    baseOrder: 13,
    name: 'Traders',
    shortLabel: 'Traders',
    subtitle: 'Q355+75V Batangas City, Batangas',
    position: { lat: 13.7582375, lng: 121.0579219 },
  },
  {
    baseOrder: 14,
    name: 'Jollibee Batangas',
    shortLabel: 'Jollibee Batangas',
    subtitle: 'Q345+G5X Batangas City, Batangas · [GOING BACK TO BAUAN FROM HERE]',
    position: { lat: 13.7563625, lng: 121.0579844 },
    isTransfer: true,
    transferNote: '[GOING BACK TO BAUAN FROM HERE] — Turnaround point at Rizal Ave into the return loop.',
  },
];

// Exact 30-Stop Sequence — Return Path (Stops 15–30: [GOING BACK TO BAUAN FROM HERE] → [AT BAUAN STARTING POINT AGAIN])
const RETURN_WAYPOINTS: CorridorWaypoint[] = [
  {
    baseOrder: 15,
    name: 'Q344+CMC Batangas City, Batangas',
    shortLabel: 'Q344+CMC',
    subtitle: '[GOING BACK TO BAUAN FROM HERE] · Batangas City',
    position: { lat: 13.7560625, lng: 121.0566406 },
  },
  {
    baseOrder: 16,
    name: 'Q334+JQ6 Batangas City, Batangas',
    shortLabel: 'Q334+JQ6',
    subtitle: 'Batangas City return corridor',
    position: { lat: 13.7540375, lng: 121.0568906 },
  },
  {
    baseOrder: 17,
    name: 'Q334+8CR Batangas City, Batangas',
    shortLabel: 'Q334+8CR',
    subtitle: 'Batangas City return corridor',
    position: { lat: 13.7533625, lng: 121.0560156 },
  },
  {
    baseOrder: 18,
    name: 'Q323+4CX Batangas City, Batangas',
    shortLabel: 'Q323+4CX',
    subtitle: 'Cuta / Wawa return turn',
    position: { lat: 13.7503625, lng: 121.0536094 },
  },
  {
    baseOrder: 19,
    name: 'Q332+MVP Batangas City, Batangas',
    shortLabel: 'Q332+MVP',
    subtitle: 'Sta. Clara / M.H. Del Pilar northbound',
    position: { lat: 13.7542125, lng: 121.0522031 },
  },
  {
    baseOrder: 20,
    name: 'Q342+6QG Batangas City, Batangas',
    shortLabel: 'Q342+6QG',
    subtitle: 'M.H. Del Pilar / Calicanto west',
    position: { lat: 13.7555625, lng: 121.0519531 },
  },
  {
    baseOrder: 21,
    name: 'Q362+9H2 Batangas City, Batangas',
    shortLabel: 'Q362+9H2',
    subtitle: 'Calicanto / Bolbok arterial return',
    position: { lat: 13.7608875, lng: 121.0513906 },
  },
  {
    baseOrder: 22,
    name: 'Q2CX+RW3 Batangas City, Batangas',
    shortLabel: 'Q2CX+RW3',
    subtitle: 'Diversion Road junction (Batangas City)',
    position: { lat: 13.7720125, lng: 121.0497969 },
    isTransfer: true,
    transferNote:
      'Diversion Road return junction connecting passengers from Batangas Grand Central Terminal toward San Pascual & Bauan.',
  },
  {
    baseOrder: 23,
    name: 'Q2GV+8QQ Batangas City, Batangas',
    shortLabel: 'Q2GV+8QQ',
    subtitle: 'Sports Complex westbound',
    position: { lat: 13.7758375, lng: 121.0444844 },
  },
  {
    baseOrder: 24,
    name: 'Q2JJ+W9P San Pascual, Batangas',
    shortLabel: 'Q2JJ+W9P',
    subtitle: 'Caltex San Pascual westbound',
    position: { lat: 13.7823375, lng: 121.0309531 },
  },
  {
    baseOrder: 25,
    name: 'Q2QC+4F9 San Pascual, Batangas',
    shortLabel: 'Q2QC+4F9',
    subtitle: 'San Pascual Market westbound',
    position: { lat: 13.7877875, lng: 121.0212344 },
  },
  {
    baseOrder: 26,
    name: 'Q2QC+83P San Pascual, Batangas',
    shortLabel: 'Q2QC+83P',
    subtitle: 'WalterMart San Pascual westbound',
    position: { lat: 13.7883375, lng: 121.0202031 },
  },
  {
    baseOrder: 27,
    name: 'Q2R6+68H Bauan, Batangas',
    shortLabel: 'Q2R6+68H',
    subtitle: 'Citimart Bauan westbound',
    position: { lat: 13.7905625, lng: 121.0108594 },
  },
  {
    baseOrder: 28,
    name: 'Q2V6+325 Bauan, Batangas',
    shortLabel: 'Q2V6+325',
    subtitle: 'Bauan Poblacion northbound loop',
    position: { lat: 13.7926375, lng: 121.0101094 },
  },
  {
    baseOrder: 29,
    name: 'Q2V4+9WJ Bauan, Batangas',
    shortLabel: 'Q2V4+9WJ',
    subtitle: 'F. Mangobos St / Bauan Municipal Hall',
    position: { lat: 13.7934625, lng: 121.0072656 },
  },
  {
    baseOrder: 30,
    name: 'Q2R4+HW3 Bauan, Batangas',
    shortLabel: 'Q2R4+HW3 (Start)',
    subtitle: '[AT BAUAN STARTING POINT AGAIN]',
    position: { lat: 13.7913875, lng: 121.0072969 },
    isOriginBauan: true,
  },
];

const CORRIDOR_WAYPOINTS: CorridorWaypoint[] = [...OUTBOUND_WAYPOINTS, ...RETURN_WAYPOINTS];

// Outbound routing points (1..14 = 12 intermediates <= 25 Routes API max)
const OUTBOUND_FALLBACK_POSITIONS: google.maps.LatLngLiteral[] = OUTBOUND_WAYPOINTS.map(
  (wp) => wp.position
);

// Return routing points (14 -> 15..30 = 15 intermediates <= 25 Routes API max)
const RETURN_ROUTING_POSITIONS: google.maps.LatLngLiteral[] = [
  OUTBOUND_WAYPOINTS[13].position, // Stop 14: [GOING BACK TO BAUAN FROM HERE]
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
  return `hw-v6-${corridorLeg}`;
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
    { position: google.maps.LatLngLiteral; label: string; isBus?: boolean }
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
        ? [OUTBOUND_WAYPOINTS[13], ...RETURN_WAYPOINTS]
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

  // Fetch and cache the clean BW Line corridor polyline from Google Maps Routes API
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
      distanceKm: corridorLeg === 'full' ? '22.3' : corridorLeg === 'return' ? '11.5' : '10.8',
      durationMins: corridorLeg === 'full' ? 69 : corridorLeg === 'return' ? 39 : 30,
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
      intermediates: OUTBOUND_FALLBACK_POSITIONS.slice(1, -1).map((pos, idx) => ({
        location:
          useAddressStrings && idx === 0
            ? '1-9 J.P. Rizal Street, Poblacion, Bauan, Batangas, Philippines'
            : pos,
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
            error: 'Google Maps Routes API returned 0 routes for the 30-stop BW Line waypoints.',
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
              ? 'route-batangas-bauan-trad'
              : 'route-bauan-bayan-trad',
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
        ? offlineSnapshot.outboundBayanStops
        : corridorLeg === 'return'
        ? offlineSnapshot.returnBayanStops
        : [...offlineSnapshot.outboundBayanStops, ...offlineSnapshot.returnBayanStops];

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
                'Showing locally cached West (BW) Line corridor stops & Bolbok transfer guidance. All bay queues, reporting, and simulation controls remain active.'}
            </p>
          </div>
        </div>

        <div className="bg-white border border-cyan-200 rounded-2xl p-3.5 shadow-xs space-y-2.5 flex-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="px-2 py-0.5 rounded bg-cyan-700 text-white text-[10px] font-black uppercase">
              {corridorLeg === 'outbound'
                ? 'OUTBOUND (1→14): Bauan → Batangas City'
                : corridorLeg === 'return'
                ? 'RETURN (15→30): Going Back to Bauan'
                : 'FULL LOOP (1→30): Bauan → Batangas City → Bauan'}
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
        {/* Ordered 30-Stop Corridor Waypoint Markers (Offsets Stop 1 vs Stop 30 slightly at Bauan Starting Point) */}
        {orderedLandmarks.map((lm) => {
          const isActiveStop = activeStopInfo?.baseOrder === lm.baseOrder;
          const showInlineLabel = mapZoom >= 15 || isActiveStop;
          const startLoopOffsetClass =
            lm.baseOrder === 1
              ? 'translate-x-2 translate-y-1.5'
              : lm.baseOrder === 30
              ? '-translate-x-2 -translate-y-1.5'
              : '';
          return (
            <AdvancedMarker
              key={`${corridorLeg}-${lm.baseOrder}`}
              position={lm.position}
              zIndex={isActiveStop ? 48 : lm.isTransfer ? 35 : lm.baseOrder === 30 ? 25 : 22}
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

        {/* Batangas Grand Central Terminal Marker (Compact icon pin when zoomed out to prevent Bay 1/3 overlap) */}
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

        {/* Loading Bay Pins (Staggered around terminal hub; only active bay shows full detail at overview zoom) */}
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
            const cap =
              composite?.activeVehicle?.max_passenger_capacity || (coord.isBus ? 49 : 18);
            const isSelected = selectedBayNumber === bNum;
            const showFullBay = isSelected || mapZoom >= 15;

            const statusBg = {
              Maluwag: 'bg-emerald-600 border-white text-white',
              Kalahati: 'bg-amber-400 border-white text-slate-950',
              Puno: 'bg-rose-600 border-white text-white',
            }[currentStatus];

            return (
              <AdvancedMarker
                key={`bay-${bNum}`}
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
                  } ${isSelected ? 'scale-105 ring-2 ring-cyan-300' : 'hover:scale-105'} ${
                    coord.isBus
                      ? 'bg-purple-900 text-purple-100 border-purple-200'
                      : statusBg
                  }`}
                >
                  {showFullBay ? (
                    <>
                      <div>{coord.isBus ? `BUS ${bNum}` : `BAY ${bNum}`}</div>
                      <div className="font-mono text-[9px] opacity-95">
                        {count}/{cap}
                      </div>
                    </>
                  ) : (
                    <span>{coord.isBus ? `B${bNum}` : `B${bNum}`}</span>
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
                    <p className="text-[11px] text-slate-600 font-mono">
                      {hotspot.currentSpeedKph} km/h (free-flow {hotspot.freeFlowSpeedKph} km/h) · +
                      {hotspot.delayMinsPerKm.toFixed(1)} min/km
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
                Reached directly by BW-02 Modern Jeepneys or via transfer at Stop 9 (Diversion Road).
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
                Smooth (Maluwag)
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
        title="Fit West (BW) Line Corridor"
      >
        <LocateFixed className="w-4 h-4 text-cyan-600 shrink-0" />
        <span>Fit BW Route</span>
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

  // Loading bay real lat/lng coordinates (staggered around terminal hubs to avoid overlapping pins)
  const bayCoordinates = useMemo<
    Record<number, { position: google.maps.LatLngLiteral; label: string; isBus?: boolean }>
  >(() => {
    const coords: Record<
      number,
      { position: google.maps.LatLngLiteral; label: string; isBus?: boolean }
    > = isBauanTerminal
      ? {
          1: {
            position: { lat: 13.7938, lng: 121.0067 },
            label: 'Bay 1: BW-02 Grand Terminal (Modern)',
          },
          2: {
            position: { lat: 13.7896, lng: 121.0085 },
            label: 'Bay 2: BW-02 Bayan / Rizal Ave (Trad.)',
          },
          3: {
            position: { lat: 13.7938, lng: 121.0105 },
            label: 'Bay 3: BW-05/04 Mabini–Lemery Passing',
          },
          4: {
            position: { lat: 13.7898, lng: 121.0054 },
            label: 'Bay 4: BW-04 Lemery–Grand Terminal Bus',
            isBus: true,
          },
        }
      : {
          1: {
            position: { lat: 13.7931, lng: 121.0596 },
            label: 'Bay 1: BW-02 Bauan Plaza (Modern)',
          },
          2: {
            position: { lat: 13.7544, lng: 121.0604 },
            label: 'Bay 2: BW-02 Bayan–Bauan (Trad.)',
          },
          3: {
            position: { lat: 13.7895, lng: 121.0637 },
            label: 'Bay 3: BW-04/05 Bauan–Lemery Bus',
            isBus: true,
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
      const e4 = adjust(Math.max(2, Math.round(5 - step * 2)));
      return [
        {
          vehicleId: 'veh-app-bau-02',
          plateNumber: 'DYB-1192',
          bodyNumber: 'BW02-119',
          driverName: 'Mario Evangelista',
          routeId: 'route-bauan-bayan-trad',
          routeCode: 'BW-02',
          routeName: 'BW-02: Bauan — Batangas City Bayan',
          vehicleType: 'Traditional_Jeepney',
          bayNumber: 2,
          currentEtaMinutes: e1.adjustedMinutes,
          baselineEtaMinutes: e1.baselineMinutes,
          trafficStatusLabel: e1.statusLabel,
          speedKmh: Math.max(8, Math.round(30 / trafficEtaMultiplier)),
          distanceKm: 1.1,
          currentLocationName: 'Manghinao Bridge Crossing → Bauan Plaza',
          progressFraction: 0.05 + step * 0.04,
          fallbackLatLng: { lat: 13.7928, lng: 121.0025 },
        },
        {
          vehicleId: 'veh-app-bau-01',
          plateNumber: 'DXA-6410',
          bodyNumber: 'BW02-064',
          driverName: 'Efren Dolor',
          routeId: 'route-bauan-grand-modern',
          routeCode: 'BW-02',
          routeName: 'BW-02: Bauan — Batangas Grand Central Terminal',
          vehicleType: 'Modern_Jeepney',
          bayNumber: 1,
          currentEtaMinutes: e2.adjustedMinutes,
          baselineEtaMinutes: e2.baselineMinutes,
          trafficStatusLabel: e2.statusLabel,
          speedKmh: Math.max(9, Math.round(36 / trafficEtaMultiplier)),
          distanceKm: 1.6,
          currentLocationName: 'Between Bauan Plaza & WalterMart San Pascual',
          progressFraction: 0.21 + step * 0.04,
          fallbackLatLng: { lat: 13.7916, lng: 121.0185 },
        },
        {
          vehicleId: 'veh-app-bau-03',
          plateNumber: 'DXB-2280',
          bodyNumber: 'BW05-228',
          driverName: 'Rodelio Ilagan',
          routeId: 'route-bauan-passing-corridor',
          routeCode: 'BW-05 / BW-04',
          routeName: 'BW-05 / BW-04: Passing Mabini & Lemery Corridor',
          vehicleType: 'Traditional_Jeepney',
          bayNumber: 3,
          currentEtaMinutes: e3.adjustedMinutes,
          baselineEtaMinutes: e3.baselineMinutes,
          trafficStatusLabel: e3.statusLabel,
          speedKmh: Math.max(8, Math.round(34 / trafficEtaMultiplier)),
          distanceKm: 2.1,
          currentLocationName: 'Caltex San Pascual → Bolbok Diversion Rd',
          progressFraction: 0.43 + step * 0.04,
          fallbackLatLng: { lat: 13.7825, lng: 121.0462 },
        },
        {
          vehicleId: 'veh-app-bau-04',
          plateNumber: 'NAX-7120',
          bodyNumber: 'BW04-JAM712',
          driverName: 'Rico Marasigan',
          routeId: 'route-bauan-grand-bus',
          routeCode: 'BW-04',
          routeName: 'BW-04: Lemery — Grand Central Terminal Bus',
          vehicleType: 'Provincial_Bus',
          bayNumber: isBauanTerminal ? 4 : 3,
          currentEtaMinutes: e4.adjustedMinutes,
          baselineEtaMinutes: e4.baselineMinutes,
          trafficStatusLabel: e4.statusLabel,
          speedKmh: Math.max(11, Math.round(52 / trafficEtaMultiplier)),
          distanceKm: 3.4,
          currentLocationName: 'Bolbok → Caedo (Calicanto)',
          progressFraction: 0.65 + step * 0.04,
          fallbackLatLng: { lat: 13.7720, lng: 121.0553 },
        },
      ];
    }

    const r1 = adjust(Math.max(1, Math.round(5 - step * 2)));
    const r2 = adjust(Math.max(1, Math.round(3 - step * 2)));
    const r3 = adjust(Math.max(2, Math.round(6 - step * 2)));
    return [
      {
        vehicleId: 'veh-app-bat-02',
        plateNumber: 'DXB-3159',
        bodyNumber: 'BW05-315',
        driverName: 'Mang Lando De Torres',
        routeId: 'route-batangas-bauan-trad',
        routeCode: 'BW-05 / BW-02',
        routeName: 'BW-02 / BW-05: Batangas City Bayan — Bauan Plaza',
        vehicleType: 'Traditional_Jeepney',
        bayNumber: 2,
        currentEtaMinutes: r1.adjustedMinutes,
        baselineEtaMinutes: r1.baselineMinutes,
        trafficStatusLabel: r1.statusLabel,
        speedKmh: Math.max(8, Math.round(28 / trafficEtaMultiplier)),
        distanceKm: 1.9,
        currentLocationName: 'WalterMart Lawas → Caedo (Calicanto)',
        progressFraction: 0.17 + step * 0.04,
        fallbackLatLng: { lat: 13.7655, lng: 121.0558 },
      },
      {
        vehicleId: 'veh-app-bat-01',
        plateNumber: 'DXA-3015',
        bodyNumber: 'BW02-301',
        driverName: 'Kuya Aris Atienza',
        routeId: 'route-batangas-bauan-modern',
        routeCode: 'BW-02',
        routeName: 'BW-02: Grand Central Terminal — Bauan Plaza',
        vehicleType: 'Modern_Jeepney',
        bayNumber: 1,
        currentEtaMinutes: r2.adjustedMinutes,
        baselineEtaMinutes: r2.baselineMinutes,
        trafficStatusLabel: r2.statusLabel,
        speedKmh: Math.max(10, Math.round(40 / trafficEtaMultiplier)),
        distanceKm: 1.4,
        currentLocationName: 'Bolbok Diversion → Caltex San Pascual',
        progressFraction: 0.48 + step * 0.04,
        fallbackLatLng: { lat: 13.7825, lng: 121.0462 },
      },
      {
        vehicleId: 'veh-app-bat-03',
        plateNumber: 'NCL-4082',
        bodyNumber: 'BW04-DLTB408',
        driverName: 'Nestor De Chavez',
        routeId: 'route-batangas-bauan-bus',
        routeCode: 'BW-04',
        routeName: 'BW-04: Grand Terminal — Bauan & Lemery',
        vehicleType: 'Provincial_Bus',
        bayNumber: isBauanTerminal ? 4 : 3,
        currentEtaMinutes: r3.adjustedMinutes,
        baselineEtaMinutes: r3.baselineMinutes,
        trafficStatusLabel: r3.statusLabel,
        speedKmh: Math.max(12, Math.round(58 / trafficEtaMultiplier)),
        distanceKm: 3.1,
        currentLocationName: 'WalterMart San Pascual → Bauan Plaza',
        progressFraction: 0.78 + step * 0.04,
        fallbackLatLng: { lat: 13.7916, lng: 121.0185 },
      },
    ];
  }, [telemetryTime, corridorLeg, isBauanTerminal, trafficEtaMultiplier]);

  // Along-route Merchant Pins offset south of the highway so they never cover stop pins 1–9
  const merchantPins = useMemo(
    () => [
      {
        id: 'ad-manghinao-bakery',
        name: 'Manghinao Heritage Panaderia',
        category: 'Bakery & Pastries',
        landmark: 'Manghinao Bridge Crossing (Stop 1)',
        discount: 'B1T1 BREAD',
        code: 'BONETE2X',
        position: { lat: 13.7912, lng: 120.9964 },
      },
      {
        id: 'ad-bauan-lomi',
        name: 'Lomi King Bauan Plaza',
        category: 'Batangas Lomi & Chicharon',
        landmark: 'Bauan Plaza Terminal (Stop 2)',
        discount: 'FREE TOPPINGS',
        code: 'BAUANLOMI',
        position: { lat: 13.7892, lng: 121.0124 },
      },
      {
        id: 'ad-sanpascual-lomi',
        name: 'San Pascual Crispy Bagnet Lomi',
        category: 'Lomi & Grill',
        landmark: 'San Pascual Palengke / WalterMart (Stop 3)',
        discount: '₱25 OFF',
        code: 'SANPASCUAL25',
        position: { lat: 13.7888, lng: 121.0282 },
      },
      {
        id: 'ad-calicanto-bulalo',
        name: 'Caedo–Lawas Bulalo & Goto Express',
        category: 'Native Carinderia',
        landmark: 'Caedo / WalterMart Lawas (Stops 6–7)',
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
      <div className="bg-white p-3.5 sm:p-4 rounded-2xl border border-slate-200 shadow-xs space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start sm:items-center gap-2.5 min-w-0">
            <div className="h-9 w-9 rounded-xl bg-cyan-600 text-white flex items-center justify-center shrink-0 shadow-md shadow-cyan-600/20">
              <Compass className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="font-extrabold text-xs sm:text-sm text-cyan-950 flex flex-wrap items-center gap-1.5">
                <span className="truncate">{activeTerminal.name}</span>
                <span className="bg-cyan-700 text-white text-[9px] font-black px-2 py-0.5 rounded-md uppercase shrink-0">
                  WEST (BW) LINE • {routeSummary.distanceKm} KM
                </span>
                <span className="bg-emerald-100 text-emerald-800 text-[9px] font-black px-1.5 py-0.5 rounded-md uppercase flex items-center gap-1 shrink-0">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-ping" />
                  Google Maps Live
                </span>
              </h3>
              <p className="text-[11px] text-[#64748B]">
                {routeSummary.loading
                  ? 'Computing exact 30-stop corridor via Google Maps Routes API...'
                  : `${
                      corridorLeg === 'outbound'
                        ? 'Outbound (Stops 1–14): BPI Bauan ➔ Jollibee Batangas'
                        : corridorLeg === 'return'
                        ? 'Return (Stops 15–30): Going Back to Bauan Starting Point'
                        : 'Full Loop (Stops 1–30): Bauan ➔ Batangas City ➔ Bauan'
                    } (~${routeSummary.durationMins} mins${
                      routeSummary.fromCache || cachedPathLength > 0 ? ' • Cached Route' : ''
                    })`}
              </p>
            </div>
          </div>

          {/* Direction Leg Toggle (Outbound 1-14 / Return 15-30 / Full 1-30) */}
          <div className="grid grid-cols-3 sm:flex items-center gap-1.5 bg-cyan-50 border border-cyan-200 p-1 rounded-xl shrink-0">
            <button
              type="button"
              onClick={() => {
                playChime('click');
                updateCorridorLeg('outbound');
              }}
              className={`px-2.5 py-2 rounded-lg text-[11px] font-bold transition cursor-pointer min-h-[44px] sm:min-h-[36px] whitespace-nowrap ${
                corridorLeg === 'outbound'
                  ? 'bg-cyan-600 text-white shadow-xs'
                  : 'text-cyan-950/75 hover:text-cyan-950'
              }`}
            >
              Outbound (1–14)
            </button>
            <button
              type="button"
              onClick={() => {
                playChime('click');
                updateCorridorLeg('return');
              }}
              className={`px-2.5 py-2 rounded-lg text-[11px] font-bold transition cursor-pointer min-h-[44px] sm:min-h-[36px] whitespace-nowrap ${
                corridorLeg === 'return'
                  ? 'bg-cyan-700 text-white shadow-xs'
                  : 'text-cyan-950/75 hover:text-cyan-950'
              }`}
            >
              Return (15–30)
            </button>
            <button
              type="button"
              onClick={() => {
                playChime('click');
                updateCorridorLeg('full');
              }}
              className={`px-2.5 py-2 rounded-lg text-[11px] font-bold transition cursor-pointer min-h-[44px] sm:min-h-[36px] whitespace-nowrap ${
                corridorLeg === 'full'
                  ? 'bg-emerald-700 text-white shadow-xs'
                  : 'text-cyan-950/75 hover:text-cyan-950'
              }`}
            >
              Full Loop (1–30)
            </button>
          </div>
        </div>

        {/* Layer Filter Buttons + Clean Stop Key */}
        <div className="grid grid-cols-3 sm:flex sm:flex-wrap items-center gap-3 text-xs">
          <button
            type="button"
            onClick={() => {
              playChime('click');
              setShowBays(!showBays);
            }}
            className={`px-3 py-2 rounded-xl font-bold transition flex items-center justify-center gap-1.5 cursor-pointer min-h-[44px] whitespace-nowrap ${
              showBays
                ? 'bg-cyan-700 text-white shadow-xs'
                : 'bg-slate-100 text-slate-500 hover:bg-slate-200'
            }`}
          >
            <MapPin className="w-3.5 h-3.5 text-cyan-200 shrink-0" />
            <span>Bays ({activeBayNumbers.length})</span>
          </button>

          <button
            type="button"
            onClick={() => {
              playChime('click');
              setShowApproaching(!showApproaching);
            }}
            className={`px-3 py-2 rounded-xl font-bold transition flex items-center justify-center gap-1.5 cursor-pointer min-h-[44px] whitespace-nowrap ${
              showApproaching
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'bg-slate-100 text-slate-500 hover:bg-slate-200'
            }`}
          >
            <Bus className="w-3.5 h-3.5 text-emerald-100 shrink-0" />
            <span>Live PUV ({approachingVehicles.length})</span>
          </button>

          <button
            type="button"
            onClick={() => {
              playChime('click');
              setShowMerchants(!showMerchants);
            }}
            className={`px-3 py-2 rounded-xl font-bold transition flex items-center justify-center gap-1.5 cursor-pointer min-h-[44px] whitespace-nowrap ${
              showMerchants
                ? 'bg-amber-500 text-slate-950 font-black shadow-xs'
                : 'bg-slate-100 text-slate-500 hover:bg-slate-200'
            }`}
          >
            <Tag className="w-3.5 h-3.5 shrink-0" />
            <span>Perks ({merchantPins.length})</span>
          </button>
        </div>

        {/* Clean Numbered Stop Key (Always readable without crowding map pins) */}
        <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-600">
          <span className="inline-flex items-center gap-1.5 font-extrabold text-emerald-800">
            <span className="w-3 h-1 rounded-full bg-emerald-500 inline-block" />
            {corridorLeg === 'outbound'
              ? 'Outbound (1→14):'
              : corridorLeg === 'return'
              ? 'Going Back to Bauan (14→30):'
              : 'Full 30-Stop Loop (1→30):'}
          </span>
          {(corridorLeg === 'outbound'
            ? OUTBOUND_WAYPOINTS
            : corridorLeg === 'return'
            ? [OUTBOUND_WAYPOINTS[13], ...RETURN_WAYPOINTS]
            : CORRIDOR_WAYPOINTS
          ).map((wp) => (
            <span key={wp.baseOrder} className="whitespace-nowrap">
              <strong className={wp.isTransfer ? 'text-amber-700' : 'text-emerald-700'}>
                {wp.baseOrder}.
              </strong>{' '}
              {wp.shortLabel}
            </span>
          ))}
        </div>
      </div>

      {/* Non-blocking Diagnostic Banner for Routes API errors (when Map itself loaded) */}
      {routeSummary.error && (
        <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-300 text-amber-950 text-xs flex items-start gap-2.5 shadow-xs">
          <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          <div className="min-w-0">
            <p className="font-bold">
              Routes API Unavailable — Using Cached Stop Coordinates &amp; Live Bay Queues
            </p>
            <p className="text-[11px] text-amber-900 break-words mt-0.5">{routeSummary.error}</p>
          </div>
        </div>
      )}

      {/* Real Google Map Viewport Container (CF2: explicit height) */}
      <div className="relative w-full h-[440px] sm:h-[520px] md:h-[580px] rounded-3xl bg-slate-100 border-2 border-slate-200 shadow-lg overflow-hidden">
        {!apiKey ? (
          (() => {
            const offlineSnapshot = loadOfflineCorridorStops();
            const fallbackStops =
              corridorLeg === 'outbound'
                ? offlineSnapshot.outboundBayanStops
                : corridorLeg === 'return'
                ? offlineSnapshot.returnBayanStops
                : [...offlineSnapshot.outboundBayanStops, ...offlineSnapshot.returnBayanStops];
            return (
              <div className="w-full h-full overflow-y-auto no-scrollbar p-4 sm:p-5 bg-cyan-50 text-cyan-950 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 bg-white border border-amber-300 rounded-2xl p-3.5 shadow-xs">
                  <div className="flex items-start gap-2.5 min-w-0 flex-1">
                    <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                    <div className="space-y-1 min-w-0">
                      <h4 className="font-black text-xs sm:text-sm text-amber-950">
                        Corridor Simulation Map Active (API Key Not Configured)
                      </h4>
                      <p className="text-[11px] text-amber-900">
                        Showing locally cached West (BW) Line stops, simulated congestion segments &amp; hotspots. Last updated{' '}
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
                    className={`px-3.5 py-2 min-h-[42px] rounded-xl text-xs font-black border flex items-center gap-1.5 cursor-pointer shrink-0 ${
                      showTrafficLayer
                        ? 'bg-cyan-700 text-white border-cyan-800'
                        : 'bg-cyan-50 text-cyan-950 border-cyan-300'
                    }`}
                  >
                    <Activity className="w-4 h-4 shrink-0" />
                    <span>Traffic {showTrafficLayer ? 'ON' : 'OFF'}</span>
                  </button>
                </div>

                {showTrafficLayer && (
                  <div className="bg-white rounded-2xl border border-slate-200 p-3 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                      <span className="font-black text-cyan-950 uppercase">
                        Live / Simulated BW Segments
                      </span>
                      <span className="text-slate-500">
                        Updated {formatLastUpdatedAgo(trafficUpdatedAtMs, currentTimeMs)}
                      </span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {trafficSegments.map((seg) => {
                        const meta = TRAFFIC_LEVEL_META[seg.level];
                        return (
                          <div
                            key={seg.id}
                            className="p-2 rounded-xl border border-slate-200 bg-slate-50 flex items-center justify-between gap-2 text-[11px]"
                          >
                            <div className="min-w-0">
                              <p className="font-bold text-slate-900 truncate">{seg.label}</p>
                              <p className="text-[10px] font-mono text-slate-600">
                                {seg.speedKph}/{seg.freeFlowSpeedKph} km/h · +{seg.delayMinsPerKm.toFixed(1)}m/km
                              </p>
                            </div>
                            <span
                              className={`px-2 py-0.5 rounded text-[10px] font-black border shrink-0 ${meta.badgeClass}`}
                            >
                              {meta.label} ({seg.congestionScore})
                            </span>
                          </div>
                        );
                      })}
                    </div>
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {hotspotsLive.slice(0, 4).map((h) => (
                        <span
                          key={h.id}
                          className={`px-2 py-0.5 rounded-md border text-[10px] font-bold ${
                            TRAFFIC_LEVEL_META[h.level].badgeClass
                          }`}
                        >
                          {h.shortName}: {h.congestionScore}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px]">
                  {fallbackStops.map((stop) => (
                    <div
                      key={stop.order}
                      className={`p-2 rounded-xl border ${
                        stop.is_transfer_hub
                          ? 'bg-amber-50 border-amber-400 text-amber-950'
                          : 'bg-white border-cyan-200 text-slate-800'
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
            );
          })()
        ) : (
          <APIProvider apiKey={apiKey} libraries={['maps', 'routes', 'marker']} language="en" region="PH">
            {routeSummary.loading && (
              <div className="absolute top-3 left-1/2 -translate-x-1/2 z-20 px-3 py-1.5 rounded-full bg-white/95 border border-cyan-200 shadow-md text-[11px] font-bold text-cyan-800 flex items-center gap-1.5 pointer-events-none">
                <Loader2 className="w-3.5 h-3.5 animate-spin text-cyan-600" />
                <span>Snapping BW Line to Palico–Balayan–Batangas Rd...</span>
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

      {/* Selected Inspector Card (Below Map Canvas) */}
      <div className="bg-white rounded-3xl border border-slate-200 shadow-md p-4 sm:p-5 transition-all">
        {selectedComposite && !selectedVehicle && !selectedMerchantVoucher && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2 flex-wrap">
                <span
                  className={`px-3 py-1 rounded-xl font-black text-xs ${
                    bayCoordinates[selectedComposite.activeQueue?.bay_number || 1]?.isBus
                      ? 'bg-purple-900 text-purple-200 border border-purple-700'
                      : 'bg-cyan-700 text-white'
                  }`}
                >
                  {bayCoordinates[selectedComposite.activeQueue?.bay_number || 1]?.isBus
                    ? `PASSING BUS BAY ${selectedComposite.activeQueue?.bay_number || 4}`
                    : `LOADING BAY ${selectedComposite.activeQueue?.bay_number || 1}`}
                </span>

                {selectedComposite.route.route_code && (
                  <span
                    className="px-2.5 py-1 rounded-xl text-white font-black text-xs"
                    style={{ backgroundColor: selectedComposite.route.line_color || '#0891B2' }}
                  >
                    {selectedComposite.route.route_code} • West (BW) Line
                  </span>
                )}

                {selectedComposite.route.is_passing_corridor ? (
                  <span className="px-2 py-0.5 rounded-lg bg-amber-100 text-amber-950 border border-amber-300 font-extrabold text-[11px] flex items-center gap-1">
                    <GitBranch className="w-3 h-3 text-amber-700" />
                    Passing Corridor • Pre-Loaded
                  </span>
                ) : (
                  <span className="px-2 py-0.5 rounded-lg bg-cyan-50 text-cyan-900 border border-cyan-200 font-extrabold text-[11px]">
                    Direct Origin Bay
                  </span>
                )}

                {selectedComposite.route.bus_company && (
                  <span className="px-2.5 py-1 rounded-xl bg-purple-100 text-purple-900 font-extrabold text-xs flex items-center gap-1 border border-purple-200">
                    <Bus className="w-3.5 h-3.5 text-purple-700" />
                    {selectedComposite.route.bus_company}
                  </span>
                )}

                <OccupancyBadge
                  status={selectedComposite.activeQueue?.current_occupancy_status || 'Maluwag'}
                  size="md"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <span className="px-2 py-0.5 rounded-md bg-cyan-50 border border-cyan-200 text-cyan-900 font-bold text-[10px]">
                  Updated {selectedComposite.confidenceScore.updatedAgoText}
                </span>
                <LiveDispatchIndicator
                  estimatedDispatchTime={selectedComposite.activeQueue?.estimated_dispatch_time}
                  status={selectedComposite.activeQueue?.current_occupancy_status}
                  size="md"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div className="md:col-span-2 space-y-2">
                <h4 className="font-extrabold text-base text-cyan-950">
                  {selectedComposite.route.route_name}
                </h4>
                <p className="text-xs text-slate-500">
                  {selectedComposite.route.origin_name} ➔ {selectedComposite.route.destination_name}
                </p>

                {selectedComposite.route.passing_corridor_note && (
                  <p className="text-[11px] font-semibold text-amber-950 bg-amber-50 border border-amber-200 px-2.5 py-1.5 rounded-xl">
                    {selectedComposite.route.passing_corridor_note} Units arrive with onboard passengers before reaching Bauan Plaza &amp; San Pascual.
                  </p>
                )}

                {selectedComposite.route.stops && selectedComposite.route.stops.length > 0 && (
                  <div className="p-2.5 rounded-xl bg-cyan-50 border border-cyan-200 text-[11px] space-y-1.5">
                    <div className="font-black text-cyan-950 flex flex-wrap items-center justify-between gap-1">
                      <span>
                        {selectedComposite.route.terminal_id === 'term-bauan-pob'
                          ? `OUTBOUND (${selectedComposite.route.stops[0]?.order ?? 1}→${selectedComposite.route.stops[selectedComposite.route.stops.length - 1]?.order ?? selectedComposite.route.stops.length}): Bauan → Batangas City`
                          : `RETURN (${selectedComposite.route.stops[0]?.order ?? 15}→${selectedComposite.route.stops[selectedComposite.route.stops.length - 1]?.order ?? selectedComposite.route.stops.length}): Going Back to Bauan`}
                      </span>
                      <span className="inline-flex items-center gap-1 text-amber-950 bg-amber-100 px-1.5 py-0.5 rounded-md border border-amber-300 text-[10px]">
                        <ArrowLeftRight className="w-3 h-3" />
                        Bolbok Diversion Transfer
                      </span>
                    </div>
                    <p className="text-cyan-950/85 font-medium leading-relaxed">
                      {selectedComposite.route.stops
                        .map((s) => `${s.order}. ${s.name.split('(')[0].trim()}`)
                        .join(' → ')}
                    </p>
                    {selectedComposite.route.stops.some((s) => s.is_transfer_hub) && (
                      <p className="p-2 rounded-lg bg-amber-100 border border-amber-300 text-amber-950 font-semibold text-[11px]">
                        <strong>Grand Terminal Transfer:</strong>{' '}
                        {selectedComposite.route.stops.find((s) => s.is_transfer_hub)?.transfer_note}
                      </p>
                    )}
                  </div>
                )}

                <div className="pt-1">
                  <VisualizerBar
                    currentCount={selectedComposite.activeQueue?.current_passenger_count || 0}
                    maxCapacity={
                      selectedComposite.activeVehicle?.max_passenger_capacity ||
                      (selectedComposite.route.vehicle_type === 'Provincial_Bus' ? 49 : 18)
                    }
                    status={selectedComposite.activeQueue?.current_occupancy_status || 'Maluwag'}
                  />
                </div>
              </div>

              <div className="p-3 bg-slate-50 rounded-2xl border border-slate-200 space-y-1.5 text-xs">
                {selectedComposite.route.bus_company && (
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500">Operator:</span>
                    <span className="font-extrabold text-purple-700 truncate max-w-[140px]">
                      {selectedComposite.route.bus_company}
                    </span>
                  </div>
                )}
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">Vehicle:</span>
                  <span className="font-bold text-slate-900 font-mono">
                    {selectedComposite.activeVehicle?.body_number || 'PUV'}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">Plate:</span>
                  <span className="font-bold text-cyan-700 font-mono">
                    {selectedComposite.activeVehicle?.plate_number}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">Fare:</span>
                  <span className="font-bold text-slate-900">
                    ₱{selectedComposite.route.base_fare.toFixed(2)}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row items-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => onOpenDrawer(selectedComposite)}
                className="w-full sm:flex-1 py-3 px-4 rounded-xl bg-cyan-600 hover:bg-cyan-700 text-white font-bold text-xs flex items-center justify-center gap-1.5 shadow-md shadow-cyan-600/20 cursor-pointer min-h-[46px]"
              >
                <span>View Ordered Stop Timeline &amp; Fare Calculator</span>
                <ArrowRight className="w-4 h-4 shrink-0" />
              </button>

              <button
                type="button"
                onClick={() => onOpenReport(selectedComposite.route.route_id)}
                className="w-full sm:w-auto py-3 px-4 rounded-xl border border-slate-300 hover:bg-cyan-50 text-cyan-950 font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer min-h-[46px]"
              >
                <Sparkles className="w-4 h-4 text-amber-500 shrink-0" />
                <span>Report Capacity</span>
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

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div className="p-3 bg-cyan-50 rounded-2xl border border-cyan-200">
                <span className="text-cyan-900/70 block text-[11px]">Current Landmark:</span>
                <span className="font-extrabold text-cyan-950 mt-0.5 block">
                  {selectedVehicle.currentLocationName}
                </span>
              </div>

              <div className="p-3 bg-emerald-50 rounded-2xl border border-emerald-200">
                <span className="text-slate-500 block text-[11px]">
                  Estimated Bay Arrival ({selectedVehicle.trafficStatusLabel}):
                </span>
                <span className="font-extrabold text-emerald-800 text-sm mt-0.5 block">
                  ~{selectedVehicle.currentEtaMinutes} mins ({selectedVehicle.distanceKm} km out)
                </span>
              </div>

              <div className="p-3 bg-slate-50 rounded-2xl border border-slate-200">
                <span className="text-slate-500 block text-[11px]">Designated Dock:</span>
                <span className="font-extrabold text-cyan-950 mt-0.5 block">
                  Bay {selectedVehicle.bayNumber} ({selectedVehicle.routeName})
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
              <span>View Loading Bay {selectedVehicle.bayNumber} Queue Status</span>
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

      {redeemVoucherModal && (
        <VoucherRedeemModal
          voucher={redeemVoucherModal}
          onClose={() => setRedeemVoucherModal(null)}
        />
      )}
    </div>
  );
};

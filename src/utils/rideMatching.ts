import { Queue_Entry, Route, RouteStop, Terminal, Vehicle } from '../types';
import { calculateHaversineDistanceMeters, LatLngPoint } from './etaCalculator';
import { computeTrafficAdjustedEta } from './trafficEngine';

export const RIDE_UPDATE_COOLDOWN_MS = 90 * 1000; // 90s anti-spam cooldown between live ride updates
export const MAX_RIDE_DURATION_MS = 75 * 60 * 1000; // 75m safe auto-release TTL
export const CORRIDOR_ON_ROUTE_MAX_METERS = 1500;
export const CORRIDOR_OFF_ROUTE_RELEASE_METERS = 1800;

export interface CorridorProximityResult {
  distanceMeters: number;
  isOnCorridor: boolean;
  isFarOffRoute: boolean;
  nearestStopName: string;
  nearestStopOrder: number;
}

/**
 * Shortest distance in meters from point P to segment AB on local equirectangular projection.
 */
function pointToSegmentDistanceMeters(p: LatLngPoint, a: LatLngPoint, b: LatLngPoint): number {
  const cosLat = Math.cos(((a.lat + b.lat) / 2) * (Math.PI / 180));
  const metersPerDegLat = 111320;
  const metersPerDegLng = 111320 * cosLat;

  const ax = 0;
  const ay = 0;
  const bx = (b.lng - a.lng) * metersPerDegLng;
  const by = (b.lat - a.lat) * metersPerDegLat;
  const px = (p.lng - a.lng) * metersPerDegLng;
  const py = (p.lat - a.lat) * metersPerDegLat;

  const abLenSq = bx * bx + by * by;
  if (abLenSq <= 1e-6) {
    return Math.round(Math.hypot(px - ax, py - ay));
  }

  const t = Math.max(0, Math.min(1, (px * bx + py * by) / abLenSq));
  const closestX = ax + t * bx;
  const closestY = ay + t * by;
  return Math.round(Math.hypot(px - closestX, py - closestY));
}

export function evaluateCorridorProximity(params: {
  userLatLong: LatLngPoint;
  route?: Route;
  terminal?: Terminal;
  locationSource: 'simulated' | 'gps' | 'preset';
  isSimulatedInTerminal: boolean;
  selectedTerminalId: string;
}): CorridorProximityResult {
  const {
    userLatLong,
    route,
    terminal,
    locationSource,
    isSimulatedInTerminal,
    selectedTerminalId,
  } = params;

  const stops: RouteStop[] = route?.stops || [];
  let nearestStopName = terminal?.name || 'BW Corridor';
  let nearestStopOrder = 1;
  let minStopDist = Number.POSITIVE_INFINITY;

  for (const stop of stops) {
    const d = calculateHaversineDistanceMeters(userLatLong.lat, userLatLong.lng, stop.lat, stop.lng);
    if (d < minStopDist) {
      minStopDist = d;
      nearestStopName = stop.name;
      nearestStopOrder = stop.order;
    }
  }

  let minSegmentDist = minStopDist;
  for (let i = 0; i < stops.length - 1; i++) {
    const segDist = pointToSegmentDistanceMeters(userLatLong, stops[i], stops[i + 1]);
    if (segDist < minSegmentDist) {
      minSegmentDist = segDist;
    }
  }

  if (terminal) {
    const termDist = calculateHaversineDistanceMeters(
      userLatLong.lat,
      userLatLong.lng,
      terminal.geo_latitude,
      terminal.geo_longitude
    );
    if (termDist < minSegmentDist) {
      minSegmentDist = termDist;
    }
  }

  // In simulated "At Terminal" mode on the matching direction, anchor cleanly to the terminal bay
  if (
    locationSource === 'simulated' &&
    isSimulatedInTerminal &&
    route &&
    route.terminal_id === selectedTerminalId
  ) {
    return {
      distanceMeters: 45,
      isOnCorridor: true,
      isFarOffRoute: false,
      nearestStopName: stops[0]?.name || terminal?.name || 'Terminal Bay',
      nearestStopOrder: stops[0]?.order || 1,
    };
  }

  const resolvedDist = Number.isFinite(minSegmentDist) ? Math.round(minSegmentDist) : 0;

  return {
    distanceMeters: resolvedDist,
    isOnCorridor: resolvedDist <= CORRIDOR_ON_ROUTE_MAX_METERS,
    isFarOffRoute: resolvedDist > CORRIDOR_OFF_ROUTE_RELEASE_METERS,
    nearestStopName,
    nearestStopOrder,
  };
}

export interface MovementConsistencyResult {
  isConsistent: boolean;
  reason?: string;
  impliedSpeedKmh?: number;
}

export function checkMovementConsistency(params: {
  prevLatLong: LatLngPoint;
  prevTimestampIso: string;
  currentLatLong: LatLngPoint;
  nowMs: number;
  locationSource: 'simulated' | 'gps' | 'preset';
  corridorProximity: CorridorProximityResult;
}): MovementConsistencyResult {
  const {
    prevLatLong,
    prevTimestampIso,
    currentLatLong,
    nowMs,
    locationSource,
    corridorProximity,
  } = params;

  if (corridorProximity.isFarOffRoute || !corridorProximity.isOnCorridor) {
    return {
      isConsistent: false,
      reason: `Off-route safeguard: You are ${corridorProximity.distanceMeters}m away from the boarded route corridor.`,
    };
  }

  const prevMs = new Date(prevTimestampIso).getTime();
  const elapsedHours = Math.max(0, nowMs - prevMs) / 3_600_000;
  const movedMeters = calculateHaversineDistanceMeters(
    prevLatLong.lat,
    prevLatLong.lng,
    currentLatLong.lat,
    currentLatLong.lng
  );

  // Only flag implausible teleportation under live GPS mode when moving > 800m at > 115 km/h
  if (locationSource === 'gps' && elapsedHours > 0.001 && movedMeters > 800) {
    const impliedSpeedKmh = (movedMeters / 1000) / elapsedHours;
    if (impliedSpeedKmh > 115) {
      return {
        isConsistent: false,
        impliedSpeedKmh: Math.round(impliedSpeedKmh),
        reason: `Movement consistency check: implausible jump (${Math.round(impliedSpeedKmh)} km/h) detected on GPS.`,
      };
    }
  }

  return { isConsistent: true };
}

export interface ApproachingVehicleMatch {
  queueEntry: Queue_Entry;
  vehicle?: Vehicle;
  route: Route;
  distanceMeters: number;
  etaToUserMinutes: number;
  nearestUserStopName: string;
  isClosestInDirection: boolean;
}

/**
 * Estimates where each queued/approaching vehicle sits relative to the commuter's current
 * location along the active direction, highlighting the closest approaching/passing jeepney.
 */
export function rankApproachingVehicles(params: {
  userLatLong: LatLngPoint;
  routes: Route[];
  queues: Queue_Entry[];
  vehicles: Vehicle[];
  selectedTerminalId: string;
  terminal?: Terminal;
  locationSource: 'simulated' | 'gps' | 'preset';
  isSimulatedInTerminal: boolean;
  currentTimeMs: number;
  trafficEtaMultiplier: number;
}): {
  rankedMatches: ApproachingVehicleMatch[];
  closestJeepney: ApproachingVehicleMatch | null;
  matchByQueueId: Record<string, ApproachingVehicleMatch>;
} {
  const {
    userLatLong,
    routes,
    queues,
    vehicles,
    selectedTerminalId,
    terminal,
    locationSource,
    isSimulatedInTerminal,
    currentTimeMs,
    trafficEtaMultiplier,
  } = params;

  const directionRoutes = routes.filter((r) => r.terminal_id === selectedTerminalId);
  const routeById = new Map<string, Route>();
  directionRoutes.forEach((r) => routeById.set(r.route_id, r));

  const rawMatches: Array<Omit<ApproachingVehicleMatch, 'isClosestInDirection'> & { score: number }> = [];

  for (const q of queues) {
    if (q.dispatch_status === 'Departed' || q.dispatch_status === 'Cancelled') continue;
    const route = routeById.get(q.route_id);
    if (!route) continue;

    const vehicle = vehicles.find((v) => v.vehicle_id === q.vehicle_id);
    const stops = route.stops || [];

    // Find the commuter's nearest stop along this route
    let nearestStop = stops[0];
    let nearestStopIdx = 0;
    let minStopDist = Number.POSITIVE_INFINITY;
    stops.forEach((s, idx) => {
      const d = calculateHaversineDistanceMeters(userLatLong.lat, userLatLong.lng, s.lat, s.lng);
      if (d < minStopDist) {
        minStopDist = d;
        nearestStop = s;
        nearestStopIdx = idx;
      }
    });

    // Estimate the vehicle's anchor point along the corridor
    const originAnchor: LatLngPoint =
      stops[0]
        ? { lat: stops[0].lat, lng: stops[0].lng }
        : terminal
        ? { lat: terminal.geo_latitude, lng: terminal.geo_longitude }
        : userLatLong;

    // Slight upstream offset for Next_In_Line & Waiting_In_Holding so distance reflects arrival order
    const statusOffsetMeters =
      q.dispatch_status === 'Active_Boarding'
        ? 0
        : q.dispatch_status === 'Next_In_Line'
        ? 350
        : 850;

    const baseDist =
      locationSource === 'simulated' && isSimulatedInTerminal
        ? 45 + statusOffsetMeters
        : calculateHaversineDistanceMeters(
            userLatLong.lat,
            userLatLong.lng,
            originAnchor.lat,
            originAnchor.lng
          ) + statusOffsetMeters;

    const rawDispatchMins = Math.max(
      1,
      Math.round((new Date(q.estimated_dispatch_time).getTime() - currentTimeMs) / 60000)
    );
    const stopCumulativeMins =
      nearestStop && nearestStopIdx > 0 ? Math.max(0, nearestStop.cumulative_minutes - (stops[0]?.cumulative_minutes || 0)) : 0;

    const rawArrivalMins =
      locationSource === 'simulated' && isSimulatedInTerminal
        ? q.dispatch_status === 'Active_Boarding'
          ? 1
          : rawDispatchMins
        : Math.max(1, rawDispatchMins + Math.round(stopCumulativeMins * 0.45));

    const trafficAdjusted = computeTrafficAdjustedEta({
      baseMinutes: rawArrivalMins,
      trafficMultiplier: trafficEtaMultiplier,
    });

    // Prefer jeepneys with available seats when ranking closest quick-select
    const isJeepney = route.vehicle_type !== 'Provincial_Bus';
    const isFull = q.current_occupancy_status === 'Puno';
    const passingBonus = route.is_passing_corridor && q.dispatch_status === 'Active_Boarding' ? -120 : 0;
    const statusPenalty =
      q.dispatch_status === 'Active_Boarding' ? 0 : q.dispatch_status === 'Next_In_Line' ? 600 : 1400;
    const fullPenalty = isFull ? 900 : 0;
    const busPenalty = isJeepney ? 0 : 1200;

    const score =
      baseDist +
      trafficAdjusted.adjustedMinutes * 180 +
      statusPenalty +
      fullPenalty +
      busPenalty +
      passingBonus;

    rawMatches.push({
      queueEntry: q,
      vehicle,
      route,
      distanceMeters: Math.round(baseDist),
      etaToUserMinutes: trafficAdjusted.adjustedMinutes,
      nearestUserStopName: nearestStop?.name || terminal?.name || 'Active Corridor Stop',
      score,
    });
  }

  rawMatches.sort((a, b) => a.score - b.score);

  const closestQueueId = rawMatches[0]?.queueEntry.queue_id;
  const rankedMatches: ApproachingVehicleMatch[] = rawMatches.map((m) => ({
    queueEntry: m.queueEntry,
    vehicle: m.vehicle,
    route: m.route,
    distanceMeters: m.distanceMeters,
    etaToUserMinutes: m.etaToUserMinutes,
    nearestUserStopName: m.nearestUserStopName,
    isClosestInDirection: m.queueEntry.queue_id === closestQueueId,
  }));

  const matchByQueueId: Record<string, ApproachingVehicleMatch> = {};
  rankedMatches.forEach((m) => {
    matchByQueueId[m.queueEntry.queue_id] = m;
  });

  return {
    rankedMatches,
    closestJeepney: rankedMatches[0] || null,
    matchByQueueId,
  };
}

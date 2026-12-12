import {
  Occupancy_Report,
  Queue_Entry,
  Route,
  RouteLiveTrafficSummary,
  TrafficCongestionLevel,
  TrafficHotspot,
  TrafficHotspotLive,
  TrafficHourlyPoint,
  TrafficSegmentTelemetry,
  TrafficSimulationMode,
  TrafficSnapshot,
} from '../types';
import {
  BW_CORRIDOR_SEGMENTS,
  BW_TRAFFIC_HOTSPOTS,
  createSeededTrafficSnapshots,
} from '../data/trafficHotspots';

export const TRAFFIC_SNAPSHOTS_STORAGE_KEY = 'fullometer_traffic_snapshots_v1';
export const TRAFFIC_ROUTES_CACHE_TTL_MS = 90_000; // 90s cache (60-120s window) to control Routes API costs
export const TRAFFIC_SNAPSHOT_INTERVAL_MS = 5 * 60_000; // Store snapshots every 5 mins

export const TRAFFIC_LEVEL_META: Record<
  TrafficCongestionLevel,
  {
    label: string;
    puvParity: string;
    colorHex: string;
    badgeClass: string;
    dotClass: string;
    textClass: string;
  }
> = {
  smooth: {
    label: 'Normal',
    puvParity: 'Maluwag',
    colorHex: '#16A34A',
    badgeClass: 'bg-[#EAFBF0] text-[#166534] border-[#BBF7D0]',
    dotClass: 'bg-[#16A34A]',
    textClass: 'text-[#166534]',
  },
  slow: {
    label: 'Slow',
    puvParity: 'Kalahati',
    colorHex: '#F5B53D',
    badgeClass: 'bg-[#FEF7E6] text-[#92400E] border-[#FDE68A]',
    dotClass: 'bg-[#F5B53D]',
    textClass: 'text-[#92400E]',
  },
  heavy: {
    label: 'Heavy',
    puvParity: 'Puno',
    colorHex: '#E5533D',
    badgeClass: 'bg-[#FDECEC] text-[#991B1B] border-[#FECACA]',
    dotClass: 'bg-[#E5533D]',
    textClass: 'text-[#991B1B]',
  },
  standstill: {
    label: 'Heavy',
    puvParity: 'Puno',
    colorHex: '#E5533D',
    badgeClass: 'bg-[#FDECEC] text-[#991B1B] border-[#FECACA]',
    dotClass: 'bg-[#E5533D]',
    textClass: 'text-[#991B1B]',
  },
};

export function scoreToTrafficLevel(score: number): TrafficCongestionLevel {
  if (score >= 60) return 'heavy';
  if (score >= 34) return 'slow';
  return 'smooth';
}

export function formatLastUpdatedAgo(updatedAtMs: number, nowMs: number): string {
  const diffSec = Math.max(0, Math.floor((nowMs - updatedAtMs) / 1000));
  if (diffSec < 45) return 'just now';
  const mins = Math.floor(diffSec / 60);
  if (mins === 1) return '1 min ago';
  if (mins < 60) return `${mins} mins ago`;
  const hrs = Math.floor(mins / 60);
  return `${hrs}h ago`;
}

export function formatHourShort(hour: number): string {
  if (hour === 0) return '12a';
  if (hour === 12) return '12p';
  return hour < 12 ? `${hour}a` : `${hour - 12}p`;
}

export function loadTrafficSnapshots(): TrafficSnapshot[] {
  if (typeof window === 'undefined') return createSeededTrafficSnapshots();
  try {
    const raw = window.localStorage.getItem(TRAFFIC_SNAPSHOTS_STORAGE_KEY);
    if (!raw) {
      const seeded = createSeededTrafficSnapshots();
      window.localStorage.setItem(TRAFFIC_SNAPSHOTS_STORAGE_KEY, JSON.stringify(seeded));
      return seeded;
    }
    const parsed = JSON.parse(raw) as TrafficSnapshot[];
    if (!Array.isArray(parsed) || parsed.length === 0) {
      return createSeededTrafficSnapshots();
    }
    // Keep only snapshots younger than 28 days (compliant local telemetry window)
    const cutoff = Date.now() - 28 * 24 * 3600 * 1000;
    const valid = parsed.filter((s) => {
      const ts = new Date(s.timestampIso).getTime();
      return !Number.isNaN(ts) && ts >= cutoff;
    });
    return valid.length > 0 ? valid : createSeededTrafficSnapshots();
  } catch {
    return createSeededTrafficSnapshots();
  }
}

export function saveTrafficSnapshots(snapshots: TrafficSnapshot[]): void {
  if (typeof window === 'undefined') return;
  try {
    // Cap stored snapshots at 480 records (~200KB max)
    const trimmed = snapshots.slice(-480);
    window.localStorage.setItem(TRAFFIC_SNAPSHOTS_STORAGE_KEY, JSON.stringify(trimmed));
  } catch {
    // Ignore storage quota errors
  }
}

function getSimModeBaseFactor(mode: TrafficSimulationMode, currentHour: number, baseline: number): number {
  switch (mode) {
    case 'smooth':
      return 18 + Math.round((baseline % 12) * 0.6);
    case 'slow':
      return 44 + Math.round((baseline % 14) * 0.8);
    case 'heavy':
      return 68 + Math.round((baseline % 16) * 0.8);
    case 'standstill':
      return 86 + Math.round((baseline % 10) * 0.7);
    case 'auto':
    default: {
      // If hour is outside 5..21, return moderate active corridor baseline blended with current time
      const fallback = currentHour >= 7 && currentHour <= 9 ? 70 : currentHour >= 17 && currentHour <= 19 ? 76 : 42;
      return baseline || fallback;
    }
  }
}

/**
 * Compute congestion score (0-100) from:
 *  (a) current speed vs free-flow speed (0-45 pts)
 *  (b) delay in minutes per km (0-30 pts)
 *  (c) nearby crowdsourced Puno reports & queue pressure (0-25 pts)
 */
export function calculateCongestionScoreFromMetrics(params: {
  currentSpeedKph: number;
  freeFlowSpeedKph: number;
  nearbyPunoCount: number;
  nearbyQueueCount: number;
}): { score: number; delayMinsPerKm: number } {
  const { currentSpeedKph, freeFlowSpeedKph, nearbyPunoCount, nearbyQueueCount } = params;
  const safeFreeFlow = Math.max(15, freeFlowSpeedKph);
  const safeCurrent = Math.max(4, Math.min(safeFreeFlow, currentSpeedKph));

  // (a) Speed reduction ratio (0..45 pts)
  const speedDropRatio = Math.max(0, 1 - safeCurrent / safeFreeFlow);
  const speedPoints = Math.min(45, speedDropRatio * 56);

  // (b) Delay per km in minutes (0..30 pts; 2.5+ min/km delay saturates)
  const freeFlowMinPerKm = 60 / safeFreeFlow;
  const currentMinPerKm = 60 / safeCurrent;
  const delayMinsPerKm = Number(Math.max(0, currentMinPerKm - freeFlowMinPerKm).toFixed(2));
  const delayPoints = Math.min(30, (delayMinsPerKm / 2.6) * 30);

  // (c) Crowdsourced Puno reports + active queue density (0..25 pts)
  const crowdPoints = Math.min(25, nearbyPunoCount * 5.5 + Math.max(0, nearbyQueueCount - 1) * 3.5);

  const score = Math.max(5, Math.min(100, Math.round(speedPoints + delayPoints + crowdPoints)));
  return { score, delayMinsPerKm };
}

export function buildHourlyProfileForHotspot(
  hotspot: TrafficHotspot,
  snapshots: TrafficSnapshot[],
  currentScore?: number,
  currentHour?: number
): TrafficHourlyPoint[] {
  const hours = [5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21];
  const byHour: Record<number, number[]> = {};
  snapshots.forEach((snap) => {
    if (snap.hotspotId === hotspot.id) {
      if (!byHour[snap.hourOfDay]) byHour[snap.hourOfDay] = [];
      byHour[snap.hourOfDay].push(snap.congestionScore);
    }
  });

  return hours.map((hr) => {
    const snapVals = byHour[hr] || [];
    const base = hotspot.hourlyBaselineScores[hr] ?? 35;
    const avgSnap =
      snapVals.length > 0
        ? Math.round(snapVals.reduce((acc, v) => acc + v, 0) / snapVals.length)
        : base;
    let score = Math.round(base * 0.55 + avgSnap * 0.45);
    if (typeof currentScore === 'number' && hr === currentHour) {
      score = currentScore;
    }
    return {
      hour: hr,
      label: formatHourShort(hr),
      score,
      level: scoreToTrafficLevel(score),
      isPeak: hotspot.recurringPeakHours.includes(hr) || score >= 65,
    };
  });
}

export function computeHotspotsLive(params: {
  queues: Queue_Entry[];
  reports: Occupancy_Report[];
  liveRoutesTraffic: Record<string, RouteLiveTrafficSummary>;
  trafficSimMode: TrafficSimulationMode;
  snapshots: TrafficSnapshot[];
  updatedAtMs: number;
  nowMs: number;
}): TrafficHotspotLive[] {
  const { queues, reports, liveRoutesTraffic, trafficSimMode, snapshots, updatedAtMs, nowMs } =
    params;

  const nowDate = new Date(nowMs);
  const currentHour = nowDate.getHours();

  // Compute live speed ratio from Routes API (if available & auto mode)
  const routeSummaries = Object.values(liveRoutesTraffic);
  let liveDelayRatio: number | null = null;
  if (trafficSimMode === 'auto' && routeSummaries.length > 0) {
    const primary = routeSummaries[0];
    if (primary.staticDurationMillis > 0 && primary.durationMillis > 0) {
      liveDelayRatio = primary.durationMillis / primary.staticDurationMillis;
    }
  }

  // Count recent valid Puno reports (last 30 mins)
  const recentValidReports = reports.filter((r) => {
    if (!r.is_valid || r.flagged_inaccurate) return false;
    const ageMs = nowMs - new Date(r.timestamp).getTime();
    return ageMs <= 30 * 60 * 1000;
  });

  const totalPunoReports = recentValidReports.filter((r) => r.reported_occupancy === 'Puno').length;
  const activePunoQueues = queues.filter(
    (q) => q.dispatch_status === 'Active_Boarding' && q.current_occupancy_status === 'Puno'
  ).length;
  const totalActiveQueues = queues.filter((q) => q.dispatch_status === 'Active_Boarding').length;

  const hotspotsLive = BW_TRAFFIC_HOTSPOTS.map((h, idx) => {
    const baselineHourScore = h.hourlyBaselineScores[currentHour] ?? 42;
    let targetSeverity = getSimModeBaseFactor(trafficSimMode, currentHour, baselineHourScore);

    // Blend live Google Routes API delay ratio when in auto mode
    if (trafficSimMode === 'auto' && liveDelayRatio !== null) {
      const apiScore = Math.max(12, Math.min(96, Math.round((liveDelayRatio - 0.88) * 115)));
      targetSeverity = Math.round(baselineHourScore * 0.45 + apiScore * 0.55);
    }

    // Check if Google Routes speedPaths gave a specific speed sample near this hotspot
    if (trafficSimMode === 'auto' && routeSummaries.length > 0) {
      const spList = routeSummaries[0].speedPaths;
      if (spList.length > 0) {
        let closestSpeed: 'NORMAL' | 'SLOW' | 'TRAFFIC_JAM' | null = null;
        let minDist = Infinity;
        for (const seg of spList) {
          for (const pt of seg.path) {
            const d = Math.hypot(pt.lat - h.lat, pt.lng - h.lng);
            if (d < minDist) {
              minDist = d;
              closestSpeed = seg.speed;
            }
          }
        }
        if (closestSpeed && minDist < 0.008) {
          if (closestSpeed === 'TRAFFIC_JAM') targetSeverity = Math.max(targetSeverity, 78);
          else if (closestSpeed === 'SLOW') targetSeverity = Math.max(targetSeverity, 48);
        }
      }
    }

    // Associate Puno reports & queues relevant to this hotspot's routes/hubs
    const isGrandOrTerminalHub = h.id === 'bauan-plaza' || h.id === 'grand-terminal' || h.id === 'bolbok-diversion';
    const nearbyPunoCount =
      totalPunoReports + (isGrandOrTerminalHub ? activePunoQueues : Math.floor(activePunoQueues / 2));
    const nearbyQueueCount = isGrandOrTerminalHub
      ? Math.max(1, Math.min(4, Math.ceil(totalActiveQueues / 2)))
      : Math.max(1, Math.min(3, Math.floor(totalActiveQueues / 3) + (idx % 2)));

    // Derive current speed from targetSeverity and freeFlowSpeedKph, then score through unified formula
    const speedDropFraction = Math.max(0.06, Math.min(0.84, targetSeverity / 108));
    const currentSpeedKph = Math.max(5, Math.round(h.freeFlowSpeedKph * (1 - speedDropFraction)));

    const { score, delayMinsPerKm } = calculateCongestionScoreFromMetrics({
      currentSpeedKph,
      freeFlowSpeedKph: h.freeFlowSpeedKph,
      nearbyPunoCount: trafficSimMode === 'smooth' ? 0 : nearbyPunoCount,
      nearbyQueueCount: trafficSimMode === 'smooth' ? 1 : nearbyQueueCount,
    });

    const level = scoreToTrafficLevel(score);
    const hourlyProfile = buildHourlyProfileForHotspot(h, snapshots, score, currentHour);
    const windowAdvice = deriveCorridorWindowAdvice(hourlyProfile);
    const bestTimeToLeave = `Best window: ${windowAdvice.idealWindowText} (low delay)`;

    return {
      ...h,
      congestionScore: score,
      level,
      currentSpeedKph,
      delayMinsPerKm,
      nearbyPunoCount: trafficSimMode === 'smooth' ? 0 : nearbyPunoCount,
      nearbyQueueCount,
      updatedAtMs,
      hourlyProfile,
      bestTimeToLeave,
    };
  });

  // Always rank "Most congested now" descending by congestionScore
  return hotspotsLive.sort((a, b) => b.congestionScore - a.congestionScore);
}

export function computeTrafficSegments(
  hotspotsLive: TrafficHotspotLive[],
  trafficSimMode: TrafficSimulationMode
): TrafficSegmentTelemetry[] {
  const byId = Object.fromEntries(hotspotsLive.map((h) => [h.id, h]));

  return BW_CORRIDOR_SEGMENTS.map((seg) => {
    const linked = seg.hotspotIds.map((id) => byId[id]).filter(Boolean);
    const avgScore =
      linked.length > 0
        ? Math.round(linked.reduce((s, h) => s + h.congestionScore, 0) / linked.length)
        : trafficSimMode === 'heavy'
        ? 72
        : 38;
    const avgSpeed =
      linked.length > 0
        ? Math.round(linked.reduce((s, h) => s + h.currentSpeedKph, 0) / linked.length)
        : Math.round(seg.freeFlowSpeedKph * 0.72);
    const avgDelay =
      linked.length > 0
        ? Number(
            (linked.reduce((s, h) => s + h.delayMinsPerKm, 0) / linked.length).toFixed(2)
          )
        : 0.65;

    return {
      id: seg.id,
      label: seg.label,
      from: seg.from,
      to: seg.to,
      path: seg.path,
      congestionScore: avgScore,
      level: scoreToTrafficLevel(avgScore),
      speedKph: avgSpeed,
      freeFlowSpeedKph: seg.freeFlowSpeedKph,
      delayMinsPerKm: avgDelay,
      routes: seg.routes,
    };
  });
}

export function getTrafficMultiplierForModeAndScore(
  trafficSimMode: TrafficSimulationMode,
  avgCorridorScore: number,
  liveSummary?: RouteLiveTrafficSummary
): number {
  if (trafficSimMode === 'smooth') return 1.0;
  if (trafficSimMode === 'slow') return 1.32;
  if (trafficSimMode === 'heavy') return 1.75;
  if (trafficSimMode === 'standstill') return 2.35;

  // Auto mode: prefer real Google Routes API ratio when available
  if (liveSummary && liveSummary.staticDurationMillis > 0 && liveSummary.durationMillis > 0) {
    const ratio = liveSummary.durationMillis / liveSummary.staticDurationMillis;
    return Math.max(0.95, Math.min(2.6, ratio));
  }

  // Fallback derived from corridor congestion score
  if (avgCorridorScore >= 82) return 2.25;
  if (avgCorridorScore >= 60) return 1.65;
  if (avgCorridorScore >= 34) return 1.28;
  return 1.0;
}

export interface TrafficAdjustedEtaResult {
  adjustedMinutes: number;
  baselineMinutes: number;
  delayMinutes: number;
  statusLabel: 'Slower than usual' | 'Normal';
  delaySeverity: 'none' | 'slight' | 'heavy';
  multiplier: number;
}

export function computeTrafficAdjustedEta(params: {
  baseMinutes: number;
  trafficMultiplier: number;
  isAtStop?: boolean;
}): TrafficAdjustedEtaResult {
  const { baseMinutes, trafficMultiplier, isAtStop = false } = params;
  if (isAtStop || baseMinutes <= 0) {
    return {
      adjustedMinutes: 0,
      baselineMinutes: 0,
      delayMinutes: 0,
      statusLabel: 'Normal',
      delaySeverity: 'none',
      multiplier: trafficMultiplier,
    };
  }

  const baselineMinutes = Math.max(1, Math.round(baseMinutes));
  const adjustedMinutes = Math.max(1, Math.round(baseMinutes * trafficMultiplier));
  const delayMinutes = Math.max(0, adjustedMinutes - baselineMinutes);
  const statusLabel: 'Slower than usual' | 'Normal' =
    delayMinutes >= 3 ? 'Slower than usual' : 'Normal';
  const delaySeverity: 'none' | 'slight' | 'heavy' =
    delayMinutes >= 6 ? 'heavy' : delayMinutes >= 3 ? 'slight' : 'none';

  return {
    adjustedMinutes,
    baselineMinutes,
    delayMinutes,
    statusLabel,
    delaySeverity,
    multiplier: trafficMultiplier,
  };
}

function formatHourAmPm(hour: number): string {
  const h = ((hour % 24) + 24) % 24;
  if (h === 0) return '12 AM';
  if (h === 12) return '12 PM';
  return h < 12 ? `${h} AM` : `${h - 12} PM`;
}

function groupContiguousHours(hours: number[]): Array<{ start: number; end: number }> {
  if (hours.length === 0) return [];
  const sorted = [...hours].sort((a, b) => a - b);
  const ranges: Array<{ start: number; end: number }> = [];
  let start = sorted[0];
  let prev = sorted[0];
  for (let i = 1; i < sorted.length; i += 1) {
    if (sorted[i] === prev + 1) {
      prev = sorted[i];
    } else {
      ranges.push({ start, end: prev + 1 });
      start = sorted[i];
      prev = sorted[i];
    }
  }
  ranges.push({ start, end: prev + 1 });
  return ranges;
}

export function deriveCorridorWindowAdvice(hourlyProfile: TrafficHourlyPoint[]): {
  peakWindowText: string;
  idealWindowText: string;
} {
  const daytime = hourlyProfile.filter((pt) => pt.hour >= 5 && pt.hour <= 21);
  if (daytime.length === 0) {
    return {
      peakWindowText: '7–9 AM & 5–7 PM',
      idealWindowText: '10 AM–3 PM or after 8 PM',
    };
  }

  // Peak windows: contiguous ranges with score >= 60 (or >= 58 fallback)
  let peakHours = daytime.filter((pt) => pt.score >= 60).map((pt) => pt.hour);
  if (peakHours.length === 0) {
    const sortedDesc = [...daytime].sort((a, b) => b.score - a.score);
    peakHours = sortedDesc.slice(0, 3).map((pt) => pt.hour);
  }
  const peakRanges = groupContiguousHours(peakHours)
    .slice(0, 2)
    .map((r) => `${formatHourAmPm(r.start)}–${formatHourAmPm(r.end)}`);
  const peakWindowText = peakRanges.join(' / ');

  // Ideal boarding windows: contiguous ranges with score < 50 (calmest hours)
  let quietHours = daytime.filter((pt) => pt.hour >= 6 && pt.score < 50).map((pt) => pt.hour);
  if (quietHours.length === 0) {
    const sortedAsc = [...daytime].sort((a, b) => a.score - b.score);
    quietHours = sortedAsc.slice(0, 3).map((pt) => pt.hour);
  }
  const quietRanges = groupContiguousHours(quietHours);
  // Pick the two longest calm ranges (e.g. midday + evening)
  const bestRanges = [...quietRanges]
    .sort((a, b) => b.end - b.start - (a.end - a.start))
    .slice(0, 2)
    .sort((a, b) => a.start - b.start)
    .map((r) => `${formatHourAmPm(r.start)}–${formatHourAmPm(r.end)}`);
  const idealWindowText = bestRanges.join(' or ');

  return { peakWindowText, idealWindowText };
}

/**
 * Convert a hotspot's delayMinsPerKm into practical minutes added on that corridor segment
 * so commuters see "+4 min" instead of "min/km".
 */
export function computeHotspotAddedMinutes(hotspot: TrafficHotspotLive): number {
  const segment = BW_CORRIDOR_SEGMENTS.find((s) => s.id === hotspot.corridorSegmentId);
  const segKm = segment ? Math.max(1.2, segment.distanceKm) : 2.2;
  if (hotspot.level === 'smooth') {
    return hotspot.delayMinsPerKm >= 0.4 ? 1 : 0;
  }
  return Math.max(1, Math.round(hotspot.delayMinsPerKm * segKm));
}

export function getCorridorTrafficSummary(
  hotspotsLive: TrafficHotspotLive[],
  selectedRouteCode?: string,
  nowMs: number = Date.now()
): {
  headline: string;
  detail: string;
  worstHotspotName: string;
  peakWindowText: string;
  idealWindowText: string;
  currentCondition: 'smooth' | 'slow' | 'heavy';
  totalAddedMinutesOnRoute: number;
} {
  if (hotspotsLive.length === 0) {
    return {
      headline: 'Moving smoothly right now. Best time: 10 AM–3 PM',
      detail: 'Busy hours are usually 7–9 AM and 5–7 PM.',
      worstHotspotName: 'San Pascual Market',
      peakWindowText: '7–9 AM & 5–7 PM',
      idealWindowText: '10 AM–3 PM',
      currentCondition: 'smooth',
      totalAddedMinutesOnRoute: 0,
    };
  }

  const routeHotspots = selectedRouteCode
    ? hotspotsLive.filter((h) => h.routes.includes(selectedRouteCode))
    : hotspotsLive;
  const relevant = routeHotspots.length > 0 ? routeHotspots : hotspotsLive;
  const worst = relevant[0];

  const currentHour = new Date(nowMs).getHours();
  const currentPoint = worst.hourlyProfile.find((p) => p.hour === currentHour);
  const effectiveScore = currentPoint ? currentPoint.score : worst.congestionScore;
  const { peakWindowText, idealWindowText } = deriveCorridorWindowAdvice(worst.hourlyProfile);

  // Pick a crisp primary ideal window (first range if compound) for concise headline
  const conciseIdeal = idealWindowText.split(' or ')[0] || idealWindowText;
  const addedMins = relevant.reduce((sum, h) => sum + computeHotspotAddedMinutes(h), 0);

  if (effectiveScore >= 60 || worst.level === 'heavy' || worst.level === 'standstill') {
    return {
      headline: `Heavy delays right now. Best time: ${conciseIdeal}`,
      detail: `${worst.shortName} is adding about +${computeHotspotAddedMinutes(worst)} min. Busy hours: ${peakWindowText}.`,
      worstHotspotName: worst.shortName,
      peakWindowText,
      idealWindowText,
      currentCondition: 'heavy',
      totalAddedMinutesOnRoute: addedMins,
    };
  }

  if (effectiveScore >= 34 || worst.level === 'slow') {
    return {
      headline: `Slower than usual right now. Best time: ${conciseIdeal}`,
      detail: `${worst.shortName} is adding about +${computeHotspotAddedMinutes(worst)} min. Busy hours: ${peakWindowText}.`,
      worstHotspotName: worst.shortName,
      peakWindowText,
      idealWindowText,
      currentCondition: 'slow',
      totalAddedMinutesOnRoute: addedMins,
    };
  }

  return {
    headline: `Moving smoothly right now. Best time: ${conciseIdeal}`,
    detail: `Clear flow past ${worst.shortName}. Busy hours: ${peakWindowText}.`,
    worstHotspotName: worst.shortName,
    peakWindowText,
    idealWindowText,
    currentCondition: 'smooth',
    totalAddedMinutesOnRoute: addedMins,
  };
}

export function getBestTimeToLeaveSummary(hotspotsLive: TrafficHotspotLive[]): {
  headline: string;
  detail: string;
  worstHotspotName: string;
  peakWindowText: string;
  idealWindowText: string;
} {
  const unified = getCorridorTrafficSummary(hotspotsLive);
  return {
    headline: unified.headline,
    detail: unified.detail,
    worstHotspotName: unified.worstHotspotName,
    peakWindowText: unified.peakWindowText,
    idealWindowText: unified.idealWindowText,
  };
}

export interface CoopRouteDelayEntry {
  routeId: string;
  routeCode: string;
  routeName: string;
  avgDelayMins: number;
  avgSpeedKph: number;
  level: TrafficCongestionLevel;
  bottleneckSegment: string;
  dailyDelays: Array<{ day: string; delayMins: number }>;
}

export function buildCoopRouteDelayReport(
  routes: Route[],
  segments: TrafficSegmentTelemetry[]
): CoopRouteDelayEntry[] {
  const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const dayFactors = [1.15, 1.05, 1.02, 1.08, 1.28, 0.88, 0.65];

  const uniqueByCode = new Map<string, Route>();
  routes.forEach((r) => {
    const key = `${r.route_code || 'Bauan – Batangas'}-${r.route_name.slice(0, 24)}`;
    if (!uniqueByCode.has(key) && uniqueByCode.size < 4) {
      uniqueByCode.set(key, r);
    }
  });

  return Array.from(uniqueByCode.values()).map((rt, idx) => {
    const code = rt.route_code?.trim() || 'Bauan – Batangas';
    const matchingSegs = segments.filter((s) => s.routes.includes(code));
    const pool = matchingSegs.length > 0 ? matchingSegs : segments;
    const avgSpeedKph = Math.round(pool.reduce((s, seg) => s + seg.speedKph, 0) / pool.length);
    const totalDelayMins = Math.max(
      1,
      Math.round(
        pool.reduce((s, seg) => s + seg.delayMinsPerKm * 1.4, 0) + (rt.is_passing_corridor ? 2 : 0)
      )
    );
    const maxSeg = [...pool].sort((a, b) => b.congestionScore - a.congestionScore)[0];

    return {
      routeId: rt.route_id,
      routeCode: rt.route_code || 'Bauan – Batangas',
      routeName: rt.route_name,
      avgDelayMins: totalDelayMins,
      avgSpeedKph,
      level: maxSeg ? maxSeg.level : 'slow',
      bottleneckSegment: maxSeg ? maxSeg.label : 'San Pascual Palengke',
      dailyDelays: days.map((day, dIdx) => ({
        day,
        delayMins: Math.max(
          1,
          Math.round(totalDelayMins * dayFactors[dIdx] + ((idx + dIdx) % 2 === 0 ? 1 : 0))
        ),
      })),
    };
  });
}

export interface LguHeatmapRow {
  hotspotId: string;
  hotspotName: string;
  shortName: string;
  currentScore: number;
  recurringPeakLabel: string;
  cells: Array<{ windowLabel: string; score: number; level: TrafficCongestionLevel }>;
}

export function buildLguHeatmapMatrix(
  hotspotsLive: TrafficHotspotLive[]
): LguHeatmapRow[] {
  const windows = [
    { label: '6–8a', hours: [6, 7] },
    { label: '8–10a', hours: [8, 9] },
    { label: '10–12p', hours: [10, 11] },
    { label: '12–2p', hours: [12, 13] },
    { label: '2–4p', hours: [14, 15] },
    { label: '4–6p', hours: [16, 17] },
    { label: '6–8p', hours: [18, 19] },
    { label: '8–10p', hours: [20, 21] },
  ];

  return hotspotsLive.map((h) => {
    const byHr = Object.fromEntries(h.hourlyProfile.map((p) => [p.hour, p.score]));
    return {
      hotspotId: h.id,
      hotspotName: h.name,
      shortName: h.shortName,
      currentScore: h.congestionScore,
      recurringPeakLabel: h.recurringPeakLabel,
      cells: windows.map((w) => {
        const avg = Math.round(
          w.hours.reduce((sum, hr) => sum + (byHr[hr] ?? 40), 0) / w.hours.length
        );
        return {
          windowLabel: w.label,
          score: avg,
          level: scoreToTrafficLevel(avg),
        };
      }),
    };
  });
}

export function exportWeeklyTrafficCsv(
  hotspotsLive: TrafficHotspotLive[],
  snapshots: TrafficSnapshot[]
): string {
  const header =
    'Hotspot_ID,Hotspot_Name,Routes,Current_Score_0_100,Level,Current_Speed_Kph,FreeFlow_Speed_Kph,Delay_Min_Per_Km,Nearby_Puno_Reports,Recurring_Peak_Hours,Snapshots_Logged\n';

  const rows = hotspotsLive.map((h) => {
    const snapCount = snapshots.filter((s) => s.hotspotId === h.id).length;
    return `"${h.id}","${h.name}","${h.routes.join(' / ')}",${h.congestionScore},"${h.level}",${h.currentSpeedKph},${h.freeFlowSpeedKph},${h.delayMinsPerKm},${h.nearbyPunoCount},"${h.recurringPeakLabel}",${snapCount}`;
  });

  return header + rows.join('\n');
}

export function isCorridorInBounds(
  bounds: google.maps.LatLngBounds | null | undefined,
  points: Array<{ lat: number; lng: number }>
): boolean {
  if (!bounds) return true;
  return points.some((pt) => bounds.contains(pt));
}

export function getRoutesTrafficCacheKey(
  corridorLeg: 'outbound' | 'return' | 'full',
  bounds?: google.maps.LatLngBounds | null
): string {
  if (!bounds) return `traffic-${corridorLeg}-full`;
  const ne = bounds.getNorthEast();
  const sw = bounds.getSouthWest();
  const bucket = `${sw.lat().toFixed(2)}_${sw.lng().toFixed(2)}_${ne.lat().toFixed(2)}_${ne.lng().toFixed(2)}`;
  return `traffic-${corridorLeg}-${bucket}`;
}

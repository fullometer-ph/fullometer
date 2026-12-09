import { OccupancyStatus, Occupancy_Report, ReporterType, User } from '../types';

export const DAILY_POINTS_CAP = 50;
export const POINTS_PER_VALID_REPORT = 10;
export const REPORT_COOLDOWN_MS = 3 * 60 * 1000; // 3 minutes per vehicle/bay
export const DECAY_THRESHOLD_MINUTES = 20; // After 20 mins, status decays to "Needs Update"

const OCCUPANCY_NUMERIC: Record<OccupancyStatus, number> = {
  Maluwag: 0.25,
  Kalahati: 0.65,
  Puno: 1.0,
};

const OCCUPANCY_TIER: Record<OccupancyStatus, number> = {
  Maluwag: 0,
  Kalahati: 1,
  Puno: 2,
};

export function getTrustTierInfo(trustScore: number): {
  label: string;
  weight: number;
  multiplierText: string;
  tier: 'suspended' | 'low' | 'standard' | 'high';
} {
  if (trustScore < 1.0) {
    return {
      label: 'Suspended',
      weight: 0,
      multiplierText: '0.0x (Blocked)',
      tier: 'suspended',
    };
  }
  if (trustScore < 2.0) {
    return {
      label: 'Low Trust',
      weight: 0.25,
      multiplierText: '0.25x',
      tier: 'low',
    };
  }
  if (trustScore < 3.5) {
    return {
      label: 'New / Standard',
      weight: 0.65,
      multiplierText: '0.65x',
      tier: 'standard',
    };
  }
  if (trustScore < 4.3) {
    return {
      label: 'Verified Regular',
      weight: 1.15,
      multiplierText: '1.15x',
      tier: 'high',
    };
  }
  return {
    label: 'High-Trust Veteran',
    weight: 1.65,
    multiplierText: '1.65x',
    tier: 'high',
  };
}

export function computeReportWeight(
  reporterType: ReporterType,
  trustScore: number,
  ageMinutes: number,
  isAnomaly?: boolean,
  flaggedInaccurate?: boolean
): number {
  if (flaggedInaccurate) return 0;

  let baseWeight = 0.65;
  if (reporterType === 'Dispatcher_Verified') {
    baseWeight = 5.0;
  } else if (reporterType === 'SMS_Shortcode') {
    baseWeight = 3.8;
  } else {
    baseWeight = getTrustTierInfo(trustScore).weight;
  }

  if (isAnomaly) {
    // Anomalous or unverified reports carry minimal weight so they cannot override consensus
    baseWeight *= 0.15;
  }

  // Smooth recency decay over 30 minutes (floor at 0.25)
  const decay = Math.max(0.25, 1 - Math.max(0, ageMinutes) / 35);
  return Number((baseWeight * decay).toFixed(3));
}

export interface AnomalyCheckResult {
  isAnomaly: boolean;
  reason?: string;
}

/**
 * Detects rapid contradictory status flips or extreme outliers that conflict
 * with recent higher-trust or dispatcher reports.
 */
export function detectReportAnomaly(params: {
  incomingStatus: OccupancyStatus;
  incomingTrust: number;
  queueId: string;
  vehicleId: string;
  existingReports: Occupancy_Report[];
  users: User[];
  nowMs: number;
}): AnomalyCheckResult {
  const {
    incomingStatus,
    incomingTrust,
    queueId,
    vehicleId,
    existingReports,
    users,
    nowMs,
  } = params;

  const recentWindowMs = 10 * 60 * 1000;
  const rapidFlipWindowMs = 4 * 60 * 1000;

  const recentSameVehicle = existingReports.filter((r) => {
    if (r.flagged_inaccurate || !r.is_valid) return false;
    if (r.queue_id !== queueId && r.vehicle_id !== vehicleId) return false;
    const age = nowMs - new Date(r.timestamp).getTime();
    return age >= 0 && age <= recentWindowMs;
  });

  if (recentSameVehicle.length === 0) {
    return { isAnomaly: false };
  }

  const incomingTier = OCCUPANCY_TIER[incomingStatus];

  // 1. Check conflict against recent Dispatcher or High-Trust reports
  let higherTrustWeightSum = 0;
  let higherTrustScoreSum = 0;
  let hasRecentDispatcherOrVeteran = false;

  for (const r of recentSameVehicle) {
    const userTrust =
      r.reporter_trust_score ??
      users.find((u) => u.user_id === r.reporter_id)?.trust_score ??
      3.0;
    const ageMins = (nowMs - new Date(r.timestamp).getTime()) / 60000;
    const isAuthoritative =
      r.reporter_type === 'Dispatcher_Verified' ||
      r.reporter_type === 'SMS_Shortcode' ||
      userTrust >= Math.max(3.6, incomingTrust + 0.5);

    if (isAuthoritative) {
      hasRecentDispatcherOrVeteran = true;
      const w = computeReportWeight(r.reporter_type, userTrust, ageMins, false, false);
      higherTrustWeightSum += w;
      higherTrustScoreSum += w * OCCUPANCY_NUMERIC[r.reported_occupancy];
    }
  }

  if (hasRecentDispatcherOrVeteran && higherTrustWeightSum > 0) {
    const weightedAvg = higherTrustScoreSum / higherTrustWeightSum;
    const consensusStatus: OccupancyStatus =
      weightedAvg > 0.78 ? 'Puno' : weightedAvg > 0.43 ? 'Kalahati' : 'Maluwag';
    const consensusTier = OCCUPANCY_TIER[consensusStatus];
    const tierDiff = Math.abs(incomingTier - consensusTier);

    // Extreme jump (e.g. Puno <-> Maluwag) against authoritative report, or any conflict from low-trust account
    if (tierDiff >= 2 || (tierDiff >= 1 && incomingTrust < 2.5)) {
      return {
        isAnomaly: true,
        reason: `Outlier flagged: "${incomingStatus === 'Maluwag' ? 'Luwag' : incomingStatus}" conflicts with recent higher-trust "${consensusStatus === 'Maluwag' ? 'Luwag' : consensusStatus}" consensus`,
      };
    }
  }

  // 2. Check rapid contradictory flip within 4 minutes (e.g., vehicle went Puno -> Maluwag backwards without dispatch)
  const latestValid = recentSameVehicle[0];
  if (latestValid) {
    const ageMs = nowMs - new Date(latestValid.timestamp).getTime();
    const prevTier = OCCUPANCY_TIER[latestValid.reported_occupancy];
    if (ageMs <= rapidFlipWindowMs) {
      // Backwards drop (e.g. Puno -> Maluwag) or 2-tier flip in < 4m
      const isBackwardsExtreme = incomingTier < prevTier && (prevTier - incomingTier >= 2 || incomingTrust < 3.8);
      const isRapidTwoStep = Math.abs(incomingTier - prevTier) >= 2 && incomingTrust < 4.3;
      if (isBackwardsExtreme || isRapidTwoStep) {
        return {
          isAnomaly: true,
          reason: `Rapid contradictory status flip within ${Math.max(1, Math.round(ageMs / 60000))}m — held as unverified`,
        };
      }
    }
  }

  return { isAnomaly: false };
}

export interface WeightedConsensusResult {
  consensusStatus: OccupancyStatus;
  confidenceLevel: 'high' | 'medium' | 'low';
  confidenceScore: number; // 0 to 1
  source: 'dispatcher' | 'crowdsourced' | 'estimated';
  reportCount: number;
  validReportCount: number;
  updatedAgoText: string;
  isStale: boolean;
  lastReportAgeMinutes: number | null;
  text: string;
  hasUnverifiedAnomaly: boolean;
  anomalyNote?: string;
}

export function formatRelativeMinutes(diffSeconds: number): string {
  if (diffSeconds < 60) return 'just now';
  const mins = Math.floor(diffSeconds / 60);
  if (mins < 60) return `${mins} min${mins === 1 ? '' : 's'} ago`;
  const hrs = Math.floor(mins / 60);
  return `${hrs} hr${hrs === 1 ? '' : 's'} ago`;
}

export function computeQueueConsensus(params: {
  queueId: string;
  fallbackStatus: OccupancyStatus;
  reports: Occupancy_Report[];
  users: User[];
  nowMs: number;
}): WeightedConsensusResult {
  const { queueId, fallbackStatus, reports, users, nowMs } = params;

  const queueReports = reports
    .filter((r) => r.queue_id === queueId)
    .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

  if (queueReports.length === 0) {
    return {
      consensusStatus: fallbackStatus,
      confidenceLevel: 'low',
      confidenceScore: 0.55,
      source: 'estimated',
      reportCount: 0,
      validReportCount: 0,
      updatedAgoText: 'No reports yet',
      isStale: false,
      lastReportAgeMinutes: null,
      text: 'No active reports yet · Be the first to report',
      hasUnverifiedAnomaly: false,
    };
  }

  const unflaggedReports = queueReports.filter((r) => !r.flagged_inaccurate);
  const validReports = unflaggedReports.filter((r) => r.is_valid && !r.is_anomaly);
  const anomalousReports = unflaggedReports.filter((r) => r.is_anomaly || !r.is_valid);

  const latestAny = unflaggedReports[0] || queueReports[0];
  const diffSeconds = Math.max(
    0,
    Math.floor((nowMs - new Date(latestAny.timestamp).getTime()) / 1000)
  );
  const diffMinutes = Math.floor(diffSeconds / 60);
  const updatedAgoText = formatRelativeMinutes(diffSeconds);
  const isStale = diffMinutes >= DECAY_THRESHOLD_MINUTES;

  let weightedSum = 0;
  let totalWeight = 0;
  let hasDispatcher = false;
  let hasSms = false;

  for (const r of unflaggedReports) {
    const ageMins = (nowMs - new Date(r.timestamp).getTime()) / 60000;
    if (ageMins > 45) continue;

    const trust =
      r.reporter_trust_score ??
      users.find((u) => u.user_id === r.reporter_id)?.trust_score ??
      3.0;

    if (r.reporter_type === 'Dispatcher_Verified' && r.is_valid) hasDispatcher = true;
    if (r.reporter_type === 'SMS_Shortcode' && r.is_valid) hasSms = true;

    const weight = computeReportWeight(
      r.reporter_type,
      trust,
      ageMins,
      r.is_anomaly || !r.is_valid,
      r.flagged_inaccurate
    );

    if (weight > 0) {
      totalWeight += weight;
      weightedSum += weight * OCCUPANCY_NUMERIC[r.reported_occupancy];
    }
  }

  let consensusStatus: OccupancyStatus = fallbackStatus;
  if (totalWeight > 0) {
    const mean = weightedSum / totalWeight;
    consensusStatus = mean > 0.78 ? 'Puno' : mean > 0.43 ? 'Kalahati' : 'Maluwag';
  }

  const recentValidCount = validReports.filter(
    (r) => (nowMs - new Date(r.timestamp).getTime()) / 60000 <= 30
  ).length;

  const hasUnverifiedAnomaly = anomalousReports.some(
    (r) => (nowMs - new Date(r.timestamp).getTime()) / 60000 <= 15
  );
  const latestAnomaly = anomalousReports[0];

  let source: 'dispatcher' | 'crowdsourced' | 'estimated' = 'estimated';
  let confidenceScore = 0.65;
  let confidenceLevel: 'high' | 'medium' | 'low' = 'low';
  let text = 'Estimated by schedule';

  if (isStale) {
    source = hasDispatcher || hasSms ? 'dispatcher' : 'crowdsourced';
    confidenceScore = 0.35;
    confidenceLevel = 'low';
    text = `Needs Update · Last report ${updatedAgoText}`;
  } else if (validReports.length === 0 && unflaggedReports.length > 0) {
    source = 'crowdsourced';
    confidenceScore = 0.42;
    confidenceLevel = 'low';
    text = `Updated ${updatedAgoText} · 1 unverified commuter report`;
  } else if (hasDispatcher) {
    source = 'dispatcher';
    confidenceScore = 0.98;
    confidenceLevel = 'high';
    text = `Dispatcher verified · Updated ${updatedAgoText}`;
  } else if (hasSms) {
    source = 'dispatcher';
    confidenceScore = 0.94;
    confidenceLevel = 'high';
    text = `Driver SMS verified · Updated ${updatedAgoText}`;
  } else if (recentValidCount > 0) {
    source = 'crowdsourced';
    const avgWeight = totalWeight / Math.max(1, recentValidCount);
    confidenceScore = Math.min(0.95, Number((0.58 + Math.min(0.35, totalWeight * 0.14)).toFixed(2)));
    confidenceLevel =
      totalWeight >= 1.5 || recentValidCount >= 2 ? 'high' : avgWeight >= 0.9 ? 'medium' : 'low';
    text = `Based on ${recentValidCount} recent commuter report${recentValidCount === 1 ? '' : 's'} · Updated ${updatedAgoText}`;
  }

  return {
    consensusStatus,
    confidenceLevel,
    confidenceScore,
    source,
    reportCount: unflaggedReports.length,
    validReportCount: validReports.length,
    updatedAgoText,
    isStale,
    lastReportAgeMinutes: diffMinutes,
    text,
    hasUnverifiedAnomaly,
    anomalyNote: latestAnomaly?.anomaly_reason,
  };
}

import { RouteStop } from '../types';
import {
  BAUAN_TO_BATANGAS_STOPS,
  BATANGAS_TO_BAUAN_STOPS,
  BAUAN_TO_GRAND_TERMINAL_STOPS,
  GRAND_TERMINAL_TO_BAUAN_STOPS,
} from '../data/mockData';

export const OFFLINE_CORRIDOR_STOPS_KEY = 'fullometer_bw_offline_stops_v6';

export interface OfflineCorridorSnapshot {
  version: number;
  updatedAt: number;
  outboundBayanStops: RouteStop[];
  returnBayanStops: RouteStop[];
  outboundGrandStops: RouteStop[];
  returnGrandStops: RouteStop[];
  bolbokTransferGuidance: string;
}

const DEFAULT_SNAPSHOT: OfflineCorridorSnapshot = {
  version: 5,
  updatedAt: Date.now(),
  outboundBayanStops: BAUAN_TO_BATANGAS_STOPS,
  returnBayanStops: BATANGAS_TO_BAUAN_STOPS,
  outboundGrandStops: BAUAN_TO_GRAND_TERMINAL_STOPS,
  returnGrandStops: GRAND_TERMINAL_TO_BAUAN_STOPS,
  bolbokTransferGuidance:
    'Alight near Diversion Road (Q3C2+7GR) / Q2CX+RW3 to catch a connecting jeepney to Batangas Grand Central Terminal.',
};

export function persistOfflineCorridorStops(): OfflineCorridorSnapshot {
  const snapshot: OfflineCorridorSnapshot = {
    ...DEFAULT_SNAPSHOT,
    updatedAt: Date.now(),
  };

  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(OFFLINE_CORRIDOR_STOPS_KEY, JSON.stringify(snapshot));
    } catch {
      // Ignore storage quota errors cleanly
    }
  }

  return snapshot;
}

export function loadOfflineCorridorStops(): OfflineCorridorSnapshot {
  if (typeof window === 'undefined') return DEFAULT_SNAPSHOT;

  try {
    const raw = window.localStorage.getItem(OFFLINE_CORRIDOR_STOPS_KEY);
    if (!raw) {
      return persistOfflineCorridorStops();
    }
    const parsed = JSON.parse(raw) as OfflineCorridorSnapshot;
    if (
      parsed &&
      parsed.version === 5 &&
      Array.isArray(parsed.outboundBayanStops) &&
      parsed.outboundBayanStops.length === 14 &&
      Array.isArray(parsed.returnBayanStops) &&
      parsed.returnBayanStops.length === 16
    ) {
      return parsed;
    }
  } catch {
    // Fall through to re-seed default snapshot
  }

  return persistOfflineCorridorStops();
}

import { RouteStop } from '../types';
import {
  BAUAN_BATANGAS_STOPS,
  BATANGAS_BAUAN_RETURN_STOPS,
  LEMERY_BATANGAS_STOPS,
  MABINI_BATANGAS_STOPS,
} from '../data/mockData';

export const OFFLINE_CORRIDOR_STOPS_KEY = 'fullometer_corridor_stops_v7';

export interface OfflineCorridorSnapshot {
  version: number;
  updatedAt: number;
  outboundBauanStops: RouteStop[];
  outboundLemeryStops: RouteStop[];
  outboundMabiniStops: RouteStop[];
  returnBauanStops: RouteStop[];
  bolbokTransferGuidance: string;
}

const DEFAULT_SNAPSHOT: OfflineCorridorSnapshot = {
  version: 7,
  updatedAt: Date.now(),
  outboundBauanStops: BAUAN_BATANGAS_STOPS,
  outboundLemeryStops: LEMERY_BATANGAS_STOPS,
  outboundMabiniStops: MABINI_BATANGAS_STOPS,
  returnBauanStops: BATANGAS_BAUAN_RETURN_STOPS,
  bolbokTransferGuidance:
    'Alight across Diversion Road (Bolbok) for connecting jeepneys toward Batangas Grand Central Terminal or BatStateU Pablo Borbon.',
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
      parsed.version === 7 &&
      Array.isArray(parsed.outboundBauanStops) &&
      parsed.outboundBauanStops.length === 10 &&
      Array.isArray(parsed.outboundLemeryStops) &&
      parsed.outboundLemeryStops.length === 9 &&
      Array.isArray(parsed.outboundMabiniStops) &&
      parsed.outboundMabiniStops.length === 7
    ) {
      return parsed;
    }
  } catch {
    // Fall through to re-seed default snapshot
  }

  return persistOfflineCorridorStops();
}

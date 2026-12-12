import { VehicleType } from '../types';

export interface LatLngPoint {
  lat: number;
  lng: number;
}

export interface StopEtaResult {
  distanceMeters: number;
  roadDistanceKm: number;
  distanceLabel: string;
  etaMinutes: number;
  baselineEtaMinutes: number;
  trafficDelayMinutes: number;
  trafficStatusLabel: 'Slower than usual' | 'Normal';
  delaySeverity: 'none' | 'slight' | 'heavy';
  isAtStop: boolean;
  durationLabel: string;
  arrivalTimeLabel: string;
  expectedArrivalLabel: string;
}

export interface CorridorLocationPreset {
  id: string;
  label: string;
  shortLabel: string;
  lat: number;
  lng: number;
}

export const CORRIDOR_LOCATION_PRESETS: CorridorLocationPreset[] = [
  {
    id: 'bpi-bauan',
    label: 'In front of BPI Bauan / Bauan Plaza',
    shortLabel: 'BPI Bauan',
    lat: 13.7913875,
    lng: 121.0072969,
  },
  {
    id: 'petron-bauan',
    label: 'In front of Petron Bauan',
    shortLabel: 'Petron Bauan',
    lat: 13.7905625,
    lng: 121.0096406,
  },
  {
    id: 'waltermart-san-pascual',
    label: 'WalterMart San Pascual',
    shortLabel: 'WalterMart SP',
    lat: 13.7882625,
    lng: 121.0201719,
  },
  {
    id: 'san-pascual-market',
    label: 'In front of San Pascual Public Market',
    shortLabel: 'San Pascual Market',
    lat: 13.7876625,
    lng: 121.0212656,
  },
  {
    id: 'diversion-road',
    label: 'Across Diversion Road (Bolbok)',
    shortLabel: 'Diversion Road',
    lat: 13.7707375,
    lng: 121.0512656,
  },
  {
    id: 'caedo-calicanto',
    label: 'Caedo Commercial Center / Calicanto',
    shortLabel: 'Caedo / Calicanto',
    lat: 13.7648375,
    lng: 121.0556406,
  },
  {
    id: 'waltermart-lawas',
    label: 'WalterMart Lawas / Shell Lawas Terminal',
    shortLabel: 'Lawas Terminal',
    lat: 13.76415,
    lng: 121.05595,
  },
  {
    id: 'jollibee-batangas',
    label: 'Baymall / In front of Jollibee (Rizal Ave.)',
    shortLabel: 'Baymall / Jollibee',
    lat: 13.7563625,
    lng: 121.0579844,
  },
  {
    id: 'total-batstateu',
    label: 'Total Gas Station / Near BatStateU Pablo Borbon',
    shortLabel: 'BatStateU / Total',
    lat: 13.756022,
    lng: 121.051742,
  },
];

export function calculateHaversineDistanceMeters(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371e3; // metres
  const phi1 = (lat1 * Math.PI) / 180;
  const phi2 = (lat2 * Math.PI) / 180;
  const deltaPhi = ((lat2 - lat1) * Math.PI) / 180;
  const deltaLambda = ((lon2 - lon1) * Math.PI) / 180;

  const a =
    Math.sin(deltaPhi / 2) * Math.sin(deltaPhi / 2) +
    Math.cos(phi1) * Math.cos(phi2) * Math.sin(deltaLambda / 2) * Math.sin(deltaLambda / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return Math.round(R * c);
}

export function getAverageCorridorSpeedKmh(vehicleType?: VehicleType): number {
  if (vehicleType === 'Modern_Jeepney') return 24;
  return 20; // Traditional Jeepney average urban corridor speed
}

export function formatDurationCompact(minutes: number): string {
  if (minutes <= 0) return '<1m';
  if (minutes < 60) return `~${minutes}m`;
  const hrs = Math.floor(minutes / 60);
  const rem = minutes % 60;
  return rem === 0 ? `~${hrs}h` : `~${hrs}h ${rem}m`;
}

export function calculateStopEta(
  userLatLong: LatLngPoint,
  stopPoint: LatLngPoint,
  vehicleType?: VehicleType,
  nowMs?: number,
  trafficMultiplier = 1.0
): StopEtaResult {
  const distanceMeters = calculateHaversineDistanceMeters(
    userLatLong.lat,
    userLatLong.lng,
    stopPoint.lat,
    stopPoint.lng
  );

  // Road distance along Palico–Balayan–Batangas Rd (~1.22x straight-line geodesic)
  const roadDistanceKm = (distanceMeters / 1000) * 1.22;
  const isAtStop = distanceMeters < 120;

  const speedKmh = getAverageCorridorSpeedKmh(vehicleType);
  const baselineEtaMinutes = isAtStop
    ? 0
    : Math.max(1, Math.round((roadDistanceKm / speedKmh) * 60));

  const safeMult = Math.max(0.95, trafficMultiplier);
  const etaMinutes = isAtStop
    ? 0
    : Math.max(1, Math.round(baselineEtaMinutes * safeMult));

  const trafficDelayMinutes = isAtStop ? 0 : Math.max(0, etaMinutes - baselineEtaMinutes);
  const trafficStatusLabel: 'Slower than usual' | 'Normal' =
    !isAtStop && trafficDelayMinutes >= 3 ? 'Slower than usual' : 'Normal';
  const delaySeverity: 'none' | 'slight' | 'heavy' = isAtStop
    ? 'none'
    : trafficDelayMinutes >= 6
    ? 'heavy'
    : trafficDelayMinutes >= 3
    ? 'slight'
    : 'none';

  const distanceLabel =
    distanceMeters < 1000
      ? `${distanceMeters} m`
      : `${(distanceMeters / 1000).toFixed(1)} km`;

  const durationLabel = formatDurationCompact(etaMinutes);
  const targetTime = new Date((nowMs ?? Date.now()) + etaMinutes * 60000);
  const arrivalTimeLabel = targetTime.toLocaleTimeString([], {
    hour: 'numeric',
    minute: '2-digit',
  });

  const expectedArrivalLabel = isAtStop
    ? 'At stop (<1 min)'
    : `${durationLabel} (${arrivalTimeLabel})`;

  return {
    distanceMeters,
    roadDistanceKm,
    distanceLabel,
    etaMinutes,
    baselineEtaMinutes,
    trafficDelayMinutes,
    trafficStatusLabel,
    delaySeverity,
    isAtStop,
    durationLabel,
    arrivalTimeLabel,
    expectedArrivalLabel,
  };
}

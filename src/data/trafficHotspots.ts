import { TrafficHotspot, TrafficSnapshot, TrafficCongestionLevel } from '../types';

export const BW_TRAFFIC_HOTSPOTS: TrafficHotspot[] = [
  {
    id: 'san-pascual-palengke',
    name: 'San Pascual Public Market / WalterMart San Pascual',
    shortName: 'San Pascual Market',
    lat: 13.7876625,
    lng: 121.0212656,
    corridorSegmentId: 'seg-bauan-sanpascual',
    routes: ['Bauan – Batangas', 'Lemery – Batangas', 'Mabini – Batangas'],
    freeFlowSpeedKph: 34,
    recurringPeakHours: [7, 8, 17, 18],
    recurringPeakLabel: 'Usually heavy at 7-9 AM / 5-7 PM',
    hourlyBaselineScores: {
      5: 22,
      6: 46,
      7: 78,
      8: 84,
      9: 54,
      10: 42,
      11: 48,
      12: 56,
      13: 44,
      14: 40,
      15: 50,
      16: 65,
      17: 86,
      18: 88,
      19: 68,
      20: 42,
      21: 24,
    },
    transferTip: 'Expect market-side jeepney & tricycle merging delays along Palico–Balayan–Batangas Rd.',
  },
  {
    id: 'bolbok-diversion',
    name: 'Across Diversion Road (Bolbok)',
    shortName: 'Diversion Rd (Bolbok)',
    lat: 13.7707375,
    lng: 121.0512656,
    corridorSegmentId: 'seg-sanpascual-bolbok',
    routes: ['Bauan – Batangas', 'Lemery – Batangas', 'Mabini – Batangas'],
    freeFlowSpeedKph: 36,
    recurringPeakHours: [7, 8, 17, 18],
    recurringPeakLabel: 'Usually heavy at 7-9 AM / 5-7 PM',
    hourlyBaselineScores: {
      5: 20,
      6: 42,
      7: 74,
      8: 80,
      9: 52,
      10: 38,
      11: 42,
      12: 50,
      13: 42,
      14: 40,
      15: 48,
      16: 64,
      17: 83,
      18: 82,
      19: 62,
      20: 38,
      21: 22,
    },
    transferTip: 'Main transfer intersection for Batangas Grand Central Terminal & BatStateU Mabini split.',
  },
  {
    id: 'calicanto-caedo',
    name: 'Caedo Commercial Center / Calicanto',
    shortName: 'Caedo / Calicanto',
    lat: 13.7648375,
    lng: 121.0556406,
    corridorSegmentId: 'seg-bolbok-caedo',
    routes: ['Bauan – Batangas', 'Lemery – Batangas'],
    freeFlowSpeedKph: 30,
    recurringPeakHours: [7, 8, 16, 17, 18],
    recurringPeakLabel: 'Usually heavy at 7-9 AM / 4-7 PM',
    hourlyBaselineScores: {
      5: 18,
      6: 40,
      7: 68,
      8: 74,
      9: 50,
      10: 42,
      11: 48,
      12: 54,
      13: 46,
      14: 44,
      15: 52,
      16: 68,
      17: 79,
      18: 76,
      19: 58,
      20: 34,
      21: 20,
    },
  },
  {
    id: 'waltermart-lawas',
    name: 'WalterMart Lawas / Shell Lawas Terminal',
    shortName: 'WalterMart Lawas',
    lat: 13.7639625,
    lng: 121.0563906,
    corridorSegmentId: 'seg-caedo-lawas',
    routes: ['Bauan – Batangas', 'Lemery – Batangas'],
    freeFlowSpeedKph: 28,
    recurringPeakHours: [8, 12, 17, 18],
    recurringPeakLabel: 'Usually heavy at 7-9 AM / 5-7 PM',
    hourlyBaselineScores: {
      5: 16,
      6: 36,
      7: 62,
      8: 72,
      9: 52,
      10: 46,
      11: 52,
      12: 60,
      13: 48,
      14: 46,
      15: 54,
      16: 66,
      17: 80,
      18: 81,
      19: 60,
      20: 36,
      21: 22,
    },
    transferTip: 'Shell Lawas Terminal (across WalterMart Lawas) is the last stop for Lemery – Batangas.',
  },
  {
    id: 'poblacion-rizal',
    name: 'Nuciti Central / Baymall Jollibee (Rizal Ave.)',
    shortName: 'Baymall / Rizal Ave.',
    lat: 13.7563625,
    lng: 121.0579844,
    corridorSegmentId: 'seg-lawas-poblacion',
    routes: ['Bauan – Batangas'],
    freeFlowSpeedKph: 24,
    recurringPeakHours: [8, 11, 12, 17, 18],
    recurringPeakLabel: 'Usually heavy at 7-9 AM / 5-7 PM',
    hourlyBaselineScores: {
      5: 15,
      6: 35,
      7: 64,
      8: 75,
      9: 58,
      10: 54,
      11: 62,
      12: 66,
      13: 54,
      14: 50,
      15: 58,
      16: 70,
      17: 82,
      18: 78,
      19: 56,
      20: 32,
      21: 18,
    },
    transferTip: 'Final unloading point for originating Bauan – Batangas jeepneys.',
  },
  {
    id: 'batstateu-total',
    name: 'Total Gas Station / Near BatStateU Pablo Borbon',
    shortName: 'BatStateU / Total',
    lat: 13.756022,
    lng: 121.051742,
    corridorSegmentId: 'seg-bolbok-batstateu',
    routes: ['Mabini – Batangas'],
    freeFlowSpeedKph: 28,
    recurringPeakHours: [7, 8, 16, 17, 18],
    recurringPeakLabel: 'Usually heavy at 7-9 AM / 4-6:30 PM',
    hourlyBaselineScores: {
      5: 14,
      6: 34,
      7: 66,
      8: 74,
      9: 48,
      10: 40,
      11: 46,
      12: 52,
      13: 44,
      14: 42,
      15: 50,
      16: 68,
      17: 78,
      18: 72,
      19: 48,
      20: 28,
      21: 16,
    },
    transferTip: 'Last stop & terminal on DJPMM Access Rd for Mabini – Batangas passing jeepneys.',
  },
  {
    id: 'bauan-plaza',
    name: 'BPI Bauan / Petron & Citimart Bauan',
    shortName: 'BPI Bauan / Plaza',
    lat: 13.7913875,
    lng: 121.0072969,
    corridorSegmentId: 'seg-bauan-sanpascual',
    routes: ['Bauan – Batangas', 'Lemery – Batangas', 'Mabini – Batangas'],
    freeFlowSpeedKph: 32,
    recurringPeakHours: [6, 7, 17, 18],
    recurringPeakLabel: 'Usually heavy at 6:30-8:30 AM / 5-7 PM',
    hourlyBaselineScores: {
      5: 24,
      6: 54,
      7: 72,
      8: 66,
      9: 44,
      10: 34,
      11: 38,
      12: 46,
      13: 38,
      14: 34,
      15: 44,
      16: 58,
      17: 74,
      18: 70,
      19: 50,
      20: 28,
      21: 16,
    },
    transferTip: 'Primary loading area in front of BPI Bauan / Bauan Plaza for originating & passing jeepneys.',
  },
];

export interface CorridorSegmentDefinition {
  id: string;
  label: string;
  from: { lat: number; lng: number };
  to: { lat: number; lng: number };
  path: Array<{ lat: number; lng: number }>;
  freeFlowSpeedKph: number;
  distanceKm: number;
  routes: string[];
  hotspotIds: string[];
}

export const BW_CORRIDOR_SEGMENTS: CorridorSegmentDefinition[] = [
  {
    id: 'seg-bauan-petron-citimart',
    label: 'BPI Bauan → Petron Bauan → Citimart Bauan',
    from: { lat: 13.7913875, lng: 121.0072969 },
    to: { lat: 13.7904625, lng: 121.0111094 },
    path: [
      { lat: 13.7913875, lng: 121.0072969 },
      { lat: 13.7905625, lng: 121.0096406 },
      { lat: 13.7904625, lng: 121.0111094 },
    ],
    freeFlowSpeedKph: 30,
    distanceKm: 0.55,
    routes: ['Bauan – Batangas', 'Lemery – Batangas', 'Mabini – Batangas'],
    hotspotIds: ['bauan-plaza'],
  },
  {
    id: 'seg-bauan-sanpascual',
    label: 'Citimart Bauan → WalterMart & San Pascual Market',
    from: { lat: 13.7904625, lng: 121.0111094 },
    to: { lat: 13.7876625, lng: 121.0212656 },
    path: [
      { lat: 13.7904625, lng: 121.0111094 },
      { lat: 13.7882625, lng: 121.0201719 },
      { lat: 13.7876625, lng: 121.0212656 },
    ],
    freeFlowSpeedKph: 34,
    distanceKm: 1.45,
    routes: ['Bauan – Batangas', 'Lemery – Batangas', 'Mabini – Batangas'],
    hotspotIds: ['bauan-plaza', 'san-pascual-palengke'],
  },
  {
    id: 'seg-sanpascual-bolbok',
    label: 'San Pascual Market → Diversion Road (Bolbok)',
    from: { lat: 13.7876625, lng: 121.0212656 },
    to: { lat: 13.7707375, lng: 121.0512656 },
    path: [
      { lat: 13.7876625, lng: 121.0212656 },
      { lat: 13.7802, lng: 121.0365 },
      { lat: 13.7707375, lng: 121.0512656 },
    ],
    freeFlowSpeedKph: 36,
    distanceKm: 3.85,
    routes: ['Bauan – Batangas', 'Lemery – Batangas', 'Mabini – Batangas'],
    hotspotIds: ['san-pascual-palengke', 'bolbok-diversion'],
  },
  {
    id: 'seg-bolbok-caedo',
    label: 'Diversion Road (Bolbok) → Caedo / Calicanto',
    from: { lat: 13.7707375, lng: 121.0512656 },
    to: { lat: 13.7648375, lng: 121.0556406 },
    path: [
      { lat: 13.7707375, lng: 121.0512656 },
      { lat: 13.7676, lng: 121.0538 },
      { lat: 13.7648375, lng: 121.0556406 },
    ],
    freeFlowSpeedKph: 30,
    distanceKm: 0.95,
    routes: ['Bauan – Batangas', 'Lemery – Batangas'],
    hotspotIds: ['bolbok-diversion', 'calicanto-caedo'],
  },
  {
    id: 'seg-caedo-lawas',
    label: 'Caedo / Calicanto → WalterMart Lawas & Shell Lawas',
    from: { lat: 13.7648375, lng: 121.0556406 },
    to: { lat: 13.76415, lng: 121.05595 },
    path: [
      { lat: 13.7648375, lng: 121.0556406 },
      { lat: 13.7639625, lng: 121.0563906 },
      { lat: 13.76415, lng: 121.05595 },
    ],
    freeFlowSpeedKph: 28,
    distanceKm: 0.35,
    routes: ['Bauan – Batangas', 'Lemery – Batangas'],
    hotspotIds: ['calicanto-caedo', 'waltermart-lawas'],
  },
  {
    id: 'seg-lawas-poblacion',
    label: 'WalterMart Lawas → Nuciti → Baymall / Jollibee',
    from: { lat: 13.7639625, lng: 121.0563906 },
    to: { lat: 13.7563625, lng: 121.0579844 },
    path: [
      { lat: 13.7639625, lng: 121.0563906 },
      { lat: 13.7599125, lng: 121.0575469 },
      { lat: 13.7563625, lng: 121.0579844 },
    ],
    freeFlowSpeedKph: 24,
    distanceKm: 0.95,
    routes: ['Bauan – Batangas'],
    hotspotIds: ['waltermart-lawas', 'poblacion-rizal'],
  },
  {
    id: 'seg-bolbok-batstateu',
    label: 'Diversion Rd (Bolbok) → Total Gas Station / BatStateU',
    from: { lat: 13.7707375, lng: 121.0512656 },
    to: { lat: 13.756022, lng: 121.051742 },
    path: [
      { lat: 13.7707375, lng: 121.0512656 },
      { lat: 13.7632, lng: 121.0514 },
      { lat: 13.756022, lng: 121.051742 },
    ],
    freeFlowSpeedKph: 28,
    distanceKm: 1.75,
    routes: ['Mabini – Batangas'],
    hotspotIds: ['bolbok-diversion', 'batstateu-total'],
  },
];

function scoreToLevel(score: number): TrafficCongestionLevel {
  if (score >= 82) return 'standstill';
  if (score >= 60) return 'heavy';
  if (score >= 34) return 'slow';
  return 'smooth';
}

export function createSeededTrafficSnapshots(): TrafficSnapshot[] {
  const seeds: TrafficSnapshot[] = [];
  const now = new Date();
  const todayDay = now.getDay();

  // Seed representative morning & evening rush-hour snapshots across hotspots
  const sampleHours = [6, 7, 8, 9, 12, 15, 17, 18, 20];
  BW_TRAFFIC_HOTSPOTS.forEach((h) => {
    sampleHours.forEach((hr) => {
      const score = h.hourlyBaselineScores[hr] ?? 40;
      const speedRatio = Math.max(0.18, 1 - score / 115);
      const speedKph = Math.max(6, Math.round(h.freeFlowSpeedKph * speedRatio));
      const freeFlowMinPerKm = 60 / h.freeFlowSpeedKph;
      const currentMinPerKm = 60 / speedKph;
      const delayMinsPerKm = Number(Math.max(0, currentMinPerKm - freeFlowMinPerKm).toFixed(2));
      const stamp = new Date(now.getTime() - (24 - hr) * 3600000);
      seeds.push({
        id: `seed-${h.id}-${hr}`,
        hotspotId: h.id,
        timestampIso: stamp.toISOString(),
        hourOfDay: hr,
        dayOfWeek: todayDay,
        speedKph,
        congestionScore: score,
        level: scoreToLevel(score),
        delayMinsPerKm,
        punoReportsCount: score >= 65 ? 3 : score >= 45 ? 1 : 0,
      });
    });
  });

  return seeds;
}

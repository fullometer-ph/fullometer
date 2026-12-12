import React from 'react';
import { OccupancyStatus, RouteQueueComposite } from '../../types';
import { OccupancyBadge } from '../Common/OccupancyBadge';

interface BayCardProps {
  composite: RouteQueueComposite;
  isSelected: boolean;
  onSelect: (composite: RouteQueueComposite) => void;
}

function getShortDestination(composite: RouteQueueComposite): string {
  const { route } = composite;
  if (route.route_id === 'route-bauan-batangas') return 'Baymall / Jollibee';
  if (route.route_id === 'route-lemery-batangas') return 'Shell Lawas Terminal';
  if (route.route_id === 'route-mabini-batangas') return 'BatStateU / Total';
  if (route.route_id === 'route-batangas-bauan') return 'BPI Bauan / Plaza';
  if (route.route_id === 'route-batangas-lemery') return 'Via Bauan → Lemery';
  if (route.route_id === 'route-batangas-mabini') return 'Via Bauan → Mabini';
  return route.destination_name.split('(')[0].trim();
}

export const BayCard: React.FC<BayCardProps> = ({ composite, isSelected, onSelect }) => {
  const { route, activeQueue, confidenceScore } = composite;
  const status: OccupancyStatus = activeQueue?.current_occupancy_status || 'Maluwag';
  const loadingLabel = route.is_passing_corridor ? 'Passing pickup' : 'Origin loading';
  const routeCode = route.route_code || route.route_name;
  const destination = getShortDestination(composite);

  return (
    <button
      type="button"
      onClick={() => onSelect(composite)}
      aria-pressed={isSelected}
      className={`shrink-0 w-[76%] sm:w-[240px] lg:w-auto snap-start text-left rounded-2xl p-4 min-h-[112px] border transition cursor-pointer flex flex-col justify-between gap-2.5 ${
        isSelected
          ? 'bg-[var(--brand-700)] text-white border-[var(--brand-700)] shadow-sm'
          : 'bg-[var(--surface)] text-[var(--ink)] border-[var(--line)] hover:border-[var(--accent)]'
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <span
          className={`text-[14px] font-medium truncate ${
            isSelected ? 'text-white/85' : 'text-[var(--ink-muted)]'
          }`}
        >
          {loadingLabel}
        </span>
        <OccupancyBadge
          status={status}
          size="sm"
          inverted={isSelected}
          isStale={Boolean(confidenceScore.isStale) || confidenceScore.reportCount === 0}
        />
      </div>

      <div className="space-y-0.5 min-w-0">
        <p className="text-[16px] font-bold leading-snug truncate">
          {routeCode}
        </p>
        <p
          className={`text-[14px] truncate ${
            isSelected ? 'text-white/90' : 'text-[var(--ink-muted)]'
          }`}
        >
          {destination}
        </p>
      </div>
    </button>
  );
};

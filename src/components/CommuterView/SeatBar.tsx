import React from 'react';
import { OccupancyStatus } from '../../types';

interface SeatBarProps {
  openSeats: number;
  maxCapacity: number;
  status: OccupancyStatus;
  dimmed?: boolean;
}

export const SeatBar: React.FC<SeatBarProps> = ({
  openSeats,
  maxCapacity,
  status,
  dimmed = false,
}) => {
  const safeCap = Math.max(1, maxCapacity);
  const clampedOpen = Math.max(0, Math.min(safeCap, openSeats));
  const openRatioPct = Math.round((clampedOpen / safeCap) * 100);

  const fillColorClass = dimmed
    ? 'bg-[var(--ink-muted)]'
    : status === 'Maluwag'
    ? 'bg-[var(--ok)]'
    : status === 'Kalahati'
    ? 'bg-[var(--warn)]'
    : 'bg-[var(--bad)]';

  return (
    <div className="space-y-1.5 min-w-0">
      <div
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={safeCap}
        aria-valuenow={clampedOpen}
        aria-label={`${clampedOpen} of ${safeCap} seats open`}
        className="h-2 w-full rounded-full bg-[var(--line)] overflow-hidden"
      >
        <div
          className={`h-full rounded-full transition-all duration-200 ${fillColorClass}`}
          style={{ width: `${clampedOpen > 0 ? Math.max(8, openRatioPct) : 4}%` }}
        />
      </div>
      <p className="text-[14px] font-medium text-[var(--ink)] tabular-nums">
        {clampedOpen} of {safeCap} seats open
      </p>
    </div>
  );
};

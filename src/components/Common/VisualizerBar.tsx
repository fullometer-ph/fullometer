import React from 'react';
import { OccupancyStatus } from '../../types';

interface VisualizerBarProps {
  currentCount: number;
  maxCapacity: number;
  status: OccupancyStatus;
  showSeatGrid?: boolean;
}

export const VisualizerBar: React.FC<VisualizerBarProps> = ({
  currentCount,
  maxCapacity,
  status,
  showSeatGrid = false,
}) => {
  const safeCapacity = maxCapacity > 0 ? maxCapacity : 18;
  const percentage = Math.min(100, Math.round((currentCount / safeCapacity) * 100));

  const colorStyles = {
    Maluwag: {
      bar: 'bg-[#10B981]',
      text: 'text-[#065F46]',
      bg: 'bg-emerald-100',
    },
    Kalahati: {
      bar: 'bg-[#F59E0B]',
      text: 'text-[#92400E]',
      bg: 'bg-amber-100',
    },
    Puno: {
      bar: 'bg-[#EF4444]',
      text: 'text-[#991B1B]',
      bg: 'bg-red-100',
    },
  }[status];

  return (
    <div className="w-full space-y-1.5">
      <div className="flex items-center justify-between text-xs font-semibold">
        <span className="text-[#64748B]">Capacity Progress</span>
        <span className={`${colorStyles.text} font-bold font-mono`}>
          {currentCount}/{safeCapacity} Seats ({percentage}%)
        </span>
      </div>

      {/* Progress Track */}
      <div className="relative h-2.5 w-full overflow-hidden rounded-full bg-slate-200">
        <div
          className={`h-full transition-all duration-500 ease-out ${colorStyles.bar}`}
          style={{ width: `${percentage}%` }}
        />
      </div>

      {/* Optional Visual Seat Blocks preview */}
      {showSeatGrid && (
        <div className="pt-2">
          <div className="flex flex-wrap gap-1">
            {Array.from({ length: safeCapacity }).map((_, i) => {
              const isFilled = i < currentCount;
              return (
                <div
                  key={i}
                  title={`Seat ${i + 1}: ${isFilled ? 'Occupied' : 'Vacant'}`}
                  className={`h-4 w-4 rounded-xs border transition-colors flex items-center justify-center text-[9px] font-mono ${
                    isFilled
                      ? `${colorStyles.bar} text-white border-transparent`
                      : 'bg-slate-100 text-slate-400 border-slate-300'
                  }`}
                >
                  {i + 1}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};

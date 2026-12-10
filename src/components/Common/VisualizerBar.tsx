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
      bar: 'bg-[#16A34A]',
      text: 'text-[#166534]',
    },
    Kalahati: {
      bar: 'bg-[#F5B53D]',
      text: 'text-[#92400E]',
    },
    Puno: {
      bar: 'bg-[#E5533D]',
      text: 'text-[#991B1B]',
    },
  }[status];

  return (
    <div className="w-full space-y-1.5">
      <div className="flex items-center justify-between text-[13px] font-medium">
        <span className="text-[#3F5F6B]">Seat fill</span>
        <span className={`${colorStyles.text} font-semibold tabular-nums`}>
          {currentCount}/{safeCapacity} seats ({percentage}%)
        </span>
      </div>

      <div className="relative h-2 w-full overflow-hidden rounded-full bg-[#E3EEF1]">
        <div
          className={`h-full transition-all duration-300 ease-out ${colorStyles.bar}`}
          style={{ width: `${percentage}%` }}
        />
      </div>

      {showSeatGrid && (
        <div className="pt-2">
          <div className="flex flex-wrap gap-1">
            {Array.from({ length: safeCapacity }).map((_, i) => {
              const isFilled = i < currentCount;
              return (
                <div
                  key={i}
                  title={`Seat ${i + 1}: ${isFilled ? 'Occupied' : 'Open'}`}
                  className={`h-5 w-5 rounded-md border transition-colors flex items-center justify-center text-[11px] font-medium tabular-nums ${
                    isFilled
                      ? `${colorStyles.bar} text-white border-transparent`
                      : 'bg-[#F6FAFB] text-[#3F5F6B] border-[#E3EEF1]'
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

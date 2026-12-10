import React, { useState, useEffect } from 'react';
import { OccupancyStatus } from '../../types';
import { Clock } from 'lucide-react';

interface LiveDispatchIndicatorProps {
  estimatedDispatchTime?: string;
  status?: OccupancyStatus;
  size?: 'sm' | 'md' | 'lg';
  compact?: boolean;
}

export const LiveDispatchIndicator: React.FC<LiveDispatchIndicatorProps> = ({
  estimatedDispatchTime,
  status = 'Maluwag',
  compact = false,
}) => {
  const [secondsRemaining, setSecondsRemaining] = useState<number>(() => {
    if (!estimatedDispatchTime) return 240;
    const diff = Math.round((new Date(estimatedDispatchTime).getTime() - Date.now()) / 1000);
    return Math.max(0, diff);
  });

  useEffect(() => {
    if (!estimatedDispatchTime) return;
    const diff = Math.round((new Date(estimatedDispatchTime).getTime() - Date.now()) / 1000);
    setSecondsRemaining(Math.max(0, diff));
  }, [estimatedDispatchTime]);

  useEffect(() => {
    const timer = setInterval(() => {
      if (estimatedDispatchTime) {
        const diff = Math.round((new Date(estimatedDispatchTime).getTime() - Date.now()) / 1000);
        setSecondsRemaining(diff > -15 ? Math.max(0, diff) : 300);
      } else {
        setSecondsRemaining((prev) => (prev > 0 ? prev - 1 : 240));
      }
    }, 1000);

    return () => clearInterval(timer);
  }, [estimatedDispatchTime]);

  const mins = Math.floor(secondsRemaining / 60);
  const secs = secondsRemaining % 60;

  const dotColor =
    status === 'Maluwag'
      ? 'bg-[#16A34A]'
      : status === 'Kalahati'
      ? 'bg-[#F5B53D]'
      : 'bg-[#E5533D]';

  const formattedTime =
    secondsRemaining <= 15
      ? 'Departing now'
      : `${mins}m ${secs < 10 ? `0${secs}` : secs}s`;

  if (compact) {
    return (
      <div className="inline-flex items-center gap-1.5 tabular-nums">
        <span className={`inline-flex rounded-full h-2 w-2 ${dotColor}`} aria-hidden="true" />
        <span className="font-semibold text-[13px] text-[#0B3C4C]">{formattedTime}</span>
      </div>
    );
  }

  return (
    <div className="flex flex-col space-y-1">
      <div className="flex items-center justify-between gap-1 text-[13px] text-[#3F5F6B]">
        <span className="flex items-center gap-1 font-medium">
          <Clock className="w-3.5 h-3.5 text-[#0A5A70]" aria-hidden="true" />
          <span>Est. departure</span>
        </span>
        <span className={`inline-flex rounded-full h-2 w-2 ${dotColor}`} aria-hidden="true" />
      </div>

      <p className="font-semibold text-[16px] text-[#0B3C4C] tabular-nums">
        {formattedTime}
      </p>
    </div>
  );
};

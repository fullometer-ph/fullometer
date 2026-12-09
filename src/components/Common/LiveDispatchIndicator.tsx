import React, { useState, useEffect } from 'react';
import { OccupancyStatus } from '../../types';
import { Clock, Activity } from 'lucide-react';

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

  // Sync immediately when preset switches or auto-simulation adjusts estimatedDispatchTime
  useEffect(() => {
    if (!estimatedDispatchTime) return;
    const diff = Math.round((new Date(estimatedDispatchTime).getTime() - Date.now()) / 1000);
    setSecondsRemaining(Math.max(0, diff));
  }, [estimatedDispatchTime]);

  useEffect(() => {
    // Dynamic real-time second ticker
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

  // Color accents based on occupancy status
  const statusTheme = {
    Maluwag: {
      pingColor: 'bg-emerald-500',
      dotColor: 'bg-emerald-500',
      textColor: 'text-emerald-700',
      bgBadge: 'bg-emerald-50 border-emerald-200',
      label: 'On Schedule',
    },
    Kalahati: {
      pingColor: 'bg-amber-500',
      dotColor: 'bg-amber-500',
      textColor: 'text-amber-800',
      bgBadge: 'bg-amber-50 border-amber-200',
      label: 'Filling Up',
    },
    Puno: {
      pingColor: 'bg-rose-500',
      dotColor: 'bg-rose-500',
      textColor: 'text-rose-700',
      bgBadge: 'bg-rose-50 border-rose-200',
      label: 'Boarding Ready',
    },
  }[status];

  const formattedTime =
    secondsRemaining <= 15
      ? 'Departing Now'
      : `${mins}m ${secs < 10 ? `0${secs}` : secs}s`;

  if (compact) {
    return (
      <div className="inline-flex items-center gap-1.5 font-mono">
        <span className="relative flex h-2 w-2">
          <span
            className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${statusTheme.pingColor}`}
          />
          <span
            className={`relative inline-flex rounded-full h-2 w-2 ${statusTheme.dotColor}`}
          />
        </span>
        <span className="font-extrabold text-xs text-slate-800 tracking-tight">
          {formattedTime}
        </span>
      </div>
    );
  }

  return (
    <div className="flex flex-col space-y-1">
      <div className="flex items-center justify-between gap-1 text-[11px] text-slate-500">
        <span className="flex items-center gap-1 font-semibold">
          <Clock className="w-3.5 h-3.5 text-cyan-600" />
          <span>Est. Departure</span>
        </span>

        {/* Live Heartbeat Sync Indicator */}
        <span
          className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md font-mono text-[9px] font-black uppercase border ${statusTheme.bgBadge} ${statusTheme.textColor}`}
        >
          <span className="relative flex h-1.5 w-1.5">
            <span
              className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${statusTheme.pingColor}`}
            />
            <span
              className={`relative inline-flex rounded-full h-1.5 w-1.5 ${statusTheme.dotColor}`}
            />
          </span>
          <span>LIVE</span>
        </span>
      </div>

      <div className="flex items-baseline justify-between pt-0.5">
        <div className="flex items-center gap-2">
          <p className="font-extrabold text-sm sm:text-base text-[#1E293B] font-mono tracking-tight">
            {formattedTime}
          </p>
        </div>

        {/* Dynamic Telemetry Seconds Pulse */}
        <span className="text-[10px] text-slate-400 font-mono flex items-center gap-0.5">
          <Activity className="w-2.5 h-2.5 text-cyan-500 animate-pulse" />
          <span>GPS live</span>
        </span>
      </div>
    </div>
  );
};

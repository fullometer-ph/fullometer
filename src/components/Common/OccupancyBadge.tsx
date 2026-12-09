import React from 'react';
import { OccupancyStatus } from '../../types';

interface OccupancyBadgeProps {
  status: OccupancyStatus;
  size?: 'sm' | 'md' | 'lg';
  showIcon?: boolean;
  labelMode?: 'maluwag' | 'luwag';
  isStale?: boolean;
  className?: string;
}

export const OccupancyBadge: React.FC<OccupancyBadgeProps> = ({
  status,
  size = 'md',
  showIcon = true,
  labelMode = 'maluwag',
  isStale = false,
  className = '',
}) => {
  const config = isStale
    ? {
        bg: 'bg-slate-100 opacity-75',
        border: 'border-slate-300',
        text: 'text-slate-600',
        dot: 'bg-slate-400',
        label: 'NEEDS UPDATE',
        sublabel: 'Report >20 mins old',
        emoji: '⚪',
      }
    : {
        Maluwag: {
          bg: 'bg-[#D1FAE5]',
          border: 'border-[#10B981]/40',
          text: 'text-[#065F46]',
          dot: 'bg-[#10B981]',
          label: labelMode === 'luwag' ? 'LUWAG' : 'MALUWAG',
          sublabel: 'Plenty of seats',
          emoji: '🟢',
        },
        Kalahati: {
          bg: 'bg-[#FEF3C7]',
          border: 'border-[#F59E0B]/40',
          text: 'text-[#92400E]',
          dot: 'bg-[#F59E0B]',
          label: 'KALAHATI',
          sublabel: 'Half-full · moderate seats',
          emoji: '🟡',
        },
        Puno: {
          bg: 'bg-[#FEE2E2]',
          border: 'border-[#EF4444]/40',
          text: 'text-[#991B1B]',
          dot: 'bg-[#EF4444]',
          label: 'PUNO',
          sublabel: 'Full',
          emoji: '🔴',
        },
      }[status] || {
        bg: 'bg-gray-100',
        border: 'border-gray-300',
        text: 'text-gray-700',
        dot: 'bg-gray-400',
        label: status,
        sublabel: '',
        emoji: '⚪',
      };

  const sizeClasses = {
    sm: 'text-[11px] px-2.5 py-0.5 font-extrabold tracking-wide',
    md: 'text-xs px-2.5 py-1 font-extrabold tracking-wide',
    lg: 'text-xs sm:text-sm px-3 py-1.5 font-black tracking-wide',
  }[size];

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border shadow-xs transition-all whitespace-nowrap ${config.bg} ${config.border} ${config.text} ${sizeClasses} ${className}`}
    >
      {showIcon && (
        <span className={`inline-flex rounded-full h-2 w-2 shrink-0 ${config.dot}`} />
      )}
      <span>{config.label}</span>
    </span>
  );
};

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
  isStale = false,
  className = '',
}) => {
  const config = isStale
    ? {
        bg: 'bg-[#F6FAFB]',
        border: 'border-[#E3EEF1]',
        text: 'text-[#3F5F6B]',
        dot: 'bg-[#3F5F6B]',
        label: 'Needs update',
      }
    : {
        Maluwag: {
          bg: 'bg-[#EAFBF0]',
          border: 'border-[#BBF7D0]',
          text: 'text-[#166534]',
          dot: 'bg-[#16A34A]',
          label: 'Maluwag',
        },
        Kalahati: {
          bg: 'bg-[#FEF7E6]',
          border: 'border-[#FDE68A]',
          text: 'text-[#92400E]',
          dot: 'bg-[#F5B53D]',
          label: 'Kalahati',
        },
        Puno: {
          bg: 'bg-[#FDECEC]',
          border: 'border-[#FECACA]',
          text: 'text-[#991B1B]',
          dot: 'bg-[#E5533D]',
          label: 'Puno',
        },
      }[status] || {
        bg: 'bg-[#F6FAFB]',
        border: 'border-[#E3EEF1]',
        text: 'text-[#3F5F6B]',
        dot: 'bg-[#3F5F6B]',
        label: status,
      };

  const sizeClasses = {
    sm: 'text-[12px] px-2.5 py-0.5 font-semibold',
    md: 'text-[13px] px-2.5 py-1 font-semibold',
    lg: 'text-[14px] px-3 py-1 font-semibold',
  }[size];

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border whitespace-nowrap ${config.bg} ${config.border} ${config.text} ${sizeClasses} ${className}`}
    >
      {showIcon && (
        <span className={`inline-flex rounded-full h-2 w-2 shrink-0 ${config.dot}`} aria-hidden="true" />
      )}
      <span>{config.label}</span>
    </span>
  );
};

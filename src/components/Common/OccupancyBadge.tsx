import React from 'react';
import { OccupancyStatus } from '../../types';
import { CheckCircle2, Users, AlertCircle, Clock } from 'lucide-react';

interface OccupancyBadgeProps {
  status: OccupancyStatus;
  size?: 'sm' | 'md' | 'lg';
  showIcon?: boolean;
  labelMode?: 'maluwag' | 'luwag';
  isStale?: boolean;
  inverted?: boolean;
  className?: string;
}

export const OccupancyBadge: React.FC<OccupancyBadgeProps> = ({
  status,
  size = 'md',
  showIcon = true,
  isStale = false,
  inverted = false,
  className = '',
}) => {
  const displayLabel =
    status === 'Maluwag' ? 'Luwag' : status === 'Kalahati' ? 'Kalahati' : 'Puno';

  if (isStale) {
    return (
      <span
        className={`inline-flex items-center gap-1.5 rounded-lg border whitespace-nowrap ${
          inverted
            ? 'bg-white/15 border-white/25 text-white'
            : 'bg-[var(--surface-subtle)] border-[var(--line)] text-[var(--ink-muted)]'
        } ${
          size === 'sm'
            ? 'text-[12px] px-2 py-0.5 font-semibold'
            : size === 'lg'
            ? 'text-[14px] px-3 py-1 font-semibold'
            : 'text-[13px] px-2.5 py-1 font-semibold'
        } ${className}`}
      >
        {showIcon && <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />}
        <span>Estimate</span>
      </span>
    );
  }

  const config = {
    Maluwag: {
      style: inverted
        ? 'bg-[var(--ok)]/25 border-[var(--ok)]/60 text-white'
        : 'bg-[var(--ok-bg)] border-[var(--ok)]/30 text-[var(--ok-text)]',
      icon: <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />,
    },
    Kalahati: {
      style: inverted
        ? 'bg-[var(--warn)]/25 border-[var(--warn)]/60 text-white'
        : 'bg-[var(--warn-bg)] border-[var(--warn)]/30 text-[var(--warn-text)]',
      icon: <Users className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />,
    },
    Puno: {
      style: inverted
        ? 'bg-[var(--bad)]/30 border-[var(--bad)]/60 text-white'
        : 'bg-[var(--bad-bg)] border-[var(--bad)]/30 text-[var(--bad-text)]',
      icon: <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />,
    },
  }[status] || {
    style: 'bg-[var(--surface-subtle)] border-[var(--line)] text-[var(--ink-muted)]',
    icon: <Users className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />,
  };

  const sizeClasses = {
    sm: 'text-[12px] px-2 py-0.5 font-semibold',
    md: 'text-[13px] px-2.5 py-1 font-semibold',
    lg: 'text-[14px] px-3 py-1 font-semibold',
  }[size];

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-lg border whitespace-nowrap ${config.style} ${sizeClasses} ${className}`}
    >
      {showIcon && config.icon}
      <span>{displayLabel}</span>
    </span>
  );
};

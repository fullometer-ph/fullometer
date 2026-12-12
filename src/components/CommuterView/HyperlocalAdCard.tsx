import React, { useState } from 'react';
import { Ad_Campaign } from '../../types';
import { useApp } from '../../context/AppContext';
import { Tag, Check } from 'lucide-react';

interface HyperlocalAdCardProps {
  ad: Ad_Campaign;
  onRedeem?: (ad: Ad_Campaign) => void;
}

export const HyperlocalAdCard: React.FC<HyperlocalAdCardProps> = ({ ad, onRedeem }) => {
  const { recordAdClick, playChime } = useApp();
  const [copied, setCopied] = useState(false);

  const handleClaim = () => {
    recordAdClick(ad.campaign_id);
    playChime('click');
    if (onRedeem) {
      onRedeem(ad);
      return;
    }
    if (ad.discount_code) {
      navigator.clipboard?.writeText(ad.discount_code);
      setCopied(true);
      setTimeout(() => setCopied(false), 3000);
    }
  };

  return (
    <div className="rounded-2xl bg-[var(--surface)] border border-[var(--line)] p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
      <div className="space-y-1 min-w-0">
        <div className="flex flex-wrap items-center gap-2 text-[14px]">
          <span className="px-2 py-0.5 rounded-md bg-[var(--perk-bg)] text-[var(--perk-text)] border border-[var(--perk)]/40 font-semibold text-[12px]">
            {ad.badge_text ? `Perk · ${ad.badge_text}` : 'Sponsored'}
          </span>
          <span className="font-semibold text-[var(--ink)]">{ad.merchant_name}</span>
          <span className="text-[var(--ink-muted)] tabular-nums">
            · {ad.distance_meters} m from stop
          </span>
        </div>
        <p className="text-[15px] font-semibold text-[var(--ink)]">{ad.headline}</p>
        <p className="text-[14px] text-[var(--ink-muted)] leading-snug">{ad.body_text}</p>
      </div>

      <button
        type="button"
        onClick={handleClaim}
        className="w-full sm:w-auto px-4 min-h-[44px] rounded-xl border border-[var(--perk)] text-[var(--perk-text)] bg-[var(--perk-bg)] hover:opacity-90 text-[14px] font-semibold transition inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer"
      >
        {copied ? (
          <>
            <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Copied {ad.discount_code}</span>
          </>
        ) : (
          <>
            <Tag className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Claim perk</span>
          </>
        )}
      </button>
    </div>
  );
};

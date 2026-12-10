import React, { useState } from 'react';
import { Ad_Campaign } from '../../types';
import { useApp } from '../../context/AppContext';
import { Coffee, Tag, Check } from 'lucide-react';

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
    <div className="rounded-2xl bg-white border border-[#E3EEF1] p-4 sm:p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
      <div className="space-y-1 min-w-0">
        <div className="flex flex-wrap items-center gap-2 text-[13px] text-[#3F5F6B]">
          <span className="inline-flex items-center gap-1.5 font-semibold text-[#0B3C4C]">
            <Coffee className="w-4 h-4 text-[#0A5A70] shrink-0" aria-hidden="true" />
            <span>{ad.merchant_name}</span>
          </span>
          {ad.badge_text && (
            <span className="px-2 py-0.5 rounded-lg bg-[#EAF6F8] text-[#0A5A70] font-semibold text-[12px]">
              {ad.badge_text}
            </span>
          )}
          <span className="tabular-nums">{ad.distance_meters} m away</span>
        </div>
        <p className="text-[15px] font-semibold text-[#0B3C4C]">{ad.headline}</p>
        <p className="text-[13px] text-[#3F5F6B] leading-snug">{ad.body_text}</p>
      </div>

      <button
        type="button"
        onClick={handleClaim}
        className="w-full sm:w-auto px-4 min-h-[44px] rounded-xl border border-[#0A5A70] text-[#0A5A70] hover:bg-[#EAF6F8] text-[14px] font-semibold transition inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer"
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

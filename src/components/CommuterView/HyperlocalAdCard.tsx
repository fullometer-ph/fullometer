import React, { useState } from 'react';
import { Ad_Campaign } from '../../types';
import { useApp } from '../../context/AppContext';
import { Coffee, Tag, Check, ExternalLink, MapPin, Sparkles } from 'lucide-react';

interface HyperlocalAdCardProps {
  ad: Ad_Campaign;
}

export const HyperlocalAdCard: React.FC<HyperlocalAdCardProps> = ({ ad }) => {
  const { recordAdClick, playChime } = useApp();
  const [copied, setCopied] = useState(false);

  const handleClaim = () => {
    recordAdClick(ad.campaign_id);
    playChime('click');
    if (ad.discount_code) {
      navigator.clipboard?.writeText(ad.discount_code);
      setCopied(true);
      setTimeout(() => setCopied(false), 3000);
    }
  };

  return (
    <div className="my-3 rounded-2xl bg-gradient-to-r from-amber-500/10 via-orange-500/5 to-amber-500/10 border-2 border-amber-300/80 p-4 sm:p-5 shadow-xs relative overflow-hidden">
      {/* Geofence verified badge */}
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900 font-extrabold text-[10px] tracking-wide border border-amber-300">
          <Sparkles className="w-3 h-3 text-amber-600 shrink-0" />
          <span>HYPERLOCAL TERMINAL OFFER • {ad.distance_meters}m AWAY</span>
        </span>
        {ad.badge_text && (
          <span className="bg-cyan-800 text-amber-300 px-2 py-0.5 rounded-md text-[10px] font-black tracking-wide shrink-0">
            {ad.badge_text}
          </span>
        )}
      </div>

      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div className="space-y-1 min-w-0">
          <h4 className="font-extrabold text-sm sm:text-base text-cyan-950 flex items-center gap-2">
            <Coffee className="w-4 h-4 text-amber-600 shrink-0" />
            <span>{ad.merchant_name}</span>
          </h4>
          <p className="font-bold text-xs text-slate-800">{ad.headline}</p>
          <p className="text-xs text-[#64748B] leading-relaxed max-w-lg">{ad.body_text}</p>
        </div>

        {/* Claim / Voucher button */}
        <div className="shrink-0 w-full sm:w-auto">
          <button
            type="button"
            onClick={handleClaim}
            className="w-full sm:w-auto px-4 py-2.5 min-h-[44px] rounded-xl bg-cyan-700 hover:bg-cyan-800 text-white text-xs font-bold transition flex items-center justify-center gap-1.5 shadow-sm cursor-pointer"
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-400" />
                <span>Code Copied: {ad.discount_code}</span>
              </>
            ) : (
              <>
                <Tag className="w-3.5 h-3.5 text-amber-400" />
                <span>Show Screen for {ad.discount_code || 'Promo'}</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};

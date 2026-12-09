import React, { useState } from 'react';
import { Ad_Campaign } from '../../types';
import { useApp } from '../../context/AppContext';
import { X, Check, Copy, Tag, MapPin, Sparkles, QrCode, Store, Clock } from 'lucide-react';

interface VoucherRedeemModalProps {
  voucher: Ad_Campaign;
  onClose: () => void;
}

export const VoucherRedeemModal: React.FC<VoucherRedeemModalProps> = ({ voucher, onClose }) => {
  const { playChime, claimVoucher } = useApp();
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    playChime('click');
    if (voucher.discount_code) {
      navigator.clipboard?.writeText(voucher.discount_code);
      setCopied(true);
      claimVoucher(voucher.campaign_id);
      setTimeout(() => setCopied(false), 3000);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 p-0 sm:p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Commuter Perk Voucher"
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-md rounded-t-2xl sm:rounded-2xl bg-white p-5 sm:p-6 shadow-2xl text-[#1E293B] max-h-[90dvh] overflow-y-auto no-scrollbar overscroll-contain animate-in slide-in-from-bottom sm:zoom-in-95 duration-150"
      >
        <div className="sm:hidden pb-3 flex justify-center">
          <div className="w-10 h-1.5 rounded-full bg-slate-300" />
        </div>
        <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2 min-w-0">
            <span className="p-1.5 rounded-xl bg-amber-100 text-amber-800 shrink-0">
              <Tag className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <h3 className="font-extrabold text-sm text-cyan-950 truncate">Commuter Perk Voucher</h3>
              <p className="text-[10px] text-slate-500 truncate">Official FullOMeter Partner Merchant</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close voucher modal"
            className="min-h-[44px] min-w-[44px] rounded-full text-slate-400 hover:text-slate-600 hover:bg-slate-100 flex items-center justify-center shrink-0 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Merchant Info */}
        <div className="mt-4 text-center space-y-1">
          <div className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-cyan-50 border border-cyan-200 text-cyan-950 text-[10px] font-black uppercase">
            <Store className="w-3 h-3 text-cyan-600" />
            <span>{voucher.merchant_category}</span>
          </div>
          <h2 className="text-lg font-black text-cyan-950">{voucher.merchant_name}</h2>
          <p className="text-xs font-bold text-amber-600">{voucher.headline}</p>
        </div>

        {/* Voucher Pass Card */}
        <div className="my-4 p-4 rounded-2xl bg-gradient-to-br from-amber-500/10 via-orange-500/10 to-amber-500/5 border-2 border-dashed border-amber-400/80 text-center space-y-3 relative">
          <div className="space-y-1">
            <span className="text-[10px] uppercase font-bold text-slate-500 block">Voucher Code</span>
            <div className="font-mono font-black text-2xl tracking-wider text-cyan-950 select-all bg-white py-1.5 px-3 rounded-xl border border-amber-300 shadow-inner">
              {voucher.discount_code || 'PUNO20'}
            </div>
          </div>

          {/* Simulated QR / Barcode */}
          <div className="bg-white p-2 rounded-xl border border-slate-200 inline-block mx-auto max-w-full">
            <div className="flex items-center justify-center gap-2 h-12 w-full max-w-[12rem] px-4 font-mono text-[9px] tracking-widest text-slate-400 bg-slate-50 rounded-lg border border-slate-100">
              <QrCode className="w-7 h-7 text-slate-800" />
              <div className="text-left font-mono">
                <span className="block text-[8px] text-slate-400">SCAN AT REGISTER</span>
                <span className="font-bold text-slate-900">{voucher.discount_code}</span>
              </div>
            </div>
          </div>

          <p className="text-xs text-slate-700 leading-snug">{voucher.body_text}</p>

          {/* Location Stop on Route */}
          {voucher.stop_landmark && (
            <div className="pt-2 border-t border-amber-300/60 flex items-center justify-center gap-1.5 text-xs text-slate-600 font-semibold">
              <MapPin className="w-3.5 h-3.5 text-cyan-600 shrink-0" />
              <span>Location: {voucher.stop_landmark}</span>
            </div>
          )}
        </div>

        {/* Instructions */}
        <div className="text-[11px] text-slate-500 bg-slate-50 p-3 rounded-xl border border-slate-200 space-y-1">
          <p className="font-bold text-slate-700">How to redeem:</p>
          <p>1. Present this screen to the cashier when paying your bill or ordering.</p>
          <p>2. Tap "Copy Code" below to copy code to your clipboard.</p>
        </div>

        {/* Actions */}
        <div className="mt-4 flex gap-2">
          <button
            onClick={handleCopy}
            className="flex-1 py-3 px-4 rounded-xl bg-cyan-600 hover:bg-cyan-700 text-white font-bold text-xs flex items-center justify-center gap-2 shadow-md shadow-cyan-600/20 cursor-pointer min-h-[46px]"
          >
            {copied ? (
              <>
                <Check className="w-4 h-4 text-emerald-300" />
                <span>Code Copied!</span>
              </>
            ) : (
              <>
                <Copy className="w-4 h-4" />
                <span>Copy Code & Claim</span>
              </>
            )}
          </button>

          <button
            onClick={onClose}
            className="py-3 px-4 rounded-xl border border-slate-300 text-slate-700 font-bold text-xs hover:bg-slate-50 cursor-pointer min-h-[46px]"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};

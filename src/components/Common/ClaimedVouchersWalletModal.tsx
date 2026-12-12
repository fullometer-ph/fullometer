import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { Ad_Campaign } from '../../types';
import { VoucherRedeemModal } from './VoucherRedeemModal';
import { AddMerchantVoucherModal } from './AddMerchantVoucherModal';
import {
  X,
  Ticket,
  MapPin,
  Store,
  ExternalLink,
  Plus,
  ShoppingBag,
  Sparkles,
} from 'lucide-react';

interface ClaimedVouchersWalletModalProps {
  onClose: () => void;
}

export const ClaimedVouchersWalletModal: React.FC<ClaimedVouchersWalletModalProps> = ({
  onClose,
}) => {
  const { claimedVouchers, ads, routes, playChime } = useApp();
  const [selectedVoucher, setSelectedVoucher] = useState<Ad_Campaign | null>(null);
  const [showAddMerchant, setShowAddMerchant] = useState(false);

  // Find all claimed voucher campaign objects
  const claimedCampaigns = ads.filter((a) => claimedVouchers.includes(a.campaign_id));

  return (
    <>
      <div
        className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 p-0 sm:p-4 backdrop-blur-xs"
        onClick={onClose}
      >
        <div
          role="dialog"
          aria-modal="true"
          aria-label="My Saved Route Vouchers"
          onClick={(e) => e.stopPropagation()}
          className="w-full sm:max-w-lg rounded-t-2xl sm:rounded-2xl bg-white p-5 sm:p-6 shadow-2xl text-[#1E293B] max-h-[90dvh] overflow-y-auto no-scrollbar overscroll-contain animate-in slide-in-from-bottom sm:zoom-in-95 duration-150"
        >
          <div className="sm:hidden pb-3 flex justify-center">
            <div className="w-10 h-1.5 rounded-full bg-slate-300" />
          </div>
          {/* Header */}
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="p-2 rounded-xl bg-amber-100 text-amber-800 shrink-0">
                <Ticket className="w-5 h-5" />
              </span>
              <div className="min-w-0">
                <h2 className="text-base sm:text-lg font-black text-cyan-950 truncate">
                  My Saved Route Vouchers
                </h2>
                <p className="text-xs text-slate-500">
                  {claimedCampaigns.length} ready-to-redeem perk{claimedCampaigns.length === 1 ? '' : 's'} on your Batangas routes
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close saved vouchers wallet"
              className="min-h-[44px] min-w-[44px] rounded-full text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition flex items-center justify-center shrink-0 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* List of Claimed Vouchers */}
          <div className="mt-4 space-y-3">
            {claimedCampaigns.length === 0 ? (
              <div className="p-8 text-center bg-slate-50 rounded-2xl border border-dashed border-slate-300 space-y-2">
                <ShoppingBag className="w-10 h-10 text-slate-400 mx-auto" />
                <h4 className="font-bold text-sm text-slate-700">No vouchers claimed yet</h4>
                <p className="text-xs text-slate-500 max-w-xs mx-auto">
                  Browse the Bauan – Batangas, Lemery – Batangas, and Mabini – Batangas routes and tap &quot;Claim Perk&quot; to save merchant discounts along Bauan, San Pascual, Bolbok, and Batangas City.
                </p>
              </div>
            ) : (
              claimedCampaigns.map((voucher) => {
                const targetRoute = routes.find((r) => r.route_id === voucher.route_id);
                return (
                  <div
                    key={voucher.campaign_id}
                    className="p-4 rounded-2xl bg-gradient-to-r from-amber-500/10 via-orange-500/5 to-amber-500/10 border-2 border-amber-300/80 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:border-amber-400 transition"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="font-extrabold text-sm text-cyan-950">
                          {voucher.merchant_name}
                        </span>
                        <span className="bg-cyan-800 text-amber-300 text-[10px] font-black px-2 py-0.5 rounded-md uppercase">
                          {voucher.badge_text || 'PERK'}
                        </span>
                      </div>

                      <p className="text-xs font-bold text-slate-800">{voucher.headline}</p>

                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500 pt-0.5">
                        {voucher.stop_landmark && (
                          <span className="flex items-center gap-1">
                            <MapPin className="w-3 h-3 text-cyan-600" />
                            <span>Stop: {voucher.stop_landmark}</span>
                          </span>
                        )}
                        {targetRoute && (
                          <span className="text-slate-400 font-mono text-[10px]">
                            Route: {targetRoute.origin_name} ➔ {targetRoute.destination_name}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex sm:flex-col items-center sm:items-end justify-between gap-2">
                      <span className="text-xs font-mono font-black text-amber-700 bg-white px-2 py-1 rounded-lg border border-amber-300">
                        {voucher.discount_code}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          playChime('click');
                          setSelectedVoucher(voucher);
                        }}
                        className="px-3.5 py-2 min-h-[44px] rounded-xl bg-cyan-600 hover:bg-cyan-700 text-white text-xs font-bold flex items-center gap-1 cursor-pointer shadow-xs whitespace-nowrap"
                      >
                        <Ticket className="w-3.5 h-3.5" />
                        <span>Show Barcode</span>
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Business Callout Footer */}
          <div className="mt-5 p-3.5 rounded-2xl bg-cyan-800 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-3 border border-cyan-700">
            <div className="flex items-center gap-2 min-w-0">
              <Store className="w-4 h-4 text-amber-300 shrink-0" />
              <p className="text-xs text-cyan-50">
                Are you a local merchant on a Batangas PUV route?
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                playChime('click');
                setShowAddMerchant(true);
              }}
              className="w-full sm:w-auto justify-center px-3.5 py-2 min-h-[44px] rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-bold flex items-center gap-1 shrink-0 cursor-pointer border border-cyan-400/40"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Merchant</span>
            </button>
          </div>

          {/* Close Action */}
          <div className="mt-4 pt-3 border-t border-slate-100 text-right">
            <button
              type="button"
              onClick={onClose}
              className="w-full sm:w-auto px-5 py-2.5 rounded-xl border border-slate-300 text-slate-700 font-bold text-xs hover:bg-slate-50 cursor-pointer"
            >
              Close Wallet
            </button>
          </div>
        </div>
      </div>

      {/* Show barcode / QR modal */}
      {selectedVoucher && (
        <VoucherRedeemModal voucher={selectedVoucher} onClose={() => setSelectedVoucher(null)} />
      )}

      {/* Add merchant modal */}
      {showAddMerchant && (
        <AddMerchantVoucherModal onClose={() => setShowAddMerchant(false)} />
      )}
    </>
  );
};

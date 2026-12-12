import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { MerchantTier } from '../../types';
import {
  X,
  Store,
  Tag,
  MapPin,
  Sparkles,
  CheckCircle2,
  Eye,
  Coffee,
  Coins,
  ShieldCheck,
  TrendingUp,
  Percent,
  Calculator,
  HelpCircle,
  Award,
} from 'lucide-react';

interface AddMerchantVoucherModalProps {
  initialRouteId?: string;
  onClose: () => void;
}

export const AddMerchantVoucherModal: React.FC<AddMerchantVoucherModalProps> = ({
  initialRouteId,
  onClose,
}) => {
  const { routes, terminals, addMerchantVoucher, playChime } = useApp();

  const [partnerTier, setPartnerTier] = useState<MerchantTier>('Free_Community');
  const [merchantName, setMerchantName] = useState('');
  const [category, setCategory] = useState('Lomi & Native Eatery');
  const [targetRouteId, setTargetRouteId] = useState(initialRouteId || routes[0]?.route_id || '');
  const [stopLandmark, setStopLandmark] = useState('');
  const [headline, setHeadline] = useState('');
  const [bodyText, setBodyText] = useState('');
  const [discountCode, setDiscountCode] = useState('');
  const [discountValue, setDiscountValue] = useState('₱20 OFF');
  const [geofenceRadius, setGeofenceRadius] = useState<number>(350);
  const [isSuccess, setIsSuccess] = useState(false);

  // Profit & ROI Calculator state
  const [expectedVisits, setExpectedVisits] = useState<number>(60);
  const [avgTicketPrice, setAvgTicketPrice] = useState<number>(150);

  const categories = [
    'Lomi & Native Eatery',
    'Coffee Roasters & Bakery',
    'Milk Tea & Street Snacks',
    'Fast Food & Grill',
    'Convenience Store',
    'Pharmacy & Health',
    'School Supplies & Printing',
  ];

  // Preset stop suggestions based on Bauan – San Pascual – Batangas City corridor stops
  const getStopSuggestions = (routeId: string) => {
    if (routeId.includes('lemery')) {
      return [
        'In front of BPI Bauan',
        'In front of Petron Bauan',
        'Past Citimart Bauan',
        'WalterMart San Pascual',
        'In front of San Pascual Public Market',
        'Across Diversion Road (Bolbok)',
        'Caedo Commercial Center / Calicanto',
        'WalterMart Lawas',
        'Shell Lawas Terminal (across WalterMart Lawas)',
      ];
    }
    if (routeId.includes('mabini')) {
      return [
        'In front of BPI Bauan',
        'In front of Petron Bauan',
        'Past Citimart Bauan',
        'WalterMart San Pascual',
        'In front of San Pascual Public Market',
        'Diversion Road (Bolbok)',
        'Total Gas Station / Near BatStateU Pablo Borbon',
      ];
    }
    return [
      'In front of BPI Bauan / Bauan Plaza',
      'In front of Petron Bauan',
      'Past Citimart Bauan',
      'WalterMart San Pascual',
      'In front of San Pascual Public Market',
      'Across Diversion Road (Bolbok)',
      'Caedo Commercial Center / Calicanto',
      'WalterMart Lawas',
      'Nuciti Central Batangas',
      'Baymall / In front of Jollibee (Rizal Avenue)',
    ];
  };

  const handleRouteSelect = (rId: string) => {
    setTargetRouteId(rId);
    const suggestions = getStopSuggestions(rId);
    if (suggestions.length > 0) {
      setStopLandmark(suggestions[0]);
    }
  };

  // ROI Calculations
  const grossSales = expectedVisits * avgTicketPrice;
  const costPerRedemption = partnerTier === 'Official_Verified' ? 5.0 : 3.0;
  const platformFee =
    partnerTier === 'Official_Verified'
      ? Math.min(799, expectedVisits * costPerRedemption)
      : expectedVisits * costPerRedemption;
  const netMerchantProfit = grossSales - platformFee;
  const coopDriverPool = platformFee * 0.2; // 20% distributed to Co-op drivers fund

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!merchantName || !headline || !bodyText) return;

    addMerchantVoucher({
      merchant_name: merchantName,
      merchant_category: category,
      partner_tier: partnerTier,
      route_id: targetRouteId,
      terminal_id: terminals[0]?.terminal_id,
      stop_landmark: stopLandmark || 'Along Route Stop',
      headline: headline,
      body_text: bodyText,
      call_to_action_url: '#voucher',
      badge_text: discountValue,
      discount_code: discountCode.toUpperCase() || 'PUNOPERK',
      discount_value: discountValue,
      distance_meters: 30,
      geofence_radius_meters: geofenceRadius,
      start_date: new Date().toISOString(),
      end_date: new Date(Date.now() + 1000 * 60 * 60 * 24 * 60).toISOString(),
      cost_per_redemption: costPerRedemption,
      monthly_sponsorship_fee: partnerTier === 'Official_Verified' ? 799 : 0,
      estimated_sales_generated: grossSales,
    });

    setIsSuccess(true);
    setTimeout(() => {
      onClose();
    }, 1500);
  };

  const selectedRouteObj = routes.find((r) => r.route_id === targetRouteId);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 p-0 sm:p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Add Merchant and Route Voucher"
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-xl rounded-t-2xl sm:rounded-2xl bg-white p-5 sm:p-6 shadow-2xl text-[#1E293B] max-h-[90dvh] overflow-y-auto no-scrollbar overscroll-contain animate-in slide-in-from-bottom sm:zoom-in-95 duration-150"
      >
        <div className="sm:hidden pb-3 flex justify-center">
          <div className="w-10 h-1.5 rounded-full bg-slate-300" />
        </div>
        {/* Header */}
        <div className="flex items-start justify-between gap-2 pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2 min-w-0">
            <span className="p-2 rounded-xl bg-cyan-50 border border-cyan-200 text-cyan-700 shrink-0">
              <Store className="w-5 h-5" />
            </span>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-black text-cyan-950">
                Add Merchant &amp; Route Voucher
              </h2>
              <p className="text-xs text-slate-500">
                Partner with FullOMeter along the Bauan – San Pascual – Batangas City corridor
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Add Merchant modal"
            className="min-h-[44px] min-w-[44px] rounded-full text-slate-400 hover:text-slate-600 hover:bg-slate-100 flex items-center justify-center shrink-0 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {isSuccess ? (
          <div className="py-12 text-center space-y-3">
            <div className="h-16 w-16 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto animate-bounce">
              <CheckCircle2 className="w-10 h-10" />
            </div>
            <h3 className="text-lg font-black text-cyan-950">Merchant Partner Campaign Published!</h3>
            <p className="text-xs text-slate-600 max-w-sm mx-auto">
              Passengers traveling on <strong>{selectedRouteObj?.route_name}</strong> can now claim your perk and redeem it when alighting!
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-4 space-y-4 text-xs">
            {/* PARTNER TIER SELECTION (Free Partner vs Official Verified) */}
            <div className="space-y-1.5">
              <label className="block font-black text-slate-800">
                Choose Partnership & Monetization Tier:
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {/* Option 1: Free Community Partner */}
                <div
                  onClick={() => {
                    playChime('click');
                    setPartnerTier('Free_Community');
                  }}
                  className={`p-3.5 rounded-2xl border-2 transition cursor-pointer flex flex-col justify-between ${
                    partnerTier === 'Free_Community'
                      ? 'border-cyan-600 bg-cyan-50 shadow-xs ring-1 ring-cyan-600'
                      : 'border-slate-200 bg-white hover:bg-slate-50'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <span className="font-extrabold text-xs text-cyan-950">Free Partner</span>
                      <span className="bg-emerald-100 text-emerald-800 text-[9px] font-black px-2 py-0.5 rounded-full uppercase">
                        Zero Risk
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-600 font-medium">
                      No upfront subscription. Listed on passenger route cards.
                    </p>
                  </div>
                  <div className="mt-2.5 pt-2 border-t border-cyan-200/70 text-[10px] text-slate-500 font-mono">
                    <span className="font-bold text-cyan-950">₱0 upfront • ₱3.00/claim</span>
                    <span className="block text-[9px] text-emerald-700">First 25 claims free trial</span>
                  </div>
                </div>

                {/* Option 2: Official Verified Partner */}
                <div
                  onClick={() => {
                    playChime('click');
                    setPartnerTier('Official_Verified');
                  }}
                  className={`p-3.5 rounded-2xl border-2 transition cursor-pointer flex flex-col justify-between ${
                    partnerTier === 'Official_Verified'
                      ? 'border-amber-400 bg-amber-50/60 shadow-xs ring-1 ring-amber-400'
                      : 'border-slate-200 bg-white hover:bg-slate-50'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <span className="font-extrabold text-xs text-slate-900 flex items-center gap-1">
                        <Award className="w-3.5 h-3.5 text-amber-600" />
                        <span>Official Verified</span>
                      </span>
                      <span className="bg-amber-400 text-slate-950 text-[9px] font-black px-2 py-0.5 rounded-full uppercase">
                        Premium
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-600 font-medium">
                      ⭐ Gold badge, live Terminal Map Pin, and priority loading bay drawer feature.
                    </p>
                  </div>
                  <div className="mt-2.5 pt-2 border-t border-amber-200 text-[10px] text-slate-600 font-mono">
                    <span className="font-bold text-amber-900">₱799/mo or ₱5.00/claim</span>
                    <span className="block text-[9px] text-cyan-700 font-bold">20% to Co-op Driver Fund</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Merchant Details */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Business / Store Name</label>
                <input
                  type="text"
                  required
                  value={merchantName}
                  onChange={(e) => setMerchantName(e.target.value)}
                  placeholder="e.g. San Pascual Lomi & Grill"
                  className="w-full p-2.5 rounded-xl border border-slate-300 font-semibold focus:outline-none focus:ring-2 focus:ring-cyan-600"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Business Category</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full p-2.5 rounded-xl border border-slate-300 font-semibold focus:outline-none focus:ring-2 focus:ring-cyan-600"
                >
                  {categories.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Target Transit Route Selection */}
            <div>
              <label className="block font-bold text-slate-700 mb-1">
                Target Transit Route Where Passengers Travel
              </label>
              <select
                value={targetRouteId}
                onChange={(e) => handleRouteSelect(e.target.value)}
                className="w-full p-2.5 rounded-xl border border-slate-300 font-bold text-cyan-700 focus:outline-none focus:ring-2 focus:ring-cyan-600"
              >
                {routes.map((r) => (
                  <option key={r.route_id} value={r.route_id}>
                    {r.route_name}
                  </option>
                ))}
              </select>
            </div>

            {/* Stop Landmark along Route */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="font-bold text-slate-700">
                  Drop-off Stop / Landmark Along This Route
                </label>
                <span className="text-[10px] text-slate-400">Where passengers alight</span>
              </div>
              <input
                type="text"
                required
                value={stopLandmark}
                onChange={(e) => setStopLandmark(e.target.value)}
                placeholder="e.g. Bolbok Diversion Road or WalterMart Lawas"
                className="w-full p-2.5 rounded-xl border border-slate-300 font-semibold focus:outline-none focus:ring-2 focus:ring-cyan-600"
              />

              {/* Quick suggestions */}
              <div className="flex flex-wrap gap-1 mt-1.5">
                {getStopSuggestions(targetRouteId).map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setStopLandmark(s)}
                    className="text-[10px] px-2 py-0.5 rounded-md bg-slate-100 hover:bg-cyan-50 text-slate-600 hover:text-cyan-800 border border-slate-200 hover:border-cyan-200 cursor-pointer"
                  >
                    + {s.split(' ')[0]} {s.split(' ')[1] || ''}
                  </button>
                ))}
              </div>
            </div>

            {/* Voucher Perk & Headline */}
            <div>
              <label className="block font-bold text-slate-700 mb-1">Voucher Headline</label>
              <input
                type="text"
                required
                value={headline}
                onChange={(e) => setHeadline(e.target.value)}
                placeholder="e.g. Alighting at San Pascual? Enjoy ₱25 OFF on Special Lomi!"
                className="w-full p-2.5 rounded-xl border border-slate-300 font-semibold focus:outline-none focus:ring-2 focus:ring-cyan-600"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Offer Inclusions & Terms</label>
              <textarea
                rows={2}
                required
                value={bodyText}
                onChange={(e) => setBodyText(e.target.value)}
                placeholder="e.g. Present this screen to cashier for ₱25 off any overloaded Lomi bowl with free broth refill."
                className="w-full p-2.5 rounded-xl border border-slate-300 font-semibold focus:outline-none focus:ring-2 focus:ring-cyan-600"
              />
            </div>

            {/* Voucher Code & Badge Value */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Voucher Promo Code</label>
                <input
                  type="text"
                  required
                  value={discountCode}
                  onChange={(e) => setDiscountCode(e.target.value.toUpperCase())}
                  placeholder="e.g. SANPASCUAL25"
                  className="w-full p-2.5 rounded-xl border border-slate-300 font-mono font-black tracking-wider uppercase focus:outline-none focus:ring-2 focus:ring-cyan-600"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Perk Badge Label</label>
                <input
                  type="text"
                  required
                  value={discountValue}
                  onChange={(e) => setDiscountValue(e.target.value)}
                  placeholder="e.g. ₱25 OFF or 20% DISCOUNT"
                  className="w-full p-2.5 rounded-xl border border-slate-300 font-bold focus:outline-none focus:ring-2 focus:ring-cyan-600"
                />
              </div>
            </div>

            {/* INTERACTIVE PROFIT & ROI CALCULATOR (Direct answer to how profit is gained) */}
            <div className="p-4 rounded-2xl bg-cyan-950 text-white space-y-3 border border-cyan-800/70">
              <div className="flex items-center justify-between">
                <span className="text-xs font-black uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
                  <Calculator className="w-4 h-4 text-amber-400" /> Profit & ROI Calculator
                </span>
                <span className="text-[10px] text-cyan-200 font-mono">
                  Rate: ₱{costPerRedemption.toFixed(2)}/claim
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="block text-[11px] text-cyan-200 mb-1">
                    Expected Commuters:
                  </label>
                  <input
                    type="number"
                    min="10"
                    max="500"
                    step="10"
                    value={expectedVisits}
                    onChange={(e) => setExpectedVisits(parseInt(e.target.value, 10) || 10)}
                    className="w-full p-2 rounded-xl bg-cyan-900/70 border border-cyan-700 text-white font-mono font-bold"
                  />
                </div>

                <div>
                  <label className="block text-[11px] text-cyan-200 mb-1">
                    Avg Order Value (₱):
                  </label>
                  <input
                    type="number"
                    min="50"
                    max="1000"
                    step="10"
                    value={avgTicketPrice}
                    onChange={(e) => setAvgTicketPrice(parseInt(e.target.value, 10) || 50)}
                    className="w-full p-2 rounded-xl bg-cyan-900/70 border border-cyan-700 text-white font-mono font-bold"
                  />
                </div>
              </div>

              {/* Financial Outcome Breakdown */}
              <div className="pt-2 border-t border-cyan-800 grid grid-cols-1 min-[380px]:grid-cols-3 gap-2 text-center">
                <div className="p-2 rounded-xl bg-cyan-900/70">
                  <span className="text-[9px] text-cyan-200 block uppercase">New Store Sales</span>
                  <span className="font-extrabold text-xs text-white font-mono">
                    ₱{grossSales.toLocaleString()}
                  </span>
                </div>

                <div className="p-2 rounded-xl bg-cyan-900/70">
                  <span className="text-[9px] text-amber-300 block uppercase">Platform Fee</span>
                  <span className="font-extrabold text-xs text-amber-300 font-mono">
                    ₱{platformFee.toLocaleString()}
                  </span>
                </div>

                <div className="p-2 rounded-xl bg-emerald-950/80 border border-emerald-500/30">
                  <span className="text-[9px] text-emerald-300 block uppercase">Net Merchant Profit</span>
                  <span className="font-extrabold text-xs text-emerald-300 font-mono">
                    +₱{netMerchantProfit.toLocaleString()}
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-1 text-[10px] text-cyan-200 pt-1">
                <span>Co-op Driver Fund Contribution: <strong>₱{coopDriverPool.toFixed(0)}</strong></span>
                <span className="text-emerald-300 font-bold font-mono">
                  {(grossSales / Math.max(1, platformFee)).toFixed(0)}x Return on Spend
                </span>
              </div>
            </div>

            {/* Live Interactive Preview Card */}
            <div className="pt-1">
              <span className="font-bold text-slate-400 uppercase tracking-wider text-[10px] flex items-center gap-1 mb-1.5">
                <Eye className="w-3.5 h-3.5" /> Commuter Live Preview:
              </span>
              <div
                className={`p-3.5 rounded-2xl border-2 space-y-1 ${
                  partnerTier === 'Official_Verified'
                    ? 'bg-gradient-to-r from-amber-500/10 via-orange-500/10 to-amber-500/10 border-amber-400'
                    : 'bg-slate-50 border-slate-200'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-extrabold text-slate-900 flex items-center gap-1.5">
                    <Store className="w-3.5 h-3.5 text-amber-600" />
                    <span>{merchantName || 'Your Business Name'}</span>
                    {partnerTier === 'Official_Verified' && (
                      <span className="bg-amber-400 text-slate-950 text-[9px] font-black px-1.5 py-0.2 rounded-md">
                        ⭐ VERIFIED
                      </span>
                    )}
                  </span>
                  <span className="bg-cyan-800 text-amber-300 px-2 py-0.5 rounded-md text-[10px] font-black">
                    {discountValue || 'PROMO'}
                  </span>
                </div>
                <p className="font-bold text-slate-800 text-[11px]">
                  {headline || 'Voucher headline preview'}
                </p>
                <div className="flex items-center justify-between pt-1 text-[10px] text-slate-500 font-mono">
                  <span>📍 {stopLandmark || 'Route Stop'}</span>
                  <span className="font-bold text-amber-700">Code: {discountCode || 'CODE'}</span>
                </div>
              </div>
            </div>

            {/* Actions */}
            <div className="pt-3 flex flex-col-reverse sm:flex-row gap-2 border-t border-slate-100">
              <button
                type="button"
                onClick={onClose}
                className="w-full sm:w-1/3 py-3 px-4 rounded-xl border border-slate-300 font-bold hover:bg-slate-50 cursor-pointer min-h-[46px]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="w-full sm:w-2/3 py-3 px-4 rounded-xl bg-cyan-600 hover:bg-cyan-700 text-white font-bold flex items-center justify-center gap-2 shadow-md shadow-cyan-600/20 cursor-pointer min-h-[46px]"
              >
                <Sparkles className="w-4 h-4" />
                <span>Publish Partner Campaign</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};

import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { Ad_Campaign, MerchantTier } from '../../types';
import { AddMerchantVoucherModal } from '../Common/AddMerchantVoucherModal';
import {
  Tag,
  Plus,
  BarChart,
  Eye,
  MousePointer,
  MapPin,
  CheckCircle,
  Shield,
  Trash2,
  Sparkles,
  Store,
  Route as RouteIcon,
  Ticket,
  Coins,
  DollarSign,
  TrendingUp,
  Award,
  Users,
  MessageSquare,
  HelpCircle,
  Briefcase,
  FileText,
  PhoneCall,
  CheckCircle2,
  ArrowRight,
  ShieldCheck,
  UserCheck,
  UserX,
  Clock,
} from 'lucide-react';

export const AdCampaignManager: React.FC = () => {
  const {
    ads,
    terminals,
    routes,
    playChime,
    addMerchantVoucher,
    pendingPortalRequests,
    reviewPortalAccessRequest,
  } = useApp();

  // Navigation tab inside the portal: 'campaigns' | 'revenue' | 'playbook' | 'approvals'
  const [portalSection, setPortalSection] = useState<'campaigns' | 'revenue' | 'playbook' | 'approvals'>('campaigns');
  const [reviewingUid, setReviewingUid] = useState<string | null>(null);
  const [terminalOverrideByUid, setTerminalOverrideByUid] = useState<Record<string, string>>({});

  const [activeFilter, setActiveFilter] = useState<'all' | 'verified' | 'free' | 'route' | 'terminal'>('all');
  const [showTerminalModal, setShowTerminalModal] = useState(false);
  const [showRouteModal, setShowRouteModal] = useState(false);

  // New Terminal Ad Form State
  const [newMerchant, setNewMerchant] = useState('');
  const [newHeadline, setNewHeadline] = useState('');
  const [newBody, setNewBody] = useState('');
  const [newDiscount, setNewDiscount] = useState('');
  const [newRadius, setNewRadius] = useState<number>(300);
  const [selectedTerminal, setSelectedTerminal] = useState<string>(terminals[0]?.terminal_id || '');

  // Filtered ads
  const filteredAds = ads.filter((c) => {
    if (activeFilter === 'verified') return c.partner_tier === 'Official_Verified';
    if (activeFilter === 'free') return c.partner_tier === 'Free_Community';
    if (activeFilter === 'route') return !!c.route_id;
    if (activeFilter === 'terminal') return !c.route_id;
    return true;
  });

  const totalImpressions = ads.reduce((acc, curr) => acc + curr.impression_count, 0);
  const totalClicks = ads.reduce((acc, curr) => acc + curr.click_count, 0);
  const totalRedemptions = ads.reduce((acc, curr) => acc + (curr.redemption_count || 0), 0);
  const avgCTR = totalImpressions > 0 ? ((totalClicks / totalImpressions) * 100).toFixed(1) : '0';

  // Financial Metrics
  const payPerClaimRevenue = ads.reduce((acc, curr) => {
    const rate = curr.cost_per_redemption || (curr.partner_tier === 'Official_Verified' ? 5.0 : 3.0);
    return acc + (curr.redemption_count || 0) * rate;
  }, 0);

  const monthlySponsorshipRevenue = ads.reduce((acc, curr) => {
    return acc + (curr.monthly_sponsorship_fee || 0);
  }, 0);

  const totalPlatformGrossRevenue = payPerClaimRevenue + monthlySponsorshipRevenue;
  const coopDriverPool = totalPlatformGrossRevenue * 0.2; // 20% to driver fuel/welfare fund
  const netPlatformProfit = totalPlatformGrossRevenue - coopDriverPool;

  const totalMerchantSalesDriven = ads.reduce((acc, curr) => {
    return acc + (curr.estimated_sales_generated || (curr.redemption_count || 0) * 150);
  }, 0);

  const handleCreateTerminalAd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMerchant || !newHeadline) return;

    addMerchantVoucher({
      merchant_name: newMerchant,
      merchant_category: 'Terminal Store',
      partner_tier: 'Official_Verified',
      terminal_id: selectedTerminal,
      headline: newHeadline,
      body_text: newBody,
      call_to_action_url: '#voucher',
      badge_text: 'PROMO DEAL',
      discount_code: newDiscount || 'PUNO20',
      discount_value: 'PROMO DEAL',
      distance_meters: 30,
      geofence_radius_meters: newRadius,
      start_date: new Date().toISOString(),
      end_date: new Date(Date.now() + 1000 * 60 * 60 * 24 * 30).toISOString(),
      cost_per_redemption: 5.0,
      monthly_sponsorship_fee: 799,
      estimated_sales_generated: 15000,
    });

    setShowTerminalModal(false);
    playChime('report');
    setNewMerchant('');
    setNewHeadline('');
    setNewBody('');
    setNewDiscount('');
  };

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="bg-cyan-800 text-white p-5 sm:p-6 rounded-3xl shadow-md border border-cyan-700/70 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1.5">
            <span className="px-2.5 py-0.5 rounded-full bg-cyan-50 text-cyan-950 text-[10px] font-black uppercase border border-cyan-200">
              MONETIZATION & AD ENGINE
            </span>
            <span className="text-xs text-cyan-100">Batangas Corridor Merchant Ecosystem</span>
          </div>
          <h2 className="text-xl sm:text-2xl lg:text-3xl font-black break-words">
            Merchant Partnerships &amp; Revenue Network
          </h2>
          <p className="text-xs sm:text-sm text-cyan-100">
            Monetize commuter dwell time &amp; transit routes along the Bauan – San Pascual – Batangas City corridor
          </p>
        </div>

        <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2 w-full md:w-auto">
          <button
            type="button"
            onClick={() => {
              playChime('click');
              setShowRouteModal(true);
            }}
            className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs font-black flex items-center justify-center gap-2 cursor-pointer shadow-md shadow-amber-500/20 min-h-[44px]"
          >
            <RouteIcon className="w-4 h-4 text-slate-950 shrink-0" />
            <span>+ Add Route Voucher</span>
          </button>

          <button
            type="button"
            onClick={() => {
              playChime('click');
              setShowTerminalModal(true);
            }}
            className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-bold flex items-center justify-center gap-2 cursor-pointer shadow-md shadow-cyan-950/30 border border-cyan-400/40 min-h-[44px]"
          >
            <Plus className="w-4 h-4 shrink-0" />
            <span>+ Terminal Geofence Ad</span>
          </button>
        </div>
      </div>

      {/* Top Portal Navigation Tabs */}
      <div className="bg-white p-1.5 rounded-2xl border border-slate-200 shadow-xs grid grid-cols-2 lg:grid-cols-4 gap-1.5">
        <button
          onClick={() => {
            playChime('click');
            setPortalSection('campaigns');
          }}
          className={`py-2.5 px-4 rounded-xl text-xs sm:text-sm font-black flex items-center justify-center gap-2 transition cursor-pointer min-h-[42px] ${
            portalSection === 'campaigns'
              ? 'bg-cyan-700 text-white shadow-xs'
              : 'text-slate-600 hover:bg-cyan-50 hover:text-cyan-950'
          }`}
        >
          <Store className={`w-4 h-4 ${portalSection === 'campaigns' ? 'text-cyan-200' : 'text-cyan-600'}`} />
          <span>Active Campaigns ({ads.length})</span>
        </button>

        <button
          onClick={() => {
            playChime('click');
            setPortalSection('revenue');
          }}
          className={`py-2.5 px-4 rounded-xl text-xs sm:text-sm font-black flex items-center justify-center gap-2 transition cursor-pointer min-h-[42px] ${
            portalSection === 'revenue'
              ? 'bg-cyan-600 text-white shadow-md shadow-cyan-600/20'
              : 'text-slate-600 hover:bg-cyan-50 hover:text-cyan-950'
          }`}
        >
          <Coins className={`w-4 h-4 ${portalSection === 'revenue' ? 'text-amber-300' : 'text-amber-500'}`} />
          <span>Profit & Financial Ledger</span>
        </button>

        <button
          onClick={() => {
            playChime('click');
            setPortalSection('playbook');
          }}
          className={`py-2.5 px-4 rounded-xl text-xs sm:text-sm font-black flex items-center justify-center gap-2 transition cursor-pointer min-h-[42px] ${
            portalSection === 'playbook'
              ? 'bg-amber-500 text-slate-950 shadow-md shadow-amber-500/20'
              : 'text-slate-600 hover:bg-cyan-50 hover:text-cyan-950'
          }`}
        >
          <MessageSquare className="w-4 h-4" />
          <span>Negotiation Script & Playbook</span>
        </button>

        <button
          onClick={() => {
            playChime('click');
            setPortalSection('approvals');
          }}
          className={`py-2.5 px-4 rounded-xl text-xs sm:text-sm font-black flex items-center justify-center gap-2 transition cursor-pointer min-h-[42px] ${
            portalSection === 'approvals'
              ? 'bg-[#0A5A70] text-white shadow-xs'
              : 'text-slate-600 hover:bg-cyan-50 hover:text-cyan-950'
          }`}
        >
          <ShieldCheck className={`w-4 h-4 ${portalSection === 'approvals' ? 'text-[#19D3A2]' : 'text-[#0A5A70]'}`} />
          <span>
            Portal Approvals
            {pendingPortalRequests.filter((r) => r.status === 'pending').length > 0
              ? ` (${pendingPortalRequests.filter((r) => r.status === 'pending').length})`
              : ''}
          </span>
        </button>
      </div>

      {/* SECTION 1: LIVE CAMPAIGNS & AD ENGINE */}
      {portalSection === 'campaigns' && (
        <div className="space-y-6">
          {/* Ad Performance KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 lg:gap-5">
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
              <div className="flex items-center justify-between text-slate-500 mb-2">
                <span className="text-xs font-bold uppercase tracking-wider">Total Impressions</span>
                <Eye className="w-4 h-4 text-cyan-600" />
              </div>
              <p className="text-2xl sm:text-3xl font-black text-cyan-950 font-mono">
                {totalImpressions.toLocaleString()}
              </p>
              <p className="text-[11px] text-slate-500 mt-1">Commuters viewing route cards &amp; stops</p>
            </div>

            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
              <div className="flex items-center justify-between text-slate-500 mb-2">
                <span className="text-xs font-bold uppercase tracking-wider">Voucher Clicks</span>
                <MousePointer className="w-4 h-4 text-emerald-600" />
              </div>
              <p className="text-2xl sm:text-3xl font-black text-cyan-950 font-mono">
                {totalClicks.toLocaleString()}
              </p>
              <p className="text-[11px] text-emerald-600 font-semibold mt-1">Commuters opening perk screens</p>
            </div>

            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
              <div className="flex items-center justify-between text-slate-500 mb-2">
                <span className="text-xs font-bold uppercase tracking-wider">Claimed / Redeemed</span>
                <Ticket className="w-4 h-4 text-amber-600" />
              </div>
              <p className="text-2xl sm:text-3xl font-black text-cyan-950 font-mono">
                {totalRedemptions.toLocaleString()}
              </p>
              <p className="text-[11px] text-amber-600 font-semibold mt-1">Verified cashier redemptions</p>
            </div>

            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
              <div className="flex items-center justify-between text-slate-500 mb-2">
                <span className="text-xs font-bold uppercase tracking-wider">Average CTR</span>
                <BarChart className="w-4 h-4 text-cyan-700" />
              </div>
              <p className="text-2xl sm:text-3xl font-black text-cyan-950 font-mono">
                {avgCTR}%
              </p>
              <p className="text-[11px] text-cyan-700 font-semibold mt-1">4.5x higher than general ads</p>
            </div>
          </div>

          {/* Active Campaigns Filter Tabs */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar text-xs">
            {[
              { id: 'all', label: `All Deals (${ads.length})` },
              { id: 'verified', label: `⭐ Official Verified (${ads.filter((a) => a.partner_tier === 'Official_Verified').length})` },
              { id: 'free', label: `Free Partners (${ads.filter((a) => a.partner_tier === 'Free_Community').length})` },
              { id: 'route', label: `Along-Route Vouchers (${ads.filter((a) => !!a.route_id).length})` },
              { id: 'terminal', label: `Terminal Geofence (${ads.filter((a) => !a.route_id).length})` },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => {
                  playChime('click');
                  setActiveFilter(tab.id as any);
                }}
                className={`px-3.5 py-2 rounded-xl font-bold transition cursor-pointer whitespace-nowrap min-h-[38px] ${
                  activeFilter === tab.id
                    ? 'bg-cyan-600 text-white shadow-xs'
                    : 'bg-white text-slate-600 border border-slate-200 hover:bg-cyan-50 hover:text-cyan-950'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Active Campaigns List */}
          <div className="bg-white rounded-3xl border border-slate-200 shadow-xs overflow-hidden">
            <div className="p-5 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h3 className="font-extrabold text-base text-cyan-950">Live Merchant Promotions</h3>
                <p className="text-xs text-slate-500">
                  Targeted vouchers shown to commuters while waiting or travelling along the corridor
                </p>
              </div>
              <span className="text-xs font-bold text-slate-500">{filteredAds.length} Displayed</span>
            </div>

            <div className="divide-y divide-slate-100">
              {filteredAds.map((c) => {
                const terminalName = terminals.find((t) => t.terminal_id === c.terminal_id)?.name || 'Terminal';
                const matchedRoute = routes.find((r) => r.route_id === c.route_id);
                const ctr = c.impression_count > 0 ? ((c.click_count / c.impression_count) * 100).toFixed(1) : '0';
                const isVerified = c.partner_tier === 'Official_Verified';
                const claimRate = c.cost_per_redemption || (isVerified ? 5.0 : 3.0);
                const earnedFromClaims = (c.redemption_count || 0) * claimRate;

                return (
                  <div key={c.campaign_id} className="p-5 hover:bg-slate-50 transition space-y-2.5">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-extrabold text-base text-cyan-950 flex items-center gap-1.5">
                          <span>{c.merchant_name}</span>
                          {isVerified ? (
                            <span className="px-2 py-0.5 rounded-md bg-amber-400 text-slate-950 font-black text-[9px] uppercase flex items-center gap-1 shadow-xs">
                              <Award className="w-3 h-3 text-slate-950" />
                              <span>OFFICIAL VERIFIED</span>
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800 font-bold text-[9px] uppercase border border-emerald-300">
                              FREE COMMUNITY PARTNER
                            </span>
                          )}
                        </span>

                        <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 font-bold text-[10px]">
                          {c.badge_text || 'PROMO'}
                        </span>
                        <span className="text-xs font-mono font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-md border border-amber-200">
                          Code: {c.discount_code}
                        </span>
                      </div>

                      <div className="flex items-center gap-3 text-xs">
                        <span className="text-slate-500">
                          Claims: <strong className="text-amber-700 font-mono">{c.redemption_count || 0}</strong>
                        </span>
                        <span className="text-emerald-700 font-bold bg-emerald-50 px-2 py-0.5 rounded-md">
                          CTR: {ctr}%
                        </span>
                        <span className="font-mono font-bold text-cyan-950 bg-cyan-50 border border-cyan-200 px-2 py-0.5 rounded-md">
                          Fee: ₱{claimRate.toFixed(2)}/claim
                        </span>
                      </div>
                    </div>

                    <p className="text-xs font-bold text-slate-800">{c.headline}</p>
                    <p className="text-xs text-slate-600">{c.body_text}</p>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px] text-slate-500">
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                        {matchedRoute ? (
                          <span className="flex items-center gap-1 font-semibold text-cyan-950">
                            <RouteIcon className="w-3.5 h-3.5 text-cyan-600" />
                            <span>Route: {matchedRoute.route_name}</span>
                          </span>
                        ) : (
                          <span className="flex items-center gap-1">
                            <MapPin className="w-3.5 h-3.5 text-cyan-600" /> {terminalName}
                          </span>
                        )}

                        {c.stop_landmark && (
                          <span className="flex items-center gap-1 font-mono text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200">
                            <MapPin className="w-3 h-3 text-emerald-600" />
                            <span>Stop: {c.stop_landmark}</span>
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-3 font-mono text-xs">
                        <span className="text-slate-400">
                          Sales Driven: <strong className="text-slate-800">₱{(c.estimated_sales_generated || 0).toLocaleString()}</strong>
                        </span>
                        <span className="text-cyan-700 font-bold">
                          Platform Rev: ₱{earnedFromClaims.toLocaleString()}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* SECTION 2: PROFIT & FINANCIAL LEDGER (How we make profit & gain revenue) */}
      {portalSection === 'revenue' && (
        <div className="space-y-6">
          {/* Revenue Breakdown Top Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 lg:gap-5">
            <div className="p-5 rounded-2xl bg-white border border-slate-200 shadow-xs">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center justify-between">
                <span>Total Platform Revenue</span>
                <DollarSign className="w-4 h-4 text-emerald-600" />
              </span>
              <p className="text-2xl sm:text-3xl font-black text-cyan-950 font-mono mt-1">
                ₱{totalPlatformGrossRevenue.toLocaleString()}
              </p>
              <p className="text-[11px] text-slate-500 mt-0.5">Pay-per-claim + sponsorships</p>
            </div>

            <div className="p-5 rounded-2xl bg-white border border-slate-200 shadow-xs">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center justify-between">
                <span>Pay-Per-Claim Fees</span>
                <Coins className="w-4 h-4 text-cyan-600" />
              </span>
              <p className="text-2xl sm:text-3xl font-black text-cyan-950 font-mono mt-1">
                ₱{payPerClaimRevenue.toLocaleString()}
              </p>
              <p className="text-[11px] text-slate-500 mt-0.5">₱3.00 to ₱5.00 per cashier redemption</p>
            </div>

            <div className="p-5 rounded-2xl bg-white border border-slate-200 shadow-xs">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center justify-between">
                <span>Co-op Driver Fund (20%)</span>
                <Users className="w-4 h-4 text-cyan-700" />
              </span>
              <p className="text-2xl sm:text-3xl font-black text-cyan-950 font-mono mt-1">
                ₱{coopDriverPool.toLocaleString()}
              </p>
              <p className="text-[11px] text-cyan-700 font-semibold mt-0.5">Incentivizes drivers to announce shops</p>
            </div>

            <div className="p-5 rounded-2xl bg-white border border-slate-200 shadow-xs">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center justify-between">
                <span>Gross Merchant Sales</span>
                <TrendingUp className="w-4 h-4 text-emerald-600" />
              </span>
              <p className="text-2xl sm:text-3xl font-black text-emerald-700 font-mono mt-1">
                ₱{totalMerchantSalesDriven.toLocaleString()}
              </p>
              <p className="text-[11px] text-slate-500 mt-0.5">Foot-traffic spend driven to stores</p>
            </div>
          </div>

          {/* Differentiating Free Partner vs Official Verified */}
          <div className="bg-white rounded-3xl border border-slate-200 shadow-xs p-6 space-y-4">
            <div>
              <h3 className="text-lg font-black text-cyan-950">
                Tier Differentiation: Free Partner vs. Official Verified
              </h3>
              <p className="text-xs text-slate-500">
                How FullOMeter monetizes local business promotions while maintaining high commuter utility
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              {/* Free Partner Card */}
              <div className="p-5 rounded-2xl border-2 border-slate-200 bg-slate-50 space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="font-extrabold text-sm text-cyan-950">
                    Free Community Partner
                  </h4>
                  <span className="px-2 py-0.5 rounded-full bg-slate-200 text-slate-800 text-[10px] font-black uppercase">
                    Zero Risk Funnel
                  </span>
                </div>

                <div className="space-y-1.5 text-slate-700">
                  <p>• <strong>Upfront Fee</strong>: ₱0 (Completely free to list and publish).</p>
                  <p>• <strong>Monetization Model</strong>: <strong>Pay-Per-Redemption (₱3.00/claim)</strong>. The merchant pays nothing until a commuter presents the voucher at their cashier.</p>
                  <p>• <strong>Free Trial</strong>: First 25-30 redemptions are free. Merchant sees real foot-traffic before spending a single peso.</p>
                  <p>• <strong>Placement</strong>: Standard position inside the route drawer and along-the-route perks list.</p>
                  <p>• <strong>Strategic Purpose</strong>: Builds massive local density. Every carinderia, bakery, and lomi shop along the Bauan, San Pascual, Calicanto, and Batangas City corridor joins without hesitation.</p>
                </div>
              </div>

              {/* Official Verified Card */}
              <div className="p-5 rounded-2xl border-2 border-amber-400 bg-gradient-to-br from-amber-500/10 via-orange-500/5 to-amber-500/10 space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="font-extrabold text-sm text-slate-900 flex items-center gap-1.5">
                    <Award className="w-4 h-4 text-amber-600" />
                    <span>Official Verified Partner</span>
                  </h4>
                  <span className="px-2 py-0.5 rounded-full bg-amber-400 text-slate-950 text-[10px] font-black uppercase">
                    High Margin Tier
                  </span>
                </div>

                <div className="space-y-1.5 text-slate-800">
                  <p>• <strong>Pricing Model</strong>: <strong>₱799/month flat sponsorship OR ₱5.00/claim</strong>.</p>
                  <p>• <strong>Visual Distinction</strong>: Glowing Gold Verified Badge (⭐ VERIFIED), highlighted border, and trust stamp.</p>
                  <p>• <strong>Interactive Map Pin</strong>: Featured radar pin on the live Terminal &amp; Corridor Map.</p>
                  <p>• <strong>In-Transit Push Card</strong>: Triggers automatically when a PUV passenger is within 500m of the merchant drop-off stop (*&quot;Alighting at San Pascual in 3 mins? Get ₱25 off Lomi!&quot;*).</p>
                  <p>• <strong>Co-op Endorsement</strong>: Officially recognized by transport co-ops (BABATJODAI &amp; BACTRASCO).</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SECTION 3: NEGOTIATION SCRIPT & PLAYBOOK (How we talk & negotiate with merchants) */}
      {portalSection === 'playbook' && (
        <div className="bg-white rounded-3xl border border-slate-200 shadow-xs p-6 space-y-6">
          <div>
            <div className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900 text-[10px] font-black uppercase mb-1">
              Field Sales & Partner Playbook
            </div>
            <h3 className="text-lg sm:text-xl font-black text-cyan-950">
              How to Talk, Pitch, and Negotiate with Local Merchants
            </h3>
            <p className="text-xs text-slate-500">
              Field-tested negotiation framework for lomi restaurants, carinderias, bakeries, and coffee shops along Batangas PUV routes
            </p>
          </div>

          <div className="space-y-4 text-xs">
            {/* Step 1: The Opening Pitch */}
            <div className="p-4 rounded-2xl bg-cyan-50 border border-cyan-200 space-y-2">
              <div className="flex items-center gap-2 text-cyan-950 font-bold text-sm">
                <span className="w-6 h-6 rounded-full bg-cyan-600 text-white flex items-center justify-center text-xs">1</span>
                <span>The Opening Hook (Capturing Their Attention)</span>
              </div>
              <p className="text-slate-700 italic">
                &quot;Magandang araw po! Alam niyo po ba na higit 8,000 na pasahero araw-araw ang sumasakay sa Bauan–San Pascual–Batangas City route na dumadaan mismo sa tapat ng inyong tindahan? Lahat sila may 20–30 minutong biyahe na nakatitig sa kanilang cellphone habang naghihintay bumaba. Gusto niyo po ba silang yayain kumain dito bago o pagkababa nila?&quot;
              </p>
            </div>

            {/* Step 2: The Free Partner Proposition */}
            <div className="p-4 rounded-2xl bg-emerald-50/70 border border-emerald-200 space-y-2">
              <div className="flex items-center gap-2 text-emerald-900 font-bold text-sm">
                <span className="w-6 h-6 rounded-full bg-emerald-600 text-white flex items-center justify-center text-xs">2</span>
                <span>The Free Partner Offer (Zero Risk, Zero Hesitation)</span>
              </div>
              <p className="text-slate-700 italic">
                &quot;Wala po kayong babayarang subscription o registration fee. Libre po nating ilalagay ang inyong voucher sa aming PunoMeter app. Libre rin po ang unang 25 na kustomer na pupunta sa inyo. Kapag napatunayan niyo na may pumapasok talagang pasahero hawak ang voucher screen, ₱3.00 lang po bawat verified order ang share sa platform.&quot;
              </p>
            </div>

            {/* Step 3: Cashier Verification */}
            <div className="p-4 rounded-2xl bg-purple-50/70 border border-purple-200 space-y-2">
              <div className="flex items-center gap-2 text-purple-900 font-bold text-sm">
                <span className="w-6 h-6 rounded-full bg-purple-600 text-white flex items-center justify-center text-xs">3</span>
                <span>How Voucher Claims & Profits are Tracked</span>
              </div>
              <p className="text-slate-700">
                <strong>How Cashiers Verify</strong>: Commuters show a unique single-use barcode/promo code on their phone screen. The cashier taps &quot;Redeem&quot; or writes down the code.
              </p>
              <p className="text-slate-700">
                <strong>Transparent Ledger</strong>: The merchant receives a live report showing: Total Impressions, Total Clicks, and Verified Redemptions. No guesswork.
              </p>
            </div>

            {/* Step 4: Co-op Revenue Share Advantage */}
            <div className="p-4 rounded-2xl bg-amber-50/70 border border-amber-200 space-y-2">
              <div className="flex items-center gap-2 text-amber-900 font-bold text-sm">
                <span className="w-6 h-6 rounded-full bg-amber-600 text-slate-950 flex items-center justify-center text-xs font-black">4</span>
                <span>The Co-op Advantage (Why PUV Drivers Help You)</span>
              </div>
              <p className="text-slate-700 italic">
                &quot;Ang 20% ng platform fee ay ibinabalik namin sa Driver Fuel and Welfare Fund ng BACTRASCO at BABATJODAI. Kaya ang mga tsuper ng jeep at modern minibus sa ruta niyo ay masayang nag-aanunsyo ng inyong tindahan paglapit sa inyong stop!&quot;
              </p>
            </div>

            {/* Step 5: Upsell to Official Verified Partner */}
            <div className="p-4 rounded-2xl bg-cyan-950 text-white space-y-2 border border-cyan-800">
              <div className="flex items-center gap-2 text-amber-400 font-bold text-sm">
                <span className="w-6 h-6 rounded-full bg-amber-400 text-slate-950 flex items-center justify-center text-xs font-black">5</span>
                <span>The Upsell to Official Verified Partner</span>
              </div>
              <p className="text-cyan-100">
                Once the merchant sees consistent commuter visits (e.g., 50+ diners a week), pitch the <strong>Official Verified Tier</strong>:
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1 text-cyan-50">
                <div className="p-2.5 rounded-xl bg-cyan-900/80 border border-cyan-800">
                  <span className="font-bold text-white block">⭐ Exclusive Route Sponsor (₱799/mo)</span>
                  <span className="text-[11px] text-cyan-200/80">Be the ONLY featured restaurant shown at the top of Bauan – Batangas for BPI Bauan travelers.</span>
                </div>
                <div className="p-2.5 rounded-xl bg-cyan-900/80 border border-cyan-800">
                  <span className="font-bold text-white block">📍 Live Terminal Map Radar Pin</span>
                  <span className="text-[11px] text-cyan-200/80">Your store pin pulses in gold on the commuter map view with live navigation.</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SECTION 4: STAFF PORTAL ACCESS APPROVAL QUEUE */}
      {portalSection === 'approvals' && (
        <div className="bg-white rounded-3xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="p-5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-extrabold text-base text-cyan-950">
                Staff Portal Access Requests
              </h3>
              <p className="text-xs text-slate-500">
                Approve or decline operator access for Dispatchers, Co-op Managers, and LGU Analysts.
              </p>
            </div>
            <span className="px-3 py-1 rounded-full bg-[#EAF6F8] text-[#0A5A70] text-xs font-extrabold tabular-nums">
              {pendingPortalRequests.filter((r) => r.status === 'pending').length} Pending
            </span>
          </div>

          {pendingPortalRequests.length === 0 ? (
            <div className="p-8 text-center space-y-2">
              <ShieldCheck className="w-9 h-9 text-slate-300 mx-auto" />
              <p className="text-sm font-bold text-slate-700">No portal access requests yet</p>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                Staff applicants who sign in at <span className="font-mono">/portal/login</span> and request
                Dispatcher, Co-op Admin, or LGU Analyst access appear here for verification.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {pendingPortalRequests.map((req) => {
                const selectedTermId = terminalOverrideByUid[req.uid] || req.assignedTerminalId || terminals[0]?.terminal_id || 'term-bauan-pob';
                const termName = terminals.find((t) => t.terminal_id === selectedTermId)?.name || selectedTermId;
                const isBusy = reviewingUid === req.uid;

                return (
                  <div key={req.uid} className="p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-slate-50/80 transition">
                    <div className="space-y-1.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-extrabold text-sm text-cyan-950">
                          {req.applicantName || 'Staff Applicant'}
                        </span>
                        <span className="px-2 py-0.5 rounded-md bg-cyan-50 text-[#0A5A70] border border-cyan-200 text-[10px] font-black uppercase">
                          {req.requestedRole.replace('_', ' ')}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-md text-[10px] font-black uppercase inline-flex items-center gap-1 ${
                            req.status === 'approved'
                              ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                              : req.status === 'rejected'
                              ? 'bg-rose-100 text-rose-800 border border-rose-200'
                              : 'bg-amber-100 text-amber-900 border border-amber-200'
                          }`}
                        >
                          <Clock className="w-3 h-3" />
                          <span>{req.status}</span>
                        </span>
                      </div>

                      <p className="text-xs text-slate-600 font-medium">
                        {req.organization || 'Batangas Transport Partner'} ·{' '}
                        <span className="font-mono text-[11px] text-slate-500">ID: {req.uid.slice(0, 10)}</span>
                      </p>

                      {req.notes && (
                        <p className="text-xs text-slate-500 italic">“{req.notes}”</p>
                      )}

                      <p className="text-[11px] text-slate-400">
                        Terminal: <strong className="text-slate-600">{termName}</strong> · Requested{' '}
                        {new Date(req.createdAt).toLocaleString()}
                      </p>
                    </div>

                    <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2 shrink-0 w-full lg:w-auto">
                      <select
                        value={selectedTermId}
                        onChange={(e) =>
                          setTerminalOverrideByUid((prev) => ({
                            ...prev,
                            [req.uid]: e.target.value,
                          }))
                        }
                        aria-label={`Assigned terminal for ${req.applicantName}`}
                        className="w-full sm:w-auto px-2.5 py-2 min-h-[44px] rounded-xl border border-slate-300 bg-white text-xs font-semibold text-slate-800"
                      >
                        {terminals.map((t) => (
                          <option key={t.terminal_id} value={t.terminal_id}>
                            {t.name}
                          </option>
                        ))}
                      </select>

                      <button
                        type="button"
                        disabled={isBusy || req.status === 'rejected'}
                        onClick={async () => {
                          setReviewingUid(req.uid);
                          await reviewPortalAccessRequest(req.uid, 'rejected', selectedTermId);
                          setReviewingUid(null);
                        }}
                        className="w-full sm:w-auto min-h-[44px] px-3.5 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-800 border border-rose-200 text-xs font-extrabold inline-flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer transition"
                      >
                        <UserX className="w-4 h-4 shrink-0" />
                        <span>Decline</span>
                      </button>

                      <button
                        type="button"
                        disabled={isBusy || req.status === 'approved'}
                        onClick={async () => {
                          setReviewingUid(req.uid);
                          await reviewPortalAccessRequest(req.uid, 'approved', selectedTermId);
                          setReviewingUid(null);
                        }}
                        className="w-full sm:w-auto min-h-[44px] px-4 py-2 rounded-xl bg-[#0A5A70] hover:bg-[#08485A] text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer transition shadow-xs"
                      >
                        <UserCheck className="w-4 h-4 text-[#19D3A2] shrink-0" />
                        <span>{req.status === 'approved' ? 'Approved' : 'Approve'}</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* New Terminal Campaign Modal */}
      {showTerminalModal && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 p-0 sm:p-4 backdrop-blur-xs"
          onClick={() => setShowTerminalModal(false)}
        >
          <div
            className="w-full sm:max-w-lg max-h-[90dvh] overflow-y-auto no-scrollbar overscroll-contain rounded-t-2xl sm:rounded-2xl bg-white p-5 sm:p-6 shadow-2xl text-slate-800"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="sm:hidden pb-3 flex justify-center">
              <div className="w-10 h-1.5 rounded-full bg-slate-300" />
            </div>
            <h3 className="text-base font-black text-cyan-950 pb-2 border-b border-slate-100">
              Create Geofenced Terminal Ad
            </h3>

            <form onSubmit={handleCreateTerminalAd} className="mt-4 space-y-3.5 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Target Terminal</label>
                <select
                  value={selectedTerminal}
                  onChange={(e) => setSelectedTerminal(e.target.value)}
                  className="w-full p-2.5 rounded-xl border border-slate-300 font-semibold"
                >
                  {terminals.map((t) => (
                    <option key={t.terminal_id} value={t.terminal_id}>
                      {t.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Merchant Name</label>
                <input
                  type="text"
                  required
                  value={newMerchant}
                  onChange={(e) => setNewMerchant(e.target.value)}
                  placeholder="e.g. Gong Cha Milk Tea"
                  className="w-full p-2.5 rounded-xl border border-slate-300 font-semibold"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Promo Headline</label>
                <input
                  type="text"
                  required
                  value={newHeadline}
                  onChange={(e) => setNewHeadline(e.target.value)}
                  placeholder="e.g. Passing San Pascual Public Market?"
                  className="w-full p-2.5 rounded-xl border border-slate-300 font-semibold"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Promo Copy</label>
                <textarea
                  rows={2}
                  required
                  value={newBody}
                  onChange={(e) => setNewBody(e.target.value)}
                  placeholder="e.g. Show this screen for 15% off any large milk tea."
                  className="w-full p-2.5 rounded-xl border border-slate-300 font-semibold"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Discount Code</label>
                  <input
                    type="text"
                    value={newDiscount}
                    onChange={(e) => setNewDiscount(e.target.value)}
                    placeholder="e.g. GONG15"
                    className="w-full p-2.5 rounded-xl border border-slate-300 font-mono font-bold"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Geofence Radius</label>
                  <input
                    type="number"
                    value={newRadius}
                    onChange={(e) => setNewRadius(parseInt(e.target.value, 10))}
                    className="w-full p-2.5 rounded-xl border border-slate-300 font-mono"
                  />
                </div>
              </div>

              <div className="pt-3 flex gap-2">
                <button
                  type="button"
                  onClick={() => setShowTerminalModal(false)}
                  className="w-1/3 py-2.5 rounded-xl border border-slate-300 font-bold hover:bg-slate-50 min-h-[44px] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="w-2/3 py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-700 text-white font-bold shadow-md shadow-cyan-600/20 min-h-[44px] cursor-pointer"
                >
                  Publish Campaign
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Route Voucher Modal */}
      {showRouteModal && (
        <AddMerchantVoucherModal onClose={() => setShowRouteModal(false)} />
      )}
    </div>
  );
};

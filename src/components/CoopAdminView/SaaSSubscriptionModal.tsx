import React from 'react';
import { useApp } from '../../context/AppContext';
import { X, Check, ShieldCheck, Zap, Sparkles } from 'lucide-react';
import { SubscriptionTier } from '../../types';

interface SaaSSubscriptionModalProps {
  onClose: () => void;
}

export const SaaSSubscriptionModal: React.FC<SaaSSubscriptionModalProps> = ({ onClose }) => {
  const { coops, playChime } = useApp();
  const currentCoop = coops[0];

  const tiers: {
    id: SubscriptionTier;
    name: string;
    price: string;
    period: string;
    features: string[];
    isPopular?: boolean;
  }[] = [
    {
      id: 'Basic_Route',
      name: 'Basic Route',
      price: '₱2,499',
      period: '/ month per route',
      features: [
        'Up to 15 Registered Vehicles',
        'Real-time Queue Status Visibility',
        'Basic Commuter Crowdsourcing',
        'Daily Turnover CSV Export',
      ],
    },
    {
      id: 'Pro_Fleet',
      name: 'Pro Fleet',
      price: '₱6,999',
      period: '/ month per coop',
      isPopular: true,
      features: [
        'Unlimited Registered PUV Fleet',
        'Tablet Dispatcher Console Access',
        'SMS Shortcode 22565 Integration',
        'Hourly Demand vs Supply Analytics',
        'Automated Driver Compliance Logs',
        'Priority Phone Support',
      ],
    },
    {
      id: 'Enterprise_Terminal',
      name: 'Enterprise Terminal',
      price: '₱14,999',
      period: '/ month full terminal',
      features: [
        'Multi-Bay Terminal Queue Automation',
        'Direct LGU & DOTr Reporting API',
        'Hyperlocal Merchant Ad Revenue Share (30%)',
        'Dedicated Station Tech Support',
        'Custom Geofence & Sensor Telemetry',
      ],
    },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 p-0 sm:p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Transport Cooperative SaaS Plans"
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-3xl rounded-t-2xl sm:rounded-2xl bg-white p-5 sm:p-8 shadow-2xl text-slate-800 max-h-[90dvh] overflow-y-auto no-scrollbar overscroll-contain"
      >
        <div className="sm:hidden pb-3 flex justify-center">
          <div className="w-10 h-1.5 rounded-full bg-slate-300" />
        </div>
        <div className="flex items-start justify-between gap-2 pb-4 border-b border-slate-100">
          <div className="min-w-0">
            <span className="px-2.5 py-0.5 rounded-full bg-cyan-50 text-cyan-950 border border-cyan-200 text-[10px] font-black uppercase">
              B2B SaaS Subscriptions
            </span>
            <h2 className="text-xl sm:text-2xl font-black text-cyan-950 mt-1">
              Transport Cooperative SaaS Plans
            </h2>
            <p className="text-xs text-slate-500">
              Active Subscriber: {currentCoop.name} ({currentCoop.registration_number})
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close subscription plans"
            className="min-h-[44px] min-w-[44px] rounded-full text-slate-400 hover:text-slate-600 hover:bg-slate-100 flex items-center justify-center shrink-0 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-6">
          {tiers.map((t) => {
            const isCurrent = currentCoop.subscription_tier === t.id;
            return (
              <div
                key={t.id}
                className={`rounded-2xl p-5 border flex flex-col justify-between transition-all ${
                  t.isPopular
                    ? 'border-cyan-600 ring-2 ring-cyan-500/30 bg-cyan-50/40 shadow-md'
                    : 'border-slate-200 bg-white'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <h3 className="font-extrabold text-sm text-cyan-950">{t.name}</h3>
                    {t.isPopular && (
                      <span className="bg-cyan-600 text-white text-[9px] font-black px-2 py-0.5 rounded-full uppercase">
                        Popular
                      </span>
                    )}
                  </div>

                  <div className="mb-4">
                    <span className="text-2xl font-black text-cyan-950">{t.price}</span>
                    <span className="text-[11px] text-slate-500">{t.period}</span>
                  </div>

                  <ul className="space-y-2 text-xs text-slate-600">
                    {t.features.map((feat, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="mt-6">
                  {isCurrent ? (
                    <div className="w-full py-2.5 rounded-xl bg-emerald-100 text-emerald-800 text-xs font-bold text-center border border-emerald-300">
                      Current Active Plan
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        playChime('click');
                        alert(`Subscribed to ${t.name} tier! Invoice generated.`);
                        onClose();
                      }}
                      className="w-full py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-700 text-white text-xs font-bold transition cursor-pointer min-h-[44px]"
                    >
                      Upgrade Plan
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        <div className="mt-6 p-4 rounded-2xl bg-slate-50 border border-slate-200 text-xs text-slate-600 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>Compliant with CDA &amp; LTFRB PUV Modernization Program Guidelines</span>
          </div>
          <span className="font-mono text-slate-400 shrink-0">Billing ID: SUB-2026-9921</span>
        </div>
      </div>
    </div>
  );
};

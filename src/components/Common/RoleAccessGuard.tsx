import React from 'react';
import { UserRole } from '../../types';
import { ROLE_ACCOUNTS_META } from '../../data/roleAccounts';
import { useApp } from '../../context/AppContext';
import { Lock, LogIn, Zap, Unlock, ArrowLeft } from 'lucide-react';

interface RoleAccessGuardProps {
  role: UserRole;
}

export const RoleAccessGuard: React.FC<RoleAccessGuardProps> = ({ role }) => {
  const { openLoginModal, quickDemoSignIn, setDevBypassEnabled, switchRole } = useApp();
  const meta = ROLE_ACCOUNTS_META[role];

  return (
    <div className="max-w-xl mx-auto my-4 sm:my-10 bg-white rounded-3xl border border-cyan-200 shadow-lg overflow-hidden">
      <div className="bg-gradient-to-r from-cyan-700 to-cyan-800 text-white p-5 sm:p-6 flex items-center gap-3.5">
        <div className="w-12 h-12 rounded-2xl bg-cyan-900/60 border border-cyan-400/40 flex items-center justify-center shrink-0">
          <Lock className="w-6 h-6 text-cyan-200" />
        </div>
        <div className="min-w-0">
          <span className="inline-block px-2 py-0.5 rounded-md bg-cyan-950/60 border border-cyan-300/30 text-[10px] font-black uppercase tracking-wider text-cyan-100 mb-1">
            Role Sign-In Required
          </span>
          <h2 className="text-lg sm:text-xl font-black tracking-tight truncate">
            {meta.portalName}
          </h2>
          <p className="text-xs text-cyan-100 mt-0.5">{meta.description}</p>
        </div>
      </div>

      <div className="p-5 sm:p-6 space-y-4">
        <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
          Sign in with a <strong>{meta.shortLabel}</strong> account to access operational tools, or use one-click{' '}
          <strong>Quick Demo Sign-In</strong> / <strong>Dev Bypass</strong> for testing. Commuter transit info remains open without login.
        </p>

        <div className="p-3 rounded-2xl bg-cyan-50 border border-cyan-200 text-xs text-cyan-950 space-y-1">
          <p className="font-bold">Sample {meta.shortLabel} Account:</p>
          <p className="font-mono text-[11px]">
            {meta.sampleFullName} • {meta.sampleEmail} • PIN: {meta.samplePin}
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => openLoginModal(role)}
            className="w-full py-2.5 px-4 min-h-[44px] rounded-xl bg-cyan-700 hover:bg-cyan-800 text-white font-black text-xs sm:text-sm flex items-center justify-center gap-2 transition cursor-pointer shadow-xs"
          >
            <LogIn className="w-4 h-4 shrink-0" />
            <span>Sign In as {meta.shortLabel}</span>
          </button>

          <button
            type="button"
            onClick={() => quickDemoSignIn(role)}
            className="w-full py-2.5 px-4 min-h-[44px] rounded-xl bg-cyan-600 hover:bg-cyan-700 text-white font-black text-xs sm:text-sm flex items-center justify-center gap-2 transition cursor-pointer shadow-xs"
          >
            <Zap className="w-4 h-4 text-amber-300 shrink-0" />
            <span>Quick Demo Sign-In</span>
          </button>
        </div>

        <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setDevBypassEnabled(true)}
            className="px-3.5 py-2 min-h-[44px] rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border border-emerald-200 text-xs font-extrabold flex items-center gap-1.5 transition cursor-pointer"
          >
            <Unlock className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
            <span>Enable Dev Bypass Mode</span>
          </button>

          <button
            type="button"
            onClick={() => switchRole('Commuter')}
            className="px-3.5 py-2 min-h-[44px] rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold flex items-center gap-1.5 transition cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
            <span>Back to Commuter View</span>
          </button>
        </div>
      </div>
    </div>
  );
};

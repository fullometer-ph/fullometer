import React from 'react';
import { UserRole } from '../../types';
import { ROLE_ACCOUNTS_META } from '../../data/roleAccounts';
import { useApp } from '../../context/AppContext';
import { Lock, Clock, ArrowLeft, ShieldCheck } from 'lucide-react';

interface RoleAccessGuardProps {
  role: UserRole;
}

export const RoleAccessGuard: React.FC<RoleAccessGuardProps> = ({ role }) => {
  const { authSession, portalAccessRequest, navigateTo, switchRole } = useApp();
  const meta = ROLE_ACCOUNTS_META[role];

  const isPending =
    Boolean(authSession && !authSession.isDemoMode) &&
    (authSession?.approvalStatus === 'pending' || portalAccessRequest?.status === 'pending');

  return (
    <div className="max-w-xl mx-auto my-6 sm:my-10 bg-white rounded-3xl border border-slate-200 shadow-lg overflow-hidden">
      <div className="bg-gradient-to-r from-[#0A5A70] to-[#1597B3] text-white p-5 sm:p-6 flex items-center gap-3.5">
        <div className="w-12 h-12 rounded-2xl bg-black/20 border border-white/20 flex items-center justify-center shrink-0">
          {isPending ? <Clock className="w-6 h-6 text-amber-300" /> : <Lock className="w-6 h-6 text-[#19D3A2]" />}
        </div>
        <div className="min-w-0">
          <span className="inline-block px-2 py-0.5 rounded-md bg-black/25 text-[10px] font-black uppercase tracking-wider text-cyan-100 mb-1">
            {isPending ? 'Access Pending Approval' : 'Restricted Staff Portal'}
          </span>
          <h2 className="text-lg sm:text-xl font-black tracking-tight truncate">
            {meta.portalName}
          </h2>
          <p className="text-xs text-cyan-100 mt-0.5">{meta.description}</p>
        </div>
      </div>

      <div className="p-5 sm:p-6 space-y-4">
        {isPending ? (
          <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-xs text-amber-950 leading-relaxed">
            Your staff access application is currently <strong>Pending Admin Approval</strong>. You can continue viewing live Batangas corridor buses and jeepneys as a commuter in the meantime.
          </div>
        ) : (
          <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
            Access to <strong>{meta.portalName}</strong> requires a verified and approved{' '}
            <strong>{meta.shortLabel}</strong> account via the restricted operator portal.
          </p>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => navigateTo('/portal/login', role === 'Commuter' ? 'Dispatcher' : role)}
            className="w-full py-2.5 px-4 min-h-[44px] rounded-xl bg-[#0A5A70] hover:bg-[#08485a] text-white font-black text-xs sm:text-sm flex items-center justify-center gap-2 transition cursor-pointer shadow-xs"
          >
            <ShieldCheck className="w-4 h-4 shrink-0" />
            <span>{isPending ? 'View Approval Status' : 'Go to Operator Portal Login'}</span>
          </button>

          <button
            type="button"
            onClick={() => switchRole('Commuter')}
            className="w-full py-2.5 px-4 min-h-[44px] rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-extrabold flex items-center justify-center gap-1.5 transition cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4 shrink-0" />
            <span>Back to Commuter View</span>
          </button>
        </div>
      </div>
    </div>
  );
};

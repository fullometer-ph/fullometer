import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { ROLE_ACCOUNTS_META, ROLE_ORDER } from '../../data/roleAccounts';
import {
  X,
  UserCheck,
  ShieldCheck,
  LogOut,
  SlidersHorizontal,
  Building2,
  CheckCircle2,
  Sparkles,
} from 'lucide-react';

export const SettingsProfileModal: React.FC = () => {
  const {
    isSettingsModalOpen,
    closeSettingsModal,
    authSession,
    currentUser,
    pitchModeEnabled,
    setPitchModeEnabled,
    quickDemoSignIn,
    updateProfileDisplayName,
    signOut,
    openLoginModal,
    navigateTo,
    dailyPointsEarned,
    dailyPointsCap,
  } = useApp();

  const [nameDraft, setNameDraft] = useState(authSession?.fullName || currentUser.full_name);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  if (!isSettingsModalOpen) return null;

  const handleSaveName = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const res = await updateProfileDisplayName(nameDraft);
    setSaving(false);
    setSaveMessage(res.message);
    setTimeout(() => setSaveMessage(null), 3000);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/65 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
      onClick={closeSettingsModal}
    >
      <div
        className="w-full sm:max-w-lg bg-white rounded-t-2xl sm:rounded-2xl shadow-2xl border border-slate-200 overflow-hidden max-h-[90dvh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sm:hidden pt-2.5 pb-1 flex justify-center bg-[#0A5A70] shrink-0">
          <div className="w-10 h-1.5 rounded-full bg-white/35" />
        </div>
        {/* Header */}
        <div className="bg-[#0A5A70] text-white px-5 pb-4 pt-2 sm:pt-4 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <SlidersHorizontal className="w-5 h-5 text-[#19D3A2] shrink-0" />
            <div className="min-w-0">
              <h2 id="settings-modal-title" className="text-base font-black tracking-tight">
                Profile &amp; App Settings
              </h2>
              <p className="text-[11px] text-cyan-100">
                Manage your commuter profile, session, and presenter options
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={closeSettingsModal}
            aria-label="Close settings"
            className="min-w-[44px] min-h-[44px] rounded-xl bg-white/10 hover:bg-white/20 text-white flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto no-scrollbar space-y-5 text-xs">
          {/* Account Section */}
          {authSession && !authSession.isDemoMode ? (
            <div className="p-4 rounded-2xl bg-[#EAF6F8] border border-cyan-200 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <UserCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                  <div className="min-w-0">
                    <p className="font-black text-[#0A5A70] truncate">{authSession.fullName}</p>
                    <p className="text-[11px] text-slate-600 truncate">
                      {authSession.email || authSession.phoneNumber} ·{' '}
                      {ROLE_ACCOUNTS_META[authSession.approvedRole].shortLabel}
                    </p>
                  </div>
                </div>
                <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-extrabold shrink-0">
                  Verified Session
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-3 text-[11px] text-[#0A5A70] font-semibold">
                <span className="inline-flex items-center gap-1">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#1597B3]" />
                  Trust Score: <strong className="tabular-nums">{currentUser.trust_score.toFixed(1)}/5.0</strong>
                </span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">
                  Points today: <strong>{dailyPointsEarned}/{dailyPointsCap}</strong>
                </span>
              </div>

              <form onSubmit={handleSaveName} className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-1">
                <input
                  type="text"
                  value={nameDraft}
                  onChange={(e) => setNameDraft(e.target.value)}
                  placeholder="Display name"
                  className="flex-1 min-h-[44px] px-3 py-2 rounded-xl bg-white border border-cyan-200 text-xs font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1597B3]"
                />
                <button
                  type="submit"
                  disabled={saving}
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-[#0A5A70] hover:bg-[#08485a] text-white font-bold cursor-pointer transition shrink-0"
                >
                  {saving ? 'Saving...' : 'Save'}
                </button>
              </form>

              {saveMessage && (
                <p className="text-[11px] font-semibold text-emerald-800 flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>{saveMessage}</span>
                </p>
              )}

              <button
                type="button"
                onClick={async () => {
                  await signOut();
                  closeSettingsModal();
                }}
                className="w-full min-h-[44px] px-4 py-2 rounded-xl bg-white hover:bg-rose-50 text-rose-700 border border-rose-200 font-extrabold flex items-center justify-center gap-1.5 cursor-pointer transition"
              >
                <LogOut className="w-4 h-4" />
                <span>Sign Out</span>
              </button>
            </div>
          ) : (
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p className="font-black text-slate-900">Guest Commuter Mode</p>
                <p className="text-[11px] text-slate-600 mt-0.5">
                  Sign in to sync favorites and earn Trust Points.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  closeSettingsModal();
                  openLoginModal('Commuter');
                }}
                className="w-full sm:w-auto min-h-[44px] px-4 py-2 rounded-xl bg-[#0A5A70] hover:bg-[#08485a] text-white font-extrabold cursor-pointer shrink-0"
              >
                Sign In
              </button>
            </div>
          )}

          {/* Operator / Staff Portal Link */}
          <div className="p-4 rounded-2xl border border-slate-200 bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="font-extrabold text-slate-900 flex items-center gap-1.5">
                <Building2 className="w-4 h-4 text-[#0A5A70] shrink-0" />
                <span>Operator, Co-op &amp; LGU Portal</span>
              </p>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Dispatcher OTP, Fleet Management &amp; City LGU Analytics login
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                closeSettingsModal();
                navigateTo('/portal/login', 'Dispatcher');
              }}
              className="w-full sm:w-auto min-h-[44px] px-3.5 py-2 rounded-xl bg-[#EAF6F8] hover:bg-cyan-100 text-[#0A5A70] font-extrabold cursor-pointer shrink-0"
            >
              Open Portal
            </button>
          </div>

          {/* Subtle Demo / Pitch Mode Toggle (OFF by default) */}
          <div className="pt-3 border-t border-slate-200 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="font-extrabold text-slate-800 flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-[#1597B3] shrink-0" />
                  <span>Demo / Pitch Mode</span>
                </p>
                <p className="text-[11px] text-slate-500 mt-0.5 leading-snug">
                  Temporarily unlock Dispatcher, Co-op, LGU &amp; Admin previews for live walkthroughs without altering real auth.
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={pitchModeEnabled}
                onClick={() => setPitchModeEnabled(!pitchModeEnabled)}
                className={`w-full sm:w-auto min-h-[44px] px-3.5 py-2 rounded-xl font-black text-xs border transition cursor-pointer shrink-0 ${
                  pitchModeEnabled
                    ? 'bg-[#0A5A70] text-white border-[#0A5A70]'
                    : 'bg-slate-100 text-slate-700 border-slate-300 hover:bg-slate-200'
                }`}
              >
                {pitchModeEnabled ? 'Pitch: ON' : 'Pitch: OFF'}
              </button>
            </div>

            {pitchModeEnabled && (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 p-3 rounded-2xl bg-[#EAF6F8] border border-cyan-200">
                {ROLE_ORDER.map((role) => (
                  <button
                    key={role}
                    type="button"
                    onClick={() => {
                      quickDemoSignIn(role);
                      closeSettingsModal();
                    }}
                    className={`min-h-[40px] px-2.5 py-2 rounded-xl text-[11px] font-bold border cursor-pointer transition ${
                      currentUser.role === role
                        ? 'bg-[#0A5A70] text-white border-[#0A5A70]'
                        : 'bg-white text-slate-700 border-cyan-200 hover:bg-cyan-50'
                    }`}
                  >
                    Preview {ROLE_ACCOUNTS_META[role].shortLabel}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

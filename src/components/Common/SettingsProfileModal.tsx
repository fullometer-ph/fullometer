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
        className="w-full sm:max-w-lg bg-[var(--surface)] text-[var(--ink)] rounded-t-2xl sm:rounded-2xl shadow-2xl border border-[var(--line)] overflow-hidden max-h-[90dvh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sm:hidden pt-2.5 pb-1 flex justify-center bg-[var(--brand-700)] shrink-0">
          <div className="w-10 h-1.5 rounded-full bg-white/35" />
        </div>
        {/* Header */}
        <div className="bg-[var(--brand-700)] text-white px-5 pb-4 pt-2 sm:pt-4 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <SlidersHorizontal className="w-5 h-5 text-[var(--ok)] shrink-0" />
            <div className="min-w-0">
              <h2 id="settings-modal-title" className="text-[18px] font-bold tracking-tight">
                Profile &amp; App Settings
              </h2>
              <p className="text-[12px] text-white/80">
                Manage your commuter profile, session, and options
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
        <div className="p-5 overflow-y-auto no-scrollbar space-y-5 text-[14px]">
          {/* Account Section */}
          {authSession && !authSession.isDemoMode ? (
            <div className="p-4 rounded-2xl bg-[var(--accent-soft)] border border-[var(--line)] space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <UserCheck className="w-4 h-4 text-[var(--ok)] shrink-0" />
                  <div className="min-w-0">
                    <p className="font-bold text-[var(--ink)] truncate">{authSession.fullName}</p>
                    <p className="text-[12px] text-[var(--ink-muted)] truncate">
                      {authSession.email || authSession.phoneNumber} ·{' '}
                      {ROLE_ACCOUNTS_META[authSession.approvedRole].shortLabel}
                    </p>
                  </div>
                </div>
                <span className="px-2 py-0.5 rounded-full bg-[var(--ok-bg)] text-[var(--ok-text)] text-[11px] font-semibold shrink-0">
                  Verified session
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-3 text-[13px] text-[var(--ink)] font-medium">
                <span className="inline-flex items-center gap-1">
                  <ShieldCheck className="w-4 h-4 text-[var(--accent)]" />
                  Trust score: <strong className="tabular-nums">{currentUser.trust_score.toFixed(1)}/5.0</strong>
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
                  className="flex-1 min-h-[44px] px-3 py-2 rounded-xl bg-[var(--surface)] border border-[var(--line)] text-[14px] font-medium text-[var(--ink)]"
                />
                <button
                  type="submit"
                  disabled={saving}
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-[var(--accent)] text-white font-semibold cursor-pointer transition shrink-0"
                >
                  {saving ? 'Saving...' : 'Save'}
                </button>
              </form>

              {saveMessage && (
                <p className="text-[13px] font-semibold text-[var(--ok-text)] flex items-center gap-1">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{saveMessage}</span>
                </p>
              )}

              <button
                type="button"
                onClick={async () => {
                  await signOut();
                  closeSettingsModal();
                }}
                className="w-full min-h-[44px] px-4 py-2 rounded-xl bg-[var(--bad-bg)] text-[var(--bad-text)] border border-[var(--bad)]/40 font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition"
              >
                <LogOut className="w-4 h-4" />
                <span>Sign out</span>
              </button>
            </div>
          ) : (
            <div className="p-4 rounded-2xl bg-[var(--surface-subtle)] border border-[var(--line)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p className="font-bold text-[var(--ink)]">Guest Commuter Mode</p>
                <p className="text-[13px] text-[var(--ink-muted)] mt-0.5">
                  Sign in to sync saved stops and earn Trust Points.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  closeSettingsModal();
                  openLoginModal('Commuter');
                }}
                className="w-full sm:w-auto min-h-[44px] px-4 py-2 rounded-xl bg-[var(--accent)] text-white font-semibold cursor-pointer shrink-0"
              >
                Sign in
              </button>
            </div>
          )}

          {/* Operator / Staff Portal Link */}
          <div className="p-4 rounded-2xl border border-[var(--line)] bg-[var(--surface-subtle)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="font-bold text-[var(--ink)] flex items-center gap-1.5">
                <Building2 className="w-4 h-4 text-[var(--accent)] shrink-0" />
                <span>Operator, Co-op &amp; LGU Portal</span>
              </p>
              <p className="text-[13px] text-[var(--ink-muted)] mt-0.5">
                Dispatcher queue control, fleet &amp; City LGU Analytics
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                closeSettingsModal();
                navigateTo('/portal/login', 'Dispatcher');
              }}
              className="w-full sm:w-auto min-h-[44px] px-3.5 py-2 rounded-xl bg-[var(--brand-700)] text-white font-semibold cursor-pointer shrink-0"
            >
              Open portal
            </button>
          </div>

          {/* Subtle Demo / Pitch Mode Toggle (OFF by default) */}
          <div className="pt-3 border-t border-[var(--line)] space-y-3">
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

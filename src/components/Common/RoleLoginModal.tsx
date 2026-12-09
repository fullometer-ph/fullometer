import React, { useState, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import { UserRole } from '../../types';
import { ROLE_ORDER, ROLE_ACCOUNTS_META } from '../../data/roleAccounts';
import {
  X,
  User as UserIcon,
  ClipboardCheck,
  Building2,
  BarChart3,
  ShieldCheck,
  Zap,
  KeyRound,
  Mail,
  AlertCircle,
  Unlock,
  LogOut,
  CheckCircle2,
  MapPin,
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
} from 'lucide-react';

const ROLE_ICONS: Record<UserRole, React.ReactNode> = {
  Commuter: <UserIcon className="w-4 h-4 shrink-0" />,
  Dispatcher: <ClipboardCheck className="w-4 h-4 shrink-0" />,
  Coop_Admin: <Building2 className="w-4 h-4 shrink-0" />,
  LGU_Analyst: <BarChart3 className="w-4 h-4 shrink-0" />,
  System_Admin: <ShieldCheck className="w-4 h-4 shrink-0" />,
};

export const RoleLoginModal: React.FC = () => {
  const {
    isLoginModalOpen,
    loginModalRole,
    closeLoginModal,
    authSession,
    devBypassEnabled,
    setDevBypassEnabled,
    signInWithCredentials,
    quickDemoSignIn,
    signOut,
    switchRole,
  } = useApp();

  const [selectedRole, setSelectedRole] = useState<UserRole>(loginModalRole);
  const [identifier, setIdentifier] = useState('');
  const [secret, setSecret] = useState('');
  const [showSecret, setShowSecret] = useState(false);
  const [showCredentialsForm, setShowCredentialsForm] = useState(true);
  const [errorText, setErrorText] = useState<string | null>(null);

  useEffect(() => {
    if (isLoginModalOpen) {
      setSelectedRole(loginModalRole);
      const meta = ROLE_ACCOUNTS_META[loginModalRole];
      setIdentifier(meta.sampleEmail);
      setSecret(meta.samplePin);
      setShowSecret(false);
      setShowCredentialsForm(true);
      setErrorText(null);
    }
  }, [isLoginModalOpen, loginModalRole]);

  if (!isLoginModalOpen) return null;

  const activeMeta = ROLE_ACCOUNTS_META[selectedRole];

  const handleSelectRole = (role: UserRole) => {
    setSelectedRole(role);
    const meta = ROLE_ACCOUNTS_META[role];
    setIdentifier(meta.sampleEmail);
    setSecret(meta.samplePin);
    setErrorText(null);
  };

  const handleFillSampleCredentials = () => {
    setIdentifier(activeMeta.sampleEmail);
    setSecret(activeMeta.samplePin);
    setShowCredentialsForm(true);
    setErrorText(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const res = signInWithCredentials(selectedRole, identifier, secret);
    if (!res.success) {
      setErrorText(res.message);
    } else {
      setErrorText(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/65 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="role-login-modal-title"
      onClick={closeLoginModal}
    >
      <div
        className="w-full sm:max-w-xl bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl border border-cyan-200/80 overflow-hidden max-h-[92dvh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="bg-gradient-to-r from-cyan-700 via-cyan-600 to-cyan-800 text-white px-4 py-3.5 sm:px-6 sm:py-4 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src="/favicon.ico"
              alt="FullOMeter"
              className="h-9 w-9 sm:h-10 sm:w-10 object-contain rounded-xl shrink-0 ring-1 ring-white/20 shadow-xs"
            />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 id="role-login-modal-title" className="text-base sm:text-lg font-black tracking-tight">
                  Sign In / Switch Role
                </h2>
                <span className="px-2 py-0.5 rounded-md bg-cyan-950/50 border border-cyan-300/40 text-[10px] font-black uppercase tracking-wider text-cyan-100">
                  DEMO AUTH
                </span>
              </div>
              <p className="text-[11px] sm:text-xs text-cyan-100 mt-0.5 leading-snug">
                Commuters browse free without login. Pick a portal role to sign in or test.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={closeLoginModal}
            aria-label="Close sign-in modal"
            className="w-11 h-11 rounded-xl bg-cyan-900/50 hover:bg-cyan-900 text-white flex items-center justify-center transition cursor-pointer shrink-0 border border-cyan-400/30"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="p-4 sm:p-6 overflow-y-auto no-scrollbar space-y-5">
          {/* Active Session Notice */}
          {authSession && (
            <div className="p-3 rounded-2xl bg-cyan-50 border border-cyan-200 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 min-w-0">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <div className="min-w-0">
                  <p className="font-bold text-cyan-950 break-words leading-snug">
                    Signed in as {authSession.fullName}
                  </p>
                  <p className="text-[11px] text-cyan-800">
                    Active role: <strong>{ROLE_ACCOUNTS_META[authSession.role].shortLabel}</strong> • Demo Mode
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  signOut();
                  closeLoginModal();
                }}
                className="px-3 py-2 min-h-[40px] rounded-xl bg-white hover:bg-rose-50 text-rose-700 border border-rose-200 font-bold text-[11px] flex items-center gap-1.5 cursor-pointer shrink-0 transition"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sign Out</span>
              </button>
            </div>
          )}

          {/* Step 1: Balanced 5-Role Selector + Dynamic Corridor Scope Preview */}
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <label className="block text-[11px] font-black uppercase tracking-wider text-slate-600">
                1. Choose Account Role
              </label>
              <span className="text-[10px] font-semibold text-cyan-800">
                5 Portal Roles
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
              {ROLE_ORDER.map((role, index) => {
                const meta = ROLE_ACCOUNTS_META[role];
                const isSelected = selectedRole === role;
                const isAdminRow = index === 4;
                return (
                  <button
                    key={role}
                    type="button"
                    onClick={() => handleSelectRole(role)}
                    className={`px-3 py-2.5 rounded-xl border flex sm:flex-col items-center gap-2 sm:gap-1.5 transition cursor-pointer min-h-[46px] ${
                      isAdminRow
                        ? 'col-span-2 sm:col-span-1 justify-center'
                        : 'justify-start sm:justify-center'
                    } ${
                      isSelected
                        ? 'bg-cyan-600 text-white border-cyan-700 shadow-sm ring-2 ring-cyan-300'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-cyan-50 hover:text-cyan-950 hover:border-cyan-200'
                    }`}
                  >
                    <span className={isSelected ? 'text-cyan-100' : 'text-cyan-700'}>
                      {ROLE_ICONS[role]}
                    </span>
                    <span className="text-xs font-extrabold leading-tight">
                      {meta.shortLabel}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Dynamic Role Summary Box */}
            <div className="p-3.5 rounded-2xl bg-cyan-50/90 border border-cyan-200 text-xs text-cyan-950 space-y-2 transition-all">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="font-black text-sm text-cyan-950">{activeMeta.portalName}</span>
                  <span className="px-2 py-0.5 rounded-md bg-cyan-700 text-white text-[10px] font-black uppercase tracking-wide">
                    {activeMeta.roleBadge}
                  </span>
                </div>
                <span className="font-mono text-[10px] font-bold px-2 py-0.5 rounded-md bg-white border border-cyan-200 text-cyan-800">
                  {activeMeta.sampleStaffCode}
                </span>
              </div>

              <p className="text-[11px] sm:text-xs text-cyan-900 leading-relaxed">
                {activeMeta.description}
              </p>

              <div className="pt-1.5 border-t border-cyan-200/80 flex items-start gap-1.5 text-[11px] font-semibold text-cyan-900">
                <MapPin className="w-3.5 h-3.5 text-cyan-700 shrink-0 mt-0.5" />
                <span className="leading-snug">{activeMeta.corridorScope}</span>
              </div>
            </div>
          </div>

          {/* Step 2: One-Click Quick Demo Sign-In (Zero Truncation) */}
          <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-1.5">
              <span className="text-[11px] font-black uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                <Zap className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                Quick Demo Sign-In (1-Tap)
              </span>
              <span className="text-[10px] font-semibold text-slate-500">
                {activeMeta.sampleFullName} • PIN {activeMeta.samplePin}
              </span>
            </div>

            <button
              type="button"
              onClick={() => quickDemoSignIn(selectedRole)}
              className="w-full py-3 px-4 min-h-[48px] rounded-xl bg-cyan-600 hover:bg-cyan-700 text-white font-black text-xs sm:text-sm flex items-center justify-center gap-2 shadow-sm transition cursor-pointer text-center leading-snug whitespace-normal"
            >
              <Zap className="w-4 h-4 text-amber-300 shrink-0" />
              <span>
                Quick Demo Sign-In: {activeMeta.sampleShortName} ({activeMeta.shortLabel})
              </span>
            </button>

            {/* Balanced 5-role instant 1-tap grid */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5 pt-0.5">
              {ROLE_ORDER.map((role, index) => {
                const meta = ROLE_ACCOUNTS_META[role];
                const isFifth = index === 4;
                const isSelected = selectedRole === role;
                return (
                  <button
                    key={role}
                    type="button"
                    onClick={() => quickDemoSignIn(role)}
                    className={`px-2.5 py-2 rounded-xl border text-[11px] font-bold transition cursor-pointer min-h-[40px] flex items-center justify-center text-center ${
                      isFifth ? 'col-span-2 sm:col-span-1' : ''
                    } ${
                      isSelected
                        ? 'bg-cyan-50 text-cyan-950 border-cyan-300 hover:bg-cyan-100'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-cyan-50 hover:text-cyan-950 hover:border-cyan-300'
                    }`}
                  >
                    1-Tap {meta.shortLabel}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Step 3: Standard Email / ID + PIN Sign-In Section (Generous Vertical Spacing) */}
          <div className="mt-1 pt-5 border-t border-slate-200 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setShowCredentialsForm((prev) => !prev)}
                aria-expanded={showCredentialsForm}
                className="inline-flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-slate-700 hover:text-cyan-800 cursor-pointer py-1"
              >
                <span>Or Sign In With Credentials</span>
                {showCredentialsForm ? (
                  <ChevronUp className="w-3.5 h-3.5 text-slate-500" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5 text-slate-500" />
                )}
              </button>

              <button
                type="button"
                onClick={handleFillSampleCredentials}
                className="px-2.5 py-1.5 rounded-lg bg-cyan-50 hover:bg-cyan-100 text-cyan-800 border border-cyan-200 text-[11px] font-bold cursor-pointer transition min-h-[34px]"
              >
                Fill Sample Credentials
              </button>
            </div>

            {showCredentialsForm && (
              <form onSubmit={handleSubmit} className="space-y-3 bg-slate-50/75 p-3.5 rounded-2xl border border-slate-200/90">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      Email or Staff ID
                    </label>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        value={identifier}
                        onChange={(e) => setIdentifier(e.target.value)}
                        placeholder={activeMeta.sampleEmail}
                        className="w-full pl-9 pr-3 py-2.5 min-h-[44px] rounded-xl bg-white border border-slate-300 text-xs font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-cyan-600"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      Password or Demo PIN
                    </label>
                    <div className="relative">
                      <KeyRound className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type={showSecret ? 'text' : 'password'}
                        value={secret}
                        onChange={(e) => setSecret(e.target.value)}
                        placeholder={`PIN: ${activeMeta.samplePin}`}
                        className="w-full pl-9 pr-10 py-2.5 min-h-[44px] rounded-xl bg-white border border-slate-300 text-xs font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-cyan-600"
                      />
                      <button
                        type="button"
                        onClick={() => setShowSecret((prev) => !prev)}
                        aria-label={showSecret ? 'Hide PIN' : 'Show PIN'}
                        className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-700 cursor-pointer"
                      >
                        {showSecret ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                </div>

                <p className="text-[11px] text-slate-600 leading-relaxed">
                  Sample: <span className="font-mono font-bold text-slate-800 break-all">{activeMeta.sampleEmail}</span> or{' '}
                  <span className="font-mono font-bold text-slate-800">{activeMeta.sampleStaffCode}</span> • PIN{' '}
                  <span className="font-mono font-bold text-slate-800">{activeMeta.samplePin}</span>
                </p>

                {errorText && (
                  <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                    <span>{errorText}</span>
                  </div>
                )}

                <button
                  type="submit"
                  className="w-full py-2.5 px-4 min-h-[44px] rounded-xl bg-cyan-800 hover:bg-cyan-900 text-white font-black text-xs sm:text-sm transition cursor-pointer shadow-xs"
                >
                  Sign In as {activeMeta.shortLabel}
                </button>
              </form>
            )}
          </div>

          {/* Developer Bypass Toggle & Guest Commuter Footer */}
          <div className="pt-3 border-t border-slate-200 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0 flex-1">
                <Unlock className={`w-4 h-4 shrink-0 ${devBypassEnabled ? 'text-emerald-600' : 'text-slate-400'}`} />
                <div className="min-w-0">
                  <p className="text-xs font-bold text-slate-800">Developer Bypass Mode</p>
                  <p className="text-[10px] text-slate-500 leading-snug">
                    Skip login prompts across Dispatcher, Co-op, Analytics &amp; Admin portals
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setDevBypassEnabled(!devBypassEnabled)}
                className={`px-3 py-2 min-h-[40px] rounded-xl text-xs font-black border transition cursor-pointer shrink-0 ${
                  devBypassEnabled
                    ? 'bg-emerald-600 text-white border-emerald-700'
                    : 'bg-slate-100 text-slate-700 border-slate-300 hover:bg-cyan-50 hover:text-cyan-950'
                }`}
              >
                {devBypassEnabled ? 'Bypass: ON' : 'Enable Bypass'}
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                switchRole('Commuter');
                closeLoginModal();
              }}
              className="w-full py-2 px-3 min-h-[40px] rounded-xl bg-cyan-50/70 hover:bg-cyan-100 text-cyan-900 border border-cyan-200/80 text-[11px] font-bold transition cursor-pointer text-center"
            >
              Continue as Guest Commuter (No Login Required)
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};


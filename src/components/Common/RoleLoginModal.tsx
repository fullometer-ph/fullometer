import React, { useState, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import { ROLE_ACCOUNTS_META } from '../../data/roleAccounts';
import { UserRole } from '../../types';
import {
  X,
  Mail,
  KeyRound,
  User as UserIcon,
  AlertCircle,
  CheckCircle2,
  Loader2,
  Eye,
  EyeOff,
  ShieldCheck,
  Building2,
  Copy,
  Check,
  Sparkles,
  ClipboardCheck,
  BarChart3,
} from 'lucide-react';

const DEMO_ROLE_BUTTONS: Array<{
  role: UserRole;
  label: string;
  sublabel: string;
  icon: React.ReactNode;
}> = [
  {
    role: 'Commuter',
    label: 'Commuter',
    sublabel: 'Reports & saved stops',
    icon: <UserIcon className="w-3.5 h-3.5 shrink-0" />,
  },
  {
    role: 'Dispatcher',
    label: 'Dispatcher',
    sublabel: 'Bay queue control',
    icon: <ClipboardCheck className="w-3.5 h-3.5 shrink-0" />,
  },
  {
    role: 'Coop_Admin',
    label: 'Co-op Operator',
    sublabel: 'Fleet & trips SaaS',
    icon: <Building2 className="w-3.5 h-3.5 shrink-0" />,
  },
  {
    role: 'LGU_Analyst',
    label: 'City LGU Analytics',
    sublabel: 'Corridor flow data',
    icon: <BarChart3 className="w-3.5 h-3.5 shrink-0" />,
  },
  {
    role: 'System_Admin',
    label: 'System Admin',
    sublabel: 'Full platform access',
    icon: <ShieldCheck className="w-3.5 h-3.5 shrink-0" />,
  },
];

export const RoleLoginModal: React.FC = () => {
  const {
    isLoginModalOpen,
    closeLoginModal,
    authSession,
    signInWithGoogle,
    signInWithEmailPassword,
    registerWithEmailPassword,
    sendPasswordResetAction,
    sendVerificationEmailAction,
    signOut,
    navigateTo,
    openSettingsModal,
    quickDemoSignIn,
  } = useApp();

  const [authMode, setAuthMode] = useState<'signin' | 'signup'>('signin');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [copiedDomain, setCopiedDomain] = useState(false);
  const [feedback, setFeedback] = useState<{
    text: string;
    isError: boolean;
    errorCode?: string;
  } | null>(null);

  const currentHostname =
    typeof window !== 'undefined' && window.location.hostname
      ? window.location.hostname
      : 'localhost';

  useEffect(() => {
    if (isLoginModalOpen) {
      setFeedback(null);
      setBusy(false);
      setPassword('');
      setCopiedDomain(false);
    }
  }, [isLoginModalOpen]);

  if (!isLoginModalOpen) return null;

  const handleCopyDomain = async () => {
    try {
      await navigator.clipboard?.writeText(currentHostname);
    } catch {
      // Clipboard fallback ignored if blocked
    }
    setCopiedDomain(true);
    setTimeout(() => setCopiedDomain(false), 2500);
  };

  const handleGoogleSignIn = async () => {
    setBusy(true);
    setFeedback(null);
    const res = await signInWithGoogle();
    setBusy(false);
    if (!res.success) {
      setFeedback({ text: res.message, isError: true, errorCode: res.errorCode });
    }
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) {
      setFeedback({ text: 'Please enter both your email and password.', isError: true });
      return;
    }
    setBusy(true);
    setFeedback(null);

    if (authMode === 'signup') {
      if (!fullName.trim()) {
        setBusy(false);
        setFeedback({ text: 'Please enter your name so fellow commuters recognize your reports.', isError: true });
        return;
      }
      const res = await registerWithEmailPassword({
        email,
        password,
        fullName,
      });
      setBusy(false);
      if (!res.success) {
        setFeedback({ text: res.message, isError: true, errorCode: res.errorCode });
      }
    } else {
      const res = await signInWithEmailPassword(email, password);
      setBusy(false);
      if (!res.success) {
        setFeedback({ text: res.message, isError: true, errorCode: res.errorCode });
      }
    }
  };

  const handleForgotPassword = async () => {
    setBusy(true);
    const res = await sendPasswordResetAction(email);
    setBusy(false);
    setFeedback({ text: res.message, isError: !res.success, errorCode: res.errorCode });
  };

  const isUnauthorizedDomainError =
    feedback?.errorCode === 'auth/unauthorized-domain' ||
    Boolean(feedback?.text.toLowerCase().includes('authorized domains'));

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/65 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="commuter-auth-title"
      onClick={closeLoginModal}
    >
      <div
        className="w-full sm:max-w-md bg-white rounded-t-2xl sm:rounded-2xl shadow-2xl border border-cyan-200/80 overflow-hidden max-h-[90dvh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sm:hidden pt-2.5 pb-1 flex justify-center bg-gradient-to-r from-[#0A5A70] via-[#1597B3] to-[#0A5A70] shrink-0">
          <div className="w-10 h-1.5 rounded-full bg-white/35" />
        </div>
        {/* Header */}
        <div className="bg-gradient-to-r from-[#0A5A70] via-[#1597B3] to-[#0A5A70] text-white px-5 pb-4 pt-2 sm:pt-4 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src={`${import.meta.env.BASE_URL}favicon.ico`}
              alt="FullOMeter"
              width={36}
              height={36}
              className="h-9 w-9 object-contain rounded-xl shrink-0 ring-1 ring-white/20"
            />
            <div className="min-w-0">
              <h2 id="commuter-auth-title" className="text-base sm:text-lg font-black tracking-tight">
                {authSession ? 'Account & Verification' : 'Sign In to FullOMeter'}
              </h2>
              <p className="text-[11px] text-cyan-100 leading-snug">
                Save favorite stops, submit verified seat reports &amp; earn Trust Points
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={closeLoginModal}
            aria-label="Close sign-in modal"
            className="min-w-[44px] min-h-[44px] rounded-xl bg-black/20 hover:bg-black/35 text-white flex items-center justify-center transition cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto no-scrollbar space-y-4">
          {authSession && !authSession.isDemoMode ? (
            <div className="space-y-4">
              <div className="p-4 rounded-2xl bg-[#EAF6F8] border border-cyan-200 space-y-2 text-xs">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span className="font-black text-[#0A5A70] text-sm">{authSession.fullName}</span>
                </div>
                <p className="text-slate-600">
                  {authSession.email || authSession.phoneNumber} ·{' '}
                  <strong>{ROLE_ACCOUNTS_META[authSession.approvedRole].shortLabel}</strong>
                </p>

                {!authSession.emailVerified && authSession.provider === 'password' && (
                  <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 space-y-2">
                    <p className="font-semibold">
                      Email not verified yet. Check your inbox to unlock verified reporting.
                    </p>
                    <button
                      type="button"
                      onClick={async () => {
                        const res = await sendVerificationEmailAction();
                        setFeedback({ text: res.message, isError: !res.success });
                      }}
                      className="px-3 py-1.5 min-h-[36px] rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-bold text-[11px] cursor-pointer transition"
                    >
                      Resend Verification Email
                    </button>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    closeLoginModal();
                    openSettingsModal();
                  }}
                  className="min-h-[44px] px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-extrabold cursor-pointer transition"
                >
                  Profile Settings
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await signOut();
                    closeLoginModal();
                  }}
                  className="min-h-[44px] px-3 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-extrabold cursor-pointer transition"
                >
                  Sign Out
                </button>
              </div>
            </div>
          ) : (
            <>
              {/* Google Sign-In Primary CTA */}
              <button
                type="button"
                disabled={busy}
                onClick={handleGoogleSignIn}
                className="w-full min-h-[48px] px-4 py-2.5 rounded-xl bg-white hover:bg-slate-50 border-2 border-slate-200 text-slate-900 font-extrabold text-sm flex items-center justify-center gap-2.5 shadow-xs transition cursor-pointer disabled:opacity-60"
              >
                {busy ? (
                  <Loader2 className="w-4 h-4 animate-spin text-[#0A5A70]" />
                ) : (
                  <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      fill="#4285F4"
                      d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 24c3.3 0 6.08-1.09 8.11-2.96l-3.88-3.05c-1.09.73-2.48 1.16-4.23 1.16-3.25 0-6-2.19-6.98-5.14H1.01v3.14C3.03 21.16 7.21 24 12 24Z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.02 14.01c-.25-.73-.39-1.51-.39-2.31s.14-1.58.39-2.31V6.25H1.01A11.98 11.98 0 0 0 0 11.7c0 1.94.46 3.77 1.01 5.45l4.01-3.14Z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 4.75c1.8 0 3.41.62 4.68 1.83l3.51-3.51C18.07 1.19 15.3 0 12 0 7.21 0 3.03 2.84 1.01 6.95l4.01 3.14C6 6.94 8.75 4.75 12 4.75Z"
                    />
                  </svg>
                )}
                <span>Continue with Google</span>
              </button>

              <div className="relative flex items-center py-1">
                <div className="flex-grow border-t border-slate-200" />
                <span className="px-3 text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                  or email &amp; password
                </span>
                <div className="flex-grow border-t border-slate-200" />
              </div>

              {/* Sign In / Create Account Switcher */}
              <div className="grid grid-cols-2 gap-1.5 bg-slate-100 p-1 rounded-xl">
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode('signin');
                    setFeedback(null);
                  }}
                  className={`min-h-[40px] rounded-lg text-xs font-extrabold transition cursor-pointer ${
                    authMode === 'signin' ? 'bg-white text-[#0A5A70] shadow-xs' : 'text-slate-600'
                  }`}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode('signup');
                    setFeedback(null);
                  }}
                  className={`min-h-[40px] rounded-lg text-xs font-extrabold transition cursor-pointer ${
                    authMode === 'signup' ? 'bg-white text-[#0A5A70] shadow-xs' : 'text-slate-600'
                  }`}
                >
                  Create Account
                </button>
              </div>

              <form onSubmit={handleEmailSubmit} className="space-y-3">
                {authMode === 'signup' && (
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      Full Name
                    </label>
                    <div className="relative">
                      <UserIcon className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        required
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder="e.g. Maria Teresa D."
                        className="w-full pl-9 pr-3 py-2.5 min-h-[44px] rounded-xl bg-slate-50 border border-slate-300 text-xs font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1597B3]"
                      />
                    </div>
                  </div>
                )}

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Email Address
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="commuter@example.com"
                      className="w-full pl-9 pr-3 py-2.5 min-h-[44px] rounded-xl bg-slate-50 border border-slate-300 text-xs font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1597B3]"
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-[11px] font-bold text-slate-700">Password</label>
                    {authMode === 'signin' && (
                      <button
                        type="button"
                        onClick={handleForgotPassword}
                        className="text-[11px] font-bold text-[#0A5A70] hover:underline cursor-pointer"
                      >
                        Forgot password?
                      </button>
                    )}
                  </div>
                  <div className="relative">
                    <KeyRound className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      minLength={6}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Minimum 6 characters"
                      className="w-full pl-9 pr-11 py-2.5 min-h-[44px] rounded-xl bg-slate-50 border border-slate-300 text-xs font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1597B3]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((p) => !p)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-1.5 top-1/2 -translate-y-1/2 w-9 h-9 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-700 cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                {feedback && (
                  <div
                    role="alert"
                    className={`p-3 rounded-xl text-xs font-semibold border space-y-2 ${
                      isUnauthorizedDomainError
                        ? 'bg-amber-50 border-amber-300 text-amber-950'
                        : feedback.isError
                        ? 'bg-rose-50 border-rose-200 text-rose-800'
                        : 'bg-emerald-50 border-emerald-200 text-emerald-800'
                    }`}
                  >
                    <div className="flex items-start gap-2">
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                      <div className="min-w-0 flex-1 space-y-1">
                        <p className="leading-snug">{feedback.text}</p>
                        {isUnauthorizedDomainError && (
                          <p className="text-[11px] font-medium text-amber-900">
                            Add this hostname to Authorized domains, or sign in locally with Demo Mode below:
                          </p>
                        )}
                      </div>
                    </div>

                    {isUnauthorizedDomainError && (
                      <div className="flex flex-wrap items-center justify-between gap-2 bg-white border border-amber-200 rounded-lg px-2.5 py-2">
                        <code className="text-[11px] font-mono font-bold text-slate-800 break-all">
                          {currentHostname}
                        </code>
                        <button
                          type="button"
                          onClick={handleCopyDomain}
                          className="min-h-[36px] px-2.5 py-1 rounded-lg bg-[#0A5A70] hover:bg-[#08485a] text-white text-[11px] font-extrabold inline-flex items-center gap-1 cursor-pointer transition shrink-0"
                        >
                          {copiedDomain ? (
                            <>
                              <Check className="w-3.5 h-3.5 text-[#19D3A2]" />
                              <span>Copied!</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3.5 h-3.5" />
                              <span>Copy Domain</span>
                            </>
                          )}
                        </button>
                      </div>
                    )}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={busy}
                  className="w-full min-h-[46px] px-4 py-2.5 rounded-xl bg-[#0A5A70] hover:bg-[#08485a] text-white font-black text-xs sm:text-sm transition cursor-pointer shadow-sm disabled:opacity-60"
                >
                  {busy
                    ? 'Please wait...'
                    : authMode === 'signup'
                    ? 'Create Commuter Account'
                    : 'Sign In with Email'}
                </button>
              </form>

              {/* One-Click Demo Role Sign-In Fallback */}
              <div className="p-3.5 rounded-2xl bg-[#EAF6F8] border border-[#1597B3]/30 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="text-xs font-black text-[#0A5A70] flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-[#1597B3] shrink-0" />
                      <span>Continue in Demo Mode (No Firebase Required)</span>
                    </h3>
                    <p className="text-[11px] text-slate-600 mt-0.5 leading-snug">
                      Pick a role to test every portal, live reporting &amp; analytics locally.
                    </p>
                  </div>
                  {authSession?.isDemoMode && (
                    <span className="px-2 py-0.5 rounded-md bg-[#19D3A2] text-[#0A5A70] text-[10px] font-black shrink-0">
                      Active
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-2">
                  {DEMO_ROLE_BUTTONS.map((btn, idx) => {
                    const isCurrentDemo =
                      Boolean(authSession?.isDemoMode) && authSession?.approvedRole === btn.role;
                    return (
                      <button
                        key={btn.role}
                        type="button"
                        onClick={() => quickDemoSignIn(btn.role)}
                        className={`min-h-[44px] px-3 py-2 rounded-xl border text-left flex items-center gap-2 transition cursor-pointer ${
                          idx === DEMO_ROLE_BUTTONS.length - 1 ? 'col-span-2' : ''
                        } ${
                          isCurrentDemo
                            ? 'bg-[#0A5A70] text-white border-[#0A5A70] shadow-xs'
                            : 'bg-white hover:bg-cyan-50 text-slate-800 border-cyan-200'
                        }`}
                      >
                        <span
                          className={`shrink-0 ${
                            isCurrentDemo ? 'text-[#19D3A2]' : 'text-[#0A5A70]'
                          }`}
                        >
                          {btn.icon}
                        </span>
                        <span className="min-w-0">
                          <span className="block text-[11px] font-extrabold leading-tight truncate">
                            {btn.label}
                          </span>
                          <span
                            className={`block text-[10px] leading-tight truncate ${
                              isCurrentDemo ? 'text-cyan-100' : 'text-slate-500'
                            }`}
                          >
                            {btn.sublabel}
                          </span>
                        </span>
                      </button>
                    );
                  })}
                </div>

                {authSession?.isDemoMode && (
                  <button
                    type="button"
                    onClick={async () => {
                      await signOut();
                      closeLoginModal();
                    }}
                    className="w-full min-h-[38px] px-3 py-1.5 rounded-xl bg-white hover:bg-rose-50 text-rose-700 border border-rose-200 text-[11px] font-extrabold cursor-pointer transition"
                  >
                    Exit Demo Mode (Switch to Guest)
                  </button>
                )}
              </div>

              <div className="pt-2 border-t border-slate-100 flex flex-col gap-2">
                <button
                  type="button"
                  onClick={closeLoginModal}
                  className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-[#0A5A70] text-xs font-bold transition cursor-pointer"
                >
                  Continue Browsing as Guest (No Login Required)
                </button>

                <button
                  type="button"
                  onClick={() => {
                    closeLoginModal();
                    navigateTo('/portal/login', 'Dispatcher');
                  }}
                  className="w-full min-h-[40px] px-3 py-1.5 rounded-xl text-slate-500 hover:text-[#0A5A70] hover:bg-slate-50 text-[11px] font-bold flex items-center justify-center gap-1.5 transition cursor-pointer"
                >
                  <Building2 className="w-3.5 h-3.5 shrink-0" />
                  <span>Terminal Dispatcher / Co-op / LGU Staff? Go to Operator Portal</span>
                </button>
              </div>

              <p className="text-[10px] text-slate-400 text-center flex items-center justify-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                <span>Persistent encrypted Firebase session · Zero spam</span>
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

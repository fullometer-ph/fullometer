import React, { useState, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import { UserRole } from '../../types';
import { ROLE_ACCOUNTS_META } from '../../data/roleAccounts';
import { ConfirmationResult, clearRecaptchaVerifier } from '../../firebase';
import {
  ArrowLeft,
  Building2,
  ClipboardCheck,
  BarChart3,
  ShieldCheck,
  Phone,
  Mail,
  KeyRound,
  Clock,
  CheckCircle2,
  AlertCircle,
  Loader2,
  LogOut,
  Send,
  Copy,
  Check,
  Sparkles,
  User as UserIcon,
} from 'lucide-react';

const RESTRICTED_ROLES: Array<Exclude<UserRole, 'Commuter'>> = [
  'Dispatcher',
  'Coop_Admin',
  'LGU_Analyst',
  'System_Admin',
];

const ROLE_ICON: Record<Exclude<UserRole, 'Commuter'>, React.ReactNode> = {
  Dispatcher: <ClipboardCheck className="w-4 h-4 shrink-0" />,
  Coop_Admin: <Building2 className="w-4 h-4 shrink-0" />,
  LGU_Analyst: <BarChart3 className="w-4 h-4 shrink-0" />,
  System_Admin: <ShieldCheck className="w-4 h-4 shrink-0" />,
};

export const PortalLoginView: React.FC = () => {
  const {
    portalPreferredRole,
    navigateTo,
    terminals,
    firebaseUser,
    authSession,
    portalAccessRequest,
    isAuthenticatedForRole,
    signInWithGoogle,
    signInWithEmailPassword,
    sendDispatcherOtp,
    verifyDispatcherOtp,
    submitPortalAccessRequest,
    switchRole,
    signOut,
    quickDemoSignIn,
  } = useApp();

  const [selectedRole, setSelectedRole] = useState<Exclude<UserRole, 'Commuter'>>(
    portalPreferredRole || 'Dispatcher'
  );
  const [authTab, setAuthTab] = useState<'google_email' | 'phone_otp'>(
    portalPreferredRole === 'Dispatcher' ? 'phone_otp' : 'google_email'
  );

  // Email/Password state
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  // Phone OTP state
  const [phoneNumber, setPhoneNumber] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [otpConfirmation, setOtpConfirmation] = useState<ConfirmationResult | null>(null);

  // Portal Access Request form state
  const [applicantName, setApplicantName] = useState('');
  const [organization, setOrganization] = useState('');
  const [assignedTerminalId, setAssignedTerminalId] = useState(
    terminals[0]?.terminal_id || 'term-bauan-pob'
  );
  const [notes, setNotes] = useState('');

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

  const handleCopyDomain = async () => {
    try {
      await navigator.clipboard?.writeText(currentHostname);
    } catch {
      // ignore if clipboard unavailable
    }
    setCopiedDomain(true);
    setTimeout(() => setCopiedDomain(false), 2500);
  };

  useEffect(() => {
    setSelectedRole(portalPreferredRole);
    setAuthTab(portalPreferredRole === 'Dispatcher' ? 'phone_otp' : 'google_email');
  }, [portalPreferredRole]);

  useEffect(() => {
    if (authSession?.fullName && !applicantName) {
      setApplicantName(authSession.fullName);
    }
  }, [authSession?.fullName, applicantName]);

  useEffect(() => {
    return () => clearRecaptchaVerifier();
  }, []);

  const meta = ROLE_ACCOUNTS_META[selectedRole];
  const hasApprovedAccess = isAuthenticatedForRole(selectedRole);

  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setFeedback(null);
    const res = await sendDispatcherOtp(phoneNumber, 'dispatcher-recaptcha-container');
    setBusy(false);
    if (res.success && res.confirmation) {
      setOtpConfirmation(res.confirmation);
      setFeedback({ text: res.message, isError: false });
    } else {
      setFeedback({ text: res.message, isError: true, errorCode: res.errorCode });
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!otpConfirmation || !otpCode.trim()) return;
    setBusy(true);
    setFeedback(null);
    const res = await verifyDispatcherOtp({
      confirmation: otpConfirmation,
      code: otpCode,
      fullName: applicantName,
      assignedTerminalId,
    });
    setBusy(false);
    setFeedback({ text: res.message, isError: !res.success, errorCode: res.errorCode });
  };

  const handleEmailSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setFeedback(null);
    const res = await signInWithEmailPassword(email, password);
    setBusy(false);
    if (!res.success) {
      setFeedback({ text: res.message, isError: true, errorCode: res.errorCode });
    }
  };

  const handleRequestAccess = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!organization.trim()) {
      setFeedback({
        text: 'Enter your terminal, transport co-op, or LGU office name.',
        isError: true,
      });
      return;
    }
    setBusy(true);
    setFeedback(null);
    const res = await submitPortalAccessRequest({
      requestedRole: selectedRole,
      organization,
      assignedTerminalId,
      notes,
      applicantName,
    });
    setBusy(false);
    setFeedback({ text: res.message, isError: !res.success });
  };

  const isUnauthorizedDomainError =
    feedback?.errorCode === 'auth/unauthorized-domain' ||
    Boolean(feedback?.text.toLowerCase().includes('authorized domains'));

  return (
    <div className="max-w-2xl mx-auto py-2 sm:py-6 space-y-5">
      {/* Top Return Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => navigateTo('/')}
          className="min-h-[44px] px-3.5 py-2 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition"
        >
          <ArrowLeft className="w-4 h-4 shrink-0" />
          <span>Back to Live Commuter Feed</span>
        </button>

        {firebaseUser && (
          <button
            type="button"
            onClick={signOut}
            className="min-h-[44px] px-3.5 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition"
          >
            <LogOut className="w-4 h-4 shrink-0" />
            <span>Sign Out</span>
          </button>
        )}
      </div>

      {/* Portal Header Card */}
      <div className="bg-white rounded-3xl border border-slate-200 shadow-lg overflow-hidden">
        <div className="bg-gradient-to-r from-[#0A5A70] via-[#1597B3] to-[#0A5A70] text-white p-5 sm:p-6 space-y-2">
          <div className="flex items-center gap-2 text-[11px] font-black uppercase tracking-wider text-[#19D3A2]">
            <ShieldCheck className="w-4 h-4 shrink-0" />
            <span>Restricted Operations &amp; LGU Access</span>
          </div>
          <h1 className="text-xl sm:text-2xl lg:text-3xl font-black tracking-tight break-words">
            FullOMeter Partner &amp; Operator Portal
          </h1>
          <p className="text-xs text-cyan-100 leading-relaxed">
            Authenticated portal for Bauan &amp; Batangas City Terminal Dispatchers, Co-op Admins,
            City LGU Analysts, and System Admins.
          </p>
        </div>

        <div className="p-5 sm:p-6 space-y-5">
          {/* Role Target Selector */}
          <div className="space-y-2">
            <label className="text-[11px] font-black uppercase tracking-wider text-slate-500">
              1. Select Operational Portal
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {RESTRICTED_ROLES.map((role) => {
                const m = ROLE_ACCOUNTS_META[role];
                const isSelected = selectedRole === role;
                return (
                  <button
                    key={role}
                    type="button"
                    onClick={() => {
                      setSelectedRole(role);
                      setAuthTab(role === 'Dispatcher' ? 'phone_otp' : 'google_email');
                      setFeedback(null);
                    }}
                    className={`min-h-[48px] px-3 py-2.5 rounded-xl border text-xs font-extrabold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                      isSelected
                        ? 'bg-[#0A5A70] text-white border-[#0A5A70] shadow-xs'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-[#EAF6F8]'
                    }`}
                  >
                    {ROLE_ICON[role]}
                    <span>{m.shortLabel}</span>
                  </button>
                );
              })}
            </div>
            <p className="text-xs text-slate-600 bg-[#EAF6F8] border border-cyan-200 rounded-xl px-3.5 py-2.5">
              <strong className="text-[#0A5A70]">{meta.portalName}:</strong> {meta.description}
            </p>
          </div>

          {/* Case A: User Already Approved for Selected Role */}
          {hasApprovedAccess ? (
            <div className="p-5 rounded-2xl bg-emerald-50 border border-emerald-200 space-y-3">
              <div className="flex items-center gap-2 text-emerald-900">
                <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                <div>
                  <p className="font-black text-sm">Verified Access Ready</p>
                  <p className="text-xs text-emerald-800">
                    Signed in as {authSession?.fullName} ({meta.shortLabel})
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  switchRole(selectedRole);
                  navigateTo('/');
                }}
                className="w-full min-h-[46px] px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs sm:text-sm cursor-pointer transition"
              >
                Enter {meta.portalName}
              </button>
            </div>
          ) : !firebaseUser ? (
            /* Case B: Not Signed In Yet */
            <div className="space-y-4">
              {selectedRole === 'Dispatcher' && (
                <div className="grid grid-cols-2 gap-1.5 bg-slate-100 p-1 rounded-xl">
                  <button
                    type="button"
                    onClick={() => setAuthTab('phone_otp')}
                    className={`min-h-[40px] rounded-lg text-xs font-extrabold transition cursor-pointer ${
                      authTab === 'phone_otp' ? 'bg-white text-[#0A5A70] shadow-xs' : 'text-slate-600'
                    }`}
                  >
                    Phone OTP (Dispatcher)
                  </button>
                  <button
                    type="button"
                    onClick={() => setAuthTab('google_email')}
                    className={`min-h-[40px] rounded-lg text-xs font-extrabold transition cursor-pointer ${
                      authTab === 'google_email' ? 'bg-white text-[#0A5A70] shadow-xs' : 'text-slate-600'
                    }`}
                  >
                    Google / Email
                  </button>
                </div>
              )}

              {authTab === 'phone_otp' && selectedRole === 'Dispatcher' ? (
                <div className="space-y-3 p-4 rounded-2xl bg-slate-50 border border-slate-200">
                  <p className="text-xs font-bold text-slate-700">
                    Dispatcher SMS Verification (Philippine Mobile Number)
                  </p>
                  {!otpConfirmation ? (
                    <form onSubmit={handleSendOtp} className="space-y-3">
                      <div className="relative">
                        <Phone className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          type="tel"
                          required
                          value={phoneNumber}
                          onChange={(e) => setPhoneNumber(e.target.value)}
                          placeholder="+639171234567 or 09171234567"
                          className="w-full pl-9 pr-3 py-2.5 min-h-[44px] rounded-xl bg-white border border-slate-300 text-xs font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1597B3]"
                        />
                      </div>
                      <button
                        type="submit"
                        disabled={busy}
                        className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#0A5A70] hover:bg-[#08485a] text-white font-black text-xs cursor-pointer transition flex items-center justify-center gap-2 disabled:opacity-60"
                      >
                        {busy && <Loader2 className="w-4 h-4 animate-spin" />}
                        <span>Send SMS OTP</span>
                      </button>
                    </form>
                  ) : (
                    <form onSubmit={handleVerifyOtp} className="space-y-3">
                      <input
                        type="text"
                        required
                        value={applicantName}
                        onChange={(e) => setApplicantName(e.target.value)}
                        placeholder="Dispatcher Full Name"
                        className="w-full px-3 py-2.5 min-h-[44px] rounded-xl bg-white border border-slate-300 text-xs font-semibold text-slate-900"
                      />
                      <input
                        type="text"
                        required
                        inputMode="numeric"
                        maxLength={6}
                        value={otpCode}
                        onChange={(e) => setOtpCode(e.target.value)}
                        placeholder="Enter 6-digit SMS code"
                        className="w-full px-3 py-2.5 min-h-[44px] rounded-xl bg-white border border-slate-300 text-sm font-mono font-black tracking-widest text-center text-slate-900"
                      />
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setOtpConfirmation(null);
                            setOtpCode('');
                          }}
                          className="w-1/3 min-h-[44px] rounded-xl border border-slate-300 text-xs font-bold text-slate-700 cursor-pointer"
                        >
                          Change No.
                        </button>
                        <button
                          type="submit"
                          disabled={busy}
                          className="w-2/3 min-h-[44px] rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black cursor-pointer disabled:opacity-60"
                        >
                          {busy ? 'Verifying...' : 'Verify OTP & Sign In'}
                        </button>
                      </div>
                    </form>
                  )}
                  <div id="dispatcher-recaptcha-container" />
                </div>
              ) : (
                <div className="space-y-4">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={async () => {
                      setBusy(true);
                      setFeedback(null);
                      const res = await signInWithGoogle(selectedRole);
                      setBusy(false);
                      if (!res.success || res.pendingApproval) {
                        setFeedback({
                          text: res.message,
                          isError: !res.success,
                          errorCode: res.errorCode,
                        });
                      }
                    }}
                    className="w-full min-h-[46px] px-4 py-2.5 rounded-xl bg-white hover:bg-slate-50 border-2 border-slate-200 text-slate-900 font-extrabold text-xs sm:text-sm flex items-center justify-center gap-2 cursor-pointer transition"
                  >
                    {busy && <Loader2 className="w-4 h-4 animate-spin text-[#0A5A70]" />}
                    <span>Continue with Google Workspace / Personal</span>
                  </button>

                  <form onSubmit={handleEmailSignIn} className="space-y-3 p-4 rounded-2xl bg-slate-50 border border-slate-200">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div className="relative">
                        <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          type="email"
                          required
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="Staff email address"
                          className="w-full pl-9 pr-3 py-2.5 min-h-[44px] rounded-xl bg-white border border-slate-300 text-xs font-semibold text-slate-900"
                        />
                      </div>
                      <div className="relative">
                        <KeyRound className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          type="password"
                          required
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder="Password"
                          className="w-full pl-9 pr-3 py-2.5 min-h-[44px] rounded-xl bg-white border border-slate-300 text-xs font-semibold text-slate-900"
                        />
                      </div>
                    </div>
                    <button
                      type="submit"
                      disabled={busy}
                      className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#0A5A70] hover:bg-[#08485a] text-white font-black text-xs cursor-pointer transition disabled:opacity-60"
                    >
                      Sign In with Staff Email
                    </button>
                  </form>
                </div>
              )}
            </div>
          ) : portalAccessRequest?.status === 'pending' ? (
            /* Case C: Signed In + Pending Admin Approval */
            <div className="p-5 rounded-2xl bg-amber-50 border border-amber-300 space-y-3">
              <div className="flex items-start gap-3">
                <Clock className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <p className="font-black text-sm text-amber-950">Access Pending Approval</p>
                  <p className="text-xs text-amber-900 leading-relaxed">
                    Your request for{' '}
                    <strong>{ROLE_ACCOUNTS_META[portalAccessRequest.requestedRole].portalName}</strong>{' '}
                    ({portalAccessRequest.organization}) has been submitted and is awaiting System Admin verification.
                  </p>
                  <p className="text-[11px] text-amber-800">
                    Signed in as {authSession?.fullName} · Assigned Terminal:{' '}
                    {terminals.find((t) => t.terminal_id === portalAccessRequest.assignedTerminalId)?.name ||
                      portalAccessRequest.assignedTerminalId}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => navigateTo('/')}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-white hover:bg-amber-100 text-amber-950 border border-amber-300 text-xs font-extrabold cursor-pointer transition"
              >
                Return to Commuter View While Waiting
              </button>
            </div>
          ) : (
            /* Case D: Signed In as Verified Commuter -> Request Operator Role Access */
            <form onSubmit={handleRequestAccess} className="space-y-3.5 p-4 rounded-2xl bg-slate-50 border border-slate-200">
              <div className="space-y-1">
                <p className="font-black text-sm text-[#0A5A70]">
                  {portalAccessRequest?.status === 'rejected'
                    ? 'Previous Request Declined — Re-submit Staff Verification'
                    : `Request ${meta.shortLabel} Portal Approval`}
                </p>
                <p className="text-xs text-slate-600">
                  Signed in as <strong>{authSession?.fullName}</strong>. For security, elevated terminal, co-op, and LGU portals require admin approval.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Full Name
                  </label>
                  <input
                    type="text"
                    required
                    value={applicantName}
                    onChange={(e) => setApplicantName(e.target.value)}
                    placeholder="Your full name"
                    className="w-full px-3 py-2.5 min-h-[44px] rounded-xl bg-white border border-slate-300 text-xs font-semibold text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Assigned Terminal
                  </label>
                  <select
                    value={assignedTerminalId}
                    onChange={(e) => setAssignedTerminalId(e.target.value)}
                    className="w-full px-3 py-2.5 min-h-[44px] rounded-xl bg-white border border-slate-300 text-xs font-semibold text-slate-900"
                  >
                    {terminals.map((t) => (
                      <option key={t.terminal_id} value={t.terminal_id}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Cooperative, Terminal, or LGU Office
                </label>
                <input
                  type="text"
                  required
                  value={organization}
                  onChange={(e) => setOrganization(e.target.value)}
                  placeholder="e.g. BABATJODAI / Bauan Municipal Terminal / Batangas City CPDO"
                  className="w-full px-3 py-2.5 min-h-[44px] rounded-xl bg-white border border-slate-300 text-xs font-semibold text-slate-900"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Badge / ID Note (Optional)
                </label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="e.g. BPI Bauan morning shift dispatcher"
                  className="w-full px-3 py-2.5 min-h-[44px] rounded-xl bg-white border border-slate-300 text-xs font-semibold text-slate-900"
                />
              </div>

              <button
                type="submit"
                disabled={busy}
                className="w-full min-h-[46px] px-4 py-2.5 rounded-xl bg-[#0A5A70] hover:bg-[#08485a] text-white font-black text-xs sm:text-sm inline-flex items-center justify-center gap-2 cursor-pointer transition disabled:opacity-60"
              >
                {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                <span>Submit {meta.shortLabel} Access Request</span>
              </button>
            </form>
          )}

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
                      Copy this domain into Firebase Authorized domains, or launch any role in Demo Mode below:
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

          {/* One-Click Demo Role Sign-In Fallback */}
          {!hasApprovedAccess && (
            <div className="p-4 rounded-2xl bg-[#EAF6F8] border border-[#1597B3]/30 space-y-2.5">
              <div>
                <h3 className="text-xs font-black text-[#0A5A70] flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-[#1597B3] shrink-0" />
                  <span>Continue in Demo Mode (No Firebase Required)</span>
                </h3>
                <p className="text-[11px] text-slate-600 mt-0.5">
                  One-click local sign-in for live demos and testing on any domain.
                </p>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => quickDemoSignIn('Commuter')}
                  className="min-h-[44px] px-3 py-2 rounded-xl bg-white hover:bg-cyan-50 border border-cyan-200 text-xs font-extrabold text-slate-800 flex items-center justify-center gap-1.5 cursor-pointer transition"
                >
                  <UserIcon className="w-3.5 h-3.5 text-[#0A5A70] shrink-0" />
                  <span>Commuter</span>
                </button>
                <button
                  type="button"
                  onClick={() => quickDemoSignIn('Dispatcher')}
                  className="min-h-[44px] px-3 py-2 rounded-xl bg-white hover:bg-cyan-50 border border-cyan-200 text-xs font-extrabold text-slate-800 flex items-center justify-center gap-1.5 cursor-pointer transition"
                >
                  <ClipboardCheck className="w-3.5 h-3.5 text-[#0A5A70] shrink-0" />
                  <span>Dispatcher</span>
                </button>
                <button
                  type="button"
                  onClick={() => quickDemoSignIn('Coop_Admin')}
                  className="min-h-[44px] px-3 py-2 rounded-xl bg-white hover:bg-cyan-50 border border-cyan-200 text-xs font-extrabold text-slate-800 flex items-center justify-center gap-1.5 cursor-pointer transition"
                >
                  <Building2 className="w-3.5 h-3.5 text-[#0A5A70] shrink-0" />
                  <span>Co-op Operator</span>
                </button>
                <button
                  type="button"
                  onClick={() => quickDemoSignIn('LGU_Analyst')}
                  className="min-h-[44px] px-3 py-2 rounded-xl bg-white hover:bg-cyan-50 border border-cyan-200 text-xs font-extrabold text-slate-800 flex items-center justify-center gap-1.5 cursor-pointer transition"
                >
                  <BarChart3 className="w-3.5 h-3.5 text-[#0A5A70] shrink-0" />
                  <span>City LGU Analytics</span>
                </button>
                <button
                  type="button"
                  onClick={() => quickDemoSignIn('System_Admin')}
                  className="col-span-2 sm:col-span-2 min-h-[44px] px-3 py-2 rounded-xl bg-[#0A5A70] hover:bg-[#08485a] text-white text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer transition"
                >
                  <ShieldCheck className="w-3.5 h-3.5 text-[#19D3A2] shrink-0" />
                  <span>System Admin</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

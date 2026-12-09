import React, { useState, useRef, useEffect } from 'react';
import { useApp } from '../context/AppContext';
import { ROLE_ACCOUNTS_META, ROLE_ORDER } from '../data/roleAccounts';
import {
  MapPin,
  ChevronDown,
  LogIn,
  UserCheck,
  SlidersHorizontal,
  Sparkles,
  MoreVertical,
  Shield,
  X,
} from 'lucide-react';
import { PWAInstallButton } from './Common/PWAInstallButton';

export const Header: React.FC = () => {
  const {
    currentUser,
    authSession,
    pitchModeEnabled,
    setPitchModeEnabled,
    isAuthenticatedForRole,
    requestRoleSwitch,
    openLoginModal,
    openSettingsModal,
    selectedTerminalId,
    setSelectedTerminalId,
    terminals,
    navigateTo,
    currentPath,
    playChime,
  } = useApp();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const mobileMenuRef = useRef<HTMLDivElement | null>(null);

  // Only show role switcher in the top header when Pitch Mode is toggled ON OR when user is an approved non-commuter operator
  const showOperatorBar =
    pitchModeEnabled ||
    (Boolean(authSession && !authSession.isDemoMode && authSession.approvalStatus === 'approved') &&
      authSession?.approvedRole !== 'Commuter');

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const handleOutsideClick = (event: MouseEvent) => {
      if (mobileMenuRef.current && !mobileMenuRef.current.contains(event.target as Node)) {
        setMobileMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, [mobileMenuOpen]);

  return (
    <header className="sticky top-0 z-30 bg-[#0A5A70] text-white shadow-md border-b border-[#074455]">
      <div className="max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-8 py-1.5 sm:py-0">
        {/* Main Header Row */}
        <div className="flex items-center justify-between min-h-[50px] sm:h-16 gap-2">
          {/* Logo & Brand Title */}
          <button
            type="button"
            onClick={() => {
              navigateTo('/');
              setMobileMenuOpen(false);
            }}
            className="flex items-center gap-2 sm:gap-2.5 min-w-0 text-left cursor-pointer shrink"
          >
            <img
              src={`${import.meta.env.BASE_URL}favicon.ico`}
              alt="FullOMeter logo"
              width={40}
              height={40}
              className="h-9 w-9 sm:h-10 sm:w-10 object-contain rounded-xl shrink-0 shadow-sm ring-1 ring-white/20"
            />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="text-[15px] sm:text-lg font-black tracking-tight text-white truncate leading-tight">
                  FullOMeter
                </span>
                {pitchModeEnabled && (
                  <span className="hidden min-[400px]:inline-block px-1.5 py-0.5 rounded bg-[#19D3A2] text-[#0A5A70] text-[9px] font-black uppercase tracking-wider shrink-0">
                    Pitch
                  </span>
                )}
              </div>
              <p className="text-[10px] text-cyan-100/90 font-medium hidden md:block truncate">
                Bauan, Batangas ⇄ Batangas City Real-Time PUV Seat &amp; Queue Tracker
              </p>
            </div>
          </button>

          {/* Right Controls: Responsive Mobile (<640px) vs Tablet/Desktop (sm:+) */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0" ref={mobileMenuRef}>
            {currentPath === '/' && (
              <div className="relative min-w-0">
                <div className="flex items-center gap-1 px-2 sm:px-3 py-1.5 rounded-full bg-[#08485a] border border-[#1597B3]/50 text-xs text-white hover:bg-[#073f4f] transition min-h-[40px] max-w-[110px] min-[390px]:max-w-[136px] sm:max-w-[190px] md:max-w-[235px]">
                  <MapPin className="w-3.5 h-3.5 text-[#19D3A2] shrink-0" />
                  <select
                    aria-label="Select Terminal"
                    value={selectedTerminalId}
                    onChange={(e) => setSelectedTerminalId(e.target.value)}
                    className="bg-transparent text-[11px] sm:text-xs font-bold text-white focus:outline-none cursor-pointer pr-3.5 appearance-none truncate w-full min-w-0"
                  >
                    {terminals.map((t) => (
                      <option key={t.terminal_id} value={t.terminal_id} className="bg-[#0A5A70] text-white">
                        {t.name}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="w-3.5 h-3.5 text-cyan-200 pointer-events-none shrink-0 -ml-3" />
                </div>
              </div>
            )}

            {/* Profile / Sign-In Button: Compact icon on mobile (<640px), full pill on sm:+ */}
            {authSession ? (
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  openSettingsModal();
                }}
                aria-label="Open profile and account"
                className="min-w-[40px] min-h-[40px] px-2 sm:px-3 py-1.5 rounded-full bg-[#08485a] hover:bg-[#073f4f] border border-[#19D3A2]/50 text-xs font-bold text-white flex items-center justify-center gap-1.5 transition cursor-pointer shrink-0"
              >
                <UserCheck className="w-4 h-4 sm:w-3.5 sm:h-3.5 text-[#19D3A2] shrink-0" />
                <span className="hidden sm:inline max-w-[110px] md:max-w-[140px] truncate">
                  {authSession.fullName}
                </span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  openLoginModal('Commuter');
                }}
                aria-label="Sign In"
                className="min-w-[40px] min-h-[40px] px-2.5 sm:px-3 py-1.5 rounded-full bg-[#1597B3] hover:bg-[#117e96] text-xs font-extrabold text-white flex items-center justify-center gap-1.5 transition cursor-pointer whitespace-nowrap shadow-xs shrink-0"
              >
                <LogIn className="w-4 h-4 sm:w-3.5 sm:h-3.5 shrink-0" />
                <span className="hidden sm:inline">Sign In</span>
              </button>
            )}

            {/* Tablet / Desktop Secondary Controls */}
            <div className="hidden sm:flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={openSettingsModal}
                aria-label="Open settings and profile"
                className="min-w-[40px] min-h-[40px] rounded-full bg-[#08485a] hover:bg-[#073f4f] border border-[#1597B3]/40 text-cyan-100 hover:text-white flex items-center justify-center transition cursor-pointer shrink-0"
              >
                <SlidersHorizontal className="w-4 h-4" />
              </button>

              <PWAInstallButton variant="header" />
            </div>

            {/* Mobile (<640px) Compact Menu / More Trigger */}
            <div className="relative sm:hidden">
              <button
                type="button"
                onClick={() => setMobileMenuOpen((prev) => !prev)}
                aria-label={mobileMenuOpen ? 'Close menu' : 'More options'}
                aria-expanded={mobileMenuOpen}
                className="min-w-[40px] min-h-[40px] rounded-full bg-[#08485a] hover:bg-[#073f4f] border border-[#1597B3]/50 text-cyan-100 hover:text-white flex items-center justify-center transition cursor-pointer shrink-0"
              >
                {mobileMenuOpen ? <X className="w-4 h-4" /> : <MoreVertical className="w-4 h-4" />}
              </button>

              {/* Mobile More Menu Sheet */}
              {mobileMenuOpen && (
                <div className="absolute right-0 mt-2 w-72 max-w-[calc(100vw-2rem)] rounded-2xl bg-white text-[#1E293B] shadow-2xl border border-slate-200 p-3 space-y-2 z-50">
                  <div className="px-2 py-1 flex items-center justify-between border-b border-slate-100 pb-2">
                    <span className="text-[11px] font-black uppercase tracking-wider text-[#0A5A70]">
                      Quick Actions
                    </span>
                    {pitchModeEnabled && (
                      <span className="px-1.5 py-0.5 rounded bg-[#19D3A2]/25 text-[#0A5A70] text-[10px] font-black">
                        Pitch ON
                      </span>
                    )}
                  </div>

                  <PWAInstallButton
                    variant="menu-item"
                    onActionComplete={() => setMobileMenuOpen(false)}
                  />

                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      openSettingsModal();
                    }}
                    className="w-full flex items-center gap-2.5 px-3.5 py-2.5 min-h-[44px] rounded-xl bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-bold transition cursor-pointer"
                  >
                    <SlidersHorizontal className="w-4 h-4 text-[#0A5A70] shrink-0" />
                    <span>Profile &amp; Settings</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      playChime('click');
                      setMobileMenuOpen(false);
                      navigateTo('/portal/login');
                    }}
                    className="w-full flex items-center gap-2.5 px-3.5 py-2.5 min-h-[44px] rounded-xl bg-[#EAF6F8] hover:bg-cyan-100/70 text-[#0A5A70] text-xs font-bold transition cursor-pointer"
                  >
                    <Shield className="w-4 h-4 text-[#1597B3] shrink-0" />
                    <span>Operator &amp; LGU Portal</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      playChime('click');
                      setPitchModeEnabled(!pitchModeEnabled);
                    }}
                    className="w-full flex items-center justify-between px-3.5 py-2.5 min-h-[44px] rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 transition cursor-pointer"
                  >
                    <span className="flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-[#1597B3] shrink-0" />
                      <span>Demo / Pitch Mode</span>
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold ${
                        pitchModeEnabled
                          ? 'bg-[#19D3A2] text-[#0A5A70]'
                          : 'bg-slate-100 text-slate-500'
                      }`}
                    >
                      {pitchModeEnabled ? 'ON' : 'OFF'}
                    </span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Row 2: Role / View Switcher Bar (Pitch Mode or Approved Operator) */}
        {showOperatorBar && currentPath === '/' && (
          <div className="border-t border-[#1597B3]/30 py-2 text-xs">
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pr-4">
              {pitchModeEnabled ? (
                <>
                  <span className="inline-flex items-center gap-1 text-[10px] font-black uppercase tracking-wider text-[#19D3A2] shrink-0 mr-1">
                    <Sparkles className="w-3 h-3" />
                    Pitch Mode:
                  </span>
                  {ROLE_ORDER.map((role) => {
                    const isActive = currentUser.role === role;
                    return (
                      <button
                        key={role}
                        type="button"
                        onClick={() => requestRoleSwitch(role)}
                        className={`px-3 py-1.5 min-h-[36px] rounded-lg font-bold whitespace-nowrap shrink-0 transition cursor-pointer ${
                          isActive
                            ? 'bg-[#19D3A2] text-[#0A5A70] shadow-xs'
                            : 'bg-[#08485a] text-cyan-100 hover:text-white'
                        }`}
                      >
                        {ROLE_ACCOUNTS_META[role].shortLabel}
                      </button>
                    );
                  })}
                </>
              ) : (
                authSession &&
                authSession.approvedRole !== 'Commuter' &&
                isAuthenticatedForRole(authSession.approvedRole) && (
                  <>
                    <button
                      type="button"
                      onClick={() => requestRoleSwitch('Commuter')}
                      className={`px-3 py-1.5 min-h-[36px] rounded-lg font-bold whitespace-nowrap shrink-0 transition cursor-pointer ${
                        currentUser.role === 'Commuter'
                          ? 'bg-[#1597B3] text-white'
                          : 'bg-[#08485a] text-cyan-100 hover:text-white'
                      }`}
                    >
                      Commuter View
                    </button>
                    <button
                      type="button"
                      onClick={() => requestRoleSwitch(authSession.approvedRole)}
                      className={`px-3 py-1.5 min-h-[36px] rounded-lg font-bold whitespace-nowrap shrink-0 transition cursor-pointer ${
                        currentUser.role === authSession.approvedRole
                          ? 'bg-[#19D3A2] text-[#0A5A70]'
                          : 'bg-[#08485a] text-cyan-100 hover:text-white'
                      }`}
                    >
                      {ROLE_ACCOUNTS_META[authSession.approvedRole].portalName}
                    </button>
                  </>
                )
              )}
            </div>
          </div>
        )}
      </div>
    </header>
  );
};

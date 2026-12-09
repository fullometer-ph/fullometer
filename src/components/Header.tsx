import React from 'react';
import { useApp } from '../context/AppContext';
import { ROLE_ACCOUNTS_META, ROLE_ORDER } from '../data/roleAccounts';
import {
  MapPin,
  ChevronDown,
  LogIn,
  UserCheck,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react';
import { PWAInstallButton } from './Common/PWAInstallButton';

export const Header: React.FC = () => {
  const {
    currentUser,
    authSession,
    pitchModeEnabled,
    isAuthenticatedForRole,
    requestRoleSwitch,
    openLoginModal,
    openSettingsModal,
    selectedTerminalId,
    setSelectedTerminalId,
    terminals,
    navigateTo,
    currentPath,
  } = useApp();

  // Only show role switcher in the top header when Pitch Mode is toggled ON OR when user is an approved non-commuter operator
  const showOperatorBar =
    pitchModeEnabled ||
    (Boolean(authSession && !authSession.isDemoMode && authSession.approvalStatus === 'approved') &&
      authSession?.approvedRole !== 'Commuter');

  return (
    <header className="sticky top-0 z-30 bg-gradient-to-r from-[#0A5A70] via-[#0E7490] to-[#0A5A70] text-white shadow-sm border-b border-cyan-950/30">
      <div className="max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-8">
        {/* Main Compact Header Row */}
        <div className="flex items-center justify-between h-14 sm:h-16 gap-2">
          {/* Logo & Brand Title */}
          <button
            type="button"
            onClick={() => navigateTo('/')}
            className="flex items-center gap-2.5 min-w-0 text-left cursor-pointer group"
          >
            <img
              src={`${import.meta.env.BASE_URL}favicon.ico`}
              alt="FullOMeter logo"
              className="h-9 w-9 object-contain rounded-xl shrink-0 shadow-xs ring-1 ring-white/25 group-hover:scale-[1.03] transition-transform"
            />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="text-base sm:text-lg font-black tracking-tight text-white truncate leading-tight">
                  FullOMeter
                </span>
                <span className="hidden md:inline-flex px-1.5 py-0.5 rounded-md bg-white/15 text-[10px] font-bold text-cyan-50 tracking-wide">
                  PunoMeter
                </span>
                {pitchModeEnabled && (
                  <span className="px-1.5 py-0.5 rounded bg-[#19D3A2] text-[#0A5A70] text-[9px] font-black uppercase tracking-wider shrink-0">
                    Pitch
                  </span>
                )}
              </div>
              <p className="text-[11px] text-cyan-100/85 font-medium hidden sm:block truncate">
                Bauan – San Pascual – Batangas City Real-Time Seat Tracker
              </p>
            </div>
          </button>

          {/* Right Controls: Terminal Selector, Sign In / Profile Settings, Install */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {currentPath === '/' && (
              <div className="relative">
                <div className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-full bg-white/10 hover:bg-white/15 border border-white/20 text-xs text-white transition min-h-[40px] max-w-[144px] sm:max-w-[230px]">
                  <MapPin className="w-3.5 h-3.5 text-[#19D3A2] shrink-0" />
                  <select
                    aria-label="Select Terminal"
                    value={selectedTerminalId}
                    onChange={(e) => setSelectedTerminalId(e.target.value)}
                    className="bg-transparent text-[11px] sm:text-xs font-bold text-white focus:outline-none cursor-pointer pr-4 appearance-none truncate w-full"
                  >
                    {terminals.map((t) => (
                      <option key={t.terminal_id} value={t.terminal_id} className="bg-[#0A5A70] text-white">
                        {t.name}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="w-3.5 h-3.5 text-cyan-100 pointer-events-none shrink-0 -ml-3.5" />
                </div>
              </div>
            )}

            {authSession ? (
              <button
                type="button"
                onClick={openSettingsModal}
                className="min-h-[40px] px-2.5 sm:px-3.5 py-1.5 rounded-full bg-white/12 hover:bg-white/20 border border-[#19D3A2]/60 text-xs font-bold text-white flex items-center gap-1.5 transition cursor-pointer shrink-0"
              >
                <UserCheck className="w-3.5 h-3.5 text-[#19D3A2] shrink-0" />
                <span className="hidden sm:inline max-w-[120px] truncate">{authSession.fullName}</span>
                <span className="sm:hidden">Profile</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => openLoginModal('Commuter')}
                className="min-h-[40px] px-3 sm:px-3.5 py-1.5 rounded-full bg-[#19D3A2] hover:bg-[#14bd90] text-xs font-black text-[#084454] flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap shadow-xs shrink-0"
              >
                <LogIn className="w-3.5 h-3.5 shrink-0" />
                <span>Sign In</span>
              </button>
            )}

            <button
              type="button"
              onClick={openSettingsModal}
              aria-label="Open settings and profile"
              className="min-w-[40px] min-h-[40px] rounded-full bg-white/10 hover:bg-white/20 border border-white/20 text-cyan-50 hover:text-white flex items-center justify-center transition cursor-pointer shrink-0"
            >
              <SlidersHorizontal className="w-4 h-4" />
            </button>

            <PWAInstallButton />
          </div>
        </div>

        {/* Restricted Role Switcher Bar — ONLY visible when Pitch Mode is enabled OR user holds an approved staff role */}
        {showOperatorBar && currentPath === '/' && (
          <div className="border-t border-white/15 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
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
                        className={`px-2.5 py-1.5 min-h-[36px] rounded-lg font-bold whitespace-nowrap transition cursor-pointer ${
                          isActive
                            ? 'bg-[#19D3A2] text-[#0A5A70] shadow-xs'
                            : 'bg-white/10 text-cyan-50 hover:bg-white/20'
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
                      className={`px-3 py-1.5 min-h-[36px] rounded-lg font-bold transition cursor-pointer ${
                        currentUser.role === 'Commuter'
                          ? 'bg-white text-[#0A5A70]'
                          : 'bg-white/10 text-cyan-50 hover:bg-white/20'
                      }`}
                    >
                      Commuter View
                    </button>
                    <button
                      type="button"
                      onClick={() => requestRoleSwitch(authSession.approvedRole)}
                      className={`px-3 py-1.5 min-h-[36px] rounded-lg font-bold transition cursor-pointer ${
                        currentUser.role === authSession.approvedRole
                          ? 'bg-[#19D3A2] text-[#0A5A70]'
                          : 'bg-white/10 text-cyan-50 hover:bg-white/20'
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

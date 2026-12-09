import React from 'react';
import { useApp } from '../context/AppContext';
import { UserRole } from '../types';
import { ROLE_ACCOUNTS_META, ROLE_ORDER } from '../data/roleAccounts';
import {
  MapPin,
  ChevronDown,
  Radio,
  Shield,
  LogIn,
  LogOut,
  UserCheck,
  Lock,
  Unlock,
} from 'lucide-react';
import { PWAInstallButton } from './Common/PWAInstallButton';

export const Header: React.FC = () => {
  const {
    currentUser,
    authSession,
    devBypassEnabled,
    isAuthenticatedForRole,
    requestRoleSwitch,
    openLoginModal,
    signOut,
    selectedTerminalId,
    setSelectedTerminalId,
    terminals,
    distanceToTerminalMeters,
    isInsideTerminalGeofence,
  } = useApp();

  const primaryMobileRoles: UserRole[] = ['Commuter', 'Dispatcher', 'Coop_Admin'];
  const isMoreRoleActive =
    currentUser.role === 'LGU_Analyst' || currentUser.role === 'System_Admin';

  return (
    <header className="sticky top-0 z-30 bg-cyan-700 text-white shadow-md border-b border-cyan-800/80">
      <div className="max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-8 py-2 sm:py-0">
        {/* Row 1: Brand Lockup + Desktop Location & Account Controls */}
        <div className="flex items-center justify-between min-h-[48px] sm:h-16 gap-2">
          {/* Logo & Brand Title */}
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            <img
              src="/favicon.ico"
              alt="FullOMeter logo"
              className="h-9 w-9 sm:h-10 sm:w-10 object-contain rounded-xl shrink-0 shadow-sm ring-1 ring-white/20"
            />

            <div className="min-w-0">
              <h1 className="text-base sm:text-lg font-black tracking-tight text-white truncate leading-tight">
                FullOMeter
              </h1>
              <p className="text-[10px] text-cyan-100 font-medium hidden sm:block truncate">
                Bauan, Batangas ⇄ Batangas City Real-Time Fleet &amp; Queue Tracker
              </p>
            </div>
          </div>

          {/* Right Controls: Terminal Selector (Desktop), Auth/Role Trigger, PWA Install */}
          <div className="flex items-center gap-2 shrink-0">
            {/* Desktop/Tablet Location Selector */}
            <div className="hidden md:block relative">
              <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-cyan-800/80 border border-cyan-600/70 text-xs text-white hover:bg-cyan-800 transition shadow-inner min-h-[40px]">
                <MapPin className="w-3.5 h-3.5 text-cyan-200 shrink-0" />
                <select
                  aria-label="Select Terminal"
                  value={selectedTerminalId}
                  onChange={(e) => setSelectedTerminalId(e.target.value)}
                  className="bg-transparent text-xs font-semibold text-white focus:outline-none cursor-pointer pr-1 appearance-none max-w-[200px] truncate"
                >
                  {terminals.map((t) => (
                    <option key={t.terminal_id} value={t.terminal_id} className="bg-cyan-900 text-white">
                      {t.name}
                    </option>
                  ))}
                </select>
                <ChevronDown className="w-3.5 h-3.5 text-cyan-200 pointer-events-none shrink-0" />
              </div>
            </div>

            {/* Desktop Session Pill / Sign In Trigger */}
            {authSession ? (
              <div className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-cyan-900/80 border border-cyan-500/50 text-xs shadow-inner">
                <UserCheck className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
                <span className="font-bold text-white max-w-[130px] truncate">
                  {authSession.fullName}
                </span>
                <span className="px-1.5 py-0.5 rounded bg-cyan-600 text-[10px] font-black text-white whitespace-nowrap">
                  {ROLE_ACCOUNTS_META[authSession.role].shortLabel}
                </span>
                {authSession.isDemoMode && (
                  <span className="hidden lg:inline-block px-1.5 py-0.5 rounded bg-amber-400 text-slate-950 text-[9px] font-black uppercase whitespace-nowrap">
                    Demo Mode
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => openLoginModal(currentUser.role)}
                  className="px-2 py-1 rounded-lg bg-cyan-700 hover:bg-cyan-600 text-[11px] font-bold text-cyan-50 transition cursor-pointer whitespace-nowrap min-h-[30px]"
                >
                  Switch
                </button>
                <button
                  type="button"
                  onClick={signOut}
                  title="Sign Out"
                  className="px-2 py-1 rounded-lg bg-cyan-950/70 hover:bg-rose-600 text-[11px] font-bold text-cyan-100 hover:text-white transition cursor-pointer flex items-center gap-1 whitespace-nowrap min-h-[30px]"
                >
                  <LogOut className="w-3 h-3 shrink-0" />
                  <span className="hidden xl:inline">Sign Out</span>
                </button>
              </div>
            ) : (
              <div className="hidden sm:flex items-center gap-1.5">
                {devBypassEnabled && (
                  <span className="px-2 py-1 rounded-full bg-emerald-500/20 border border-emerald-300/50 text-emerald-100 text-[10px] font-black uppercase flex items-center gap-1 whitespace-nowrap">
                    <Unlock className="w-3 h-3" />
                    Dev Bypass
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => openLoginModal(currentUser.role)}
                  className="px-3 py-2 min-h-[40px] rounded-full bg-cyan-950/60 hover:bg-cyan-900 border border-cyan-400/50 text-xs font-extrabold text-white flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap shadow-xs"
                >
                  <LogIn className="w-3.5 h-3.5 text-cyan-200 shrink-0" />
                  <span>Sign In / Switch Role</span>
                </button>
              </div>
            )}

            {/* Mobile Top Compact Sign-In / Switch Role Button */}
            <button
              type="button"
              onClick={() => openLoginModal(currentUser.role)}
              className="sm:hidden px-2.5 py-1.5 min-h-[40px] rounded-xl bg-cyan-900/75 hover:bg-cyan-950 border border-cyan-500/50 text-[11px] font-extrabold text-white flex items-center gap-1 transition cursor-pointer whitespace-nowrap shrink-0"
            >
              <LogIn className="w-3.5 h-3.5 text-cyan-200 shrink-0" />
              <span>{authSession ? 'Switch' : 'Sign In'}</span>
            </button>

            <PWAInstallButton />
          </div>
        </div>

        {/* Mobile/Small Tablet Row 2: Full-width Terminal Location Selector */}
        <div className="md:hidden pb-2 pt-0.5">
          <div className="relative flex items-center w-full px-3 rounded-xl bg-cyan-800/80 border border-cyan-600/70 text-xs text-white min-h-[44px] shadow-inner">
            <MapPin className="w-4 h-4 text-cyan-200 shrink-0 mr-2" />
            <select
              aria-label="Select Terminal Mobile"
              value={selectedTerminalId}
              onChange={(e) => setSelectedTerminalId(e.target.value)}
              className="w-full min-w-0 bg-transparent text-xs font-bold text-white focus:outline-none cursor-pointer pr-6 py-2 appearance-none truncate"
            >
              {terminals.map((t) => (
                <option key={t.terminal_id} value={t.terminal_id} className="bg-cyan-900 text-white">
                  {t.name}
                </option>
              ))}
            </select>
            <ChevronDown className="w-4 h-4 text-cyan-200 pointer-events-none shrink-0 absolute right-3" />
          </div>
        </div>

        {/* Mobile Session Indicator Bar (Cleanly wrapped, zero clipping at 360px) */}
        <div className="sm:hidden pb-2 flex items-center justify-between gap-2 text-[11px]">
          {authSession ? (
            <>
              <div className="flex items-center gap-1.5 min-w-0">
                <UserCheck className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
                <span className="font-bold text-white truncate">{authSession.fullName}</span>
                <span className="px-1.5 py-0.5 rounded bg-cyan-950/70 border border-cyan-500/40 text-[9px] font-black text-cyan-100 shrink-0">
                  {ROLE_ACCOUNTS_META[authSession.role].shortLabel}
                </span>
                {authSession.isDemoMode && (
                  <span className="px-1.5 py-0.5 rounded bg-amber-400 text-slate-950 text-[9px] font-black uppercase shrink-0">
                    Demo
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={signOut}
                className="px-2.5 py-1 min-h-[34px] rounded-lg bg-cyan-950/70 hover:bg-rose-600 text-cyan-100 hover:text-white border border-cyan-500/40 font-bold text-[10px] flex items-center gap-1 shrink-0 cursor-pointer transition"
              >
                <LogOut className="w-3 h-3" />
                <span>Sign Out</span>
              </button>
            </>
          ) : (
            <>
              <div className="flex items-center gap-1.5 min-w-0 text-cyan-100">
                <span className="w-2 h-2 rounded-full bg-emerald-400 shrink-0" />
                <span className="truncate font-semibold">
                  {devBypassEnabled ? 'Dev Bypass Active' : 'Guest Commuter • Open Access'}
                </span>
              </div>
              <button
                type="button"
                onClick={() => openLoginModal('Commuter')}
                className="px-2.5 py-1 min-h-[34px] rounded-lg bg-cyan-800/80 hover:bg-cyan-600 text-white border border-cyan-500/40 font-bold text-[10px] shrink-0 cursor-pointer transition"
              >
                Commuter Sign In
              </button>
            </>
          )}
        </div>

        {/* Persona Role Switcher Bar */}
        <div className="border-t border-cyan-800/80 py-2">
          {/* Mobile (<640px): Evenly distributed segmented control + More Role Dropdown */}
          <div className="sm:hidden grid grid-cols-4 gap-1.5 bg-cyan-900/65 p-1 rounded-xl border border-cyan-600/40">
            {primaryMobileRoles.map((role) => {
              const isActive = currentUser.role === role;
              const isUnlocked = isAuthenticatedForRole(role);
              return (
                <button
                  key={role}
                  type="button"
                  onClick={() => requestRoleSwitch(role)}
                  className={`px-1.5 py-2 rounded-lg font-bold text-[11px] text-center transition-all cursor-pointer whitespace-nowrap truncate min-h-[40px] flex items-center justify-center gap-1 ${
                    isActive
                      ? 'bg-cyan-600 text-white shadow-sm ring-1 ring-cyan-300/60'
                      : 'text-cyan-100 hover:text-white hover:bg-cyan-800/70'
                  }`}
                >
                  {!isUnlocked && <Lock className="w-2.5 h-2.5 text-cyan-200/80 shrink-0" />}
                  <span className="truncate">{ROLE_ACCOUNTS_META[role].shortLabel}</span>
                </button>
              );
            })}

            {/* Compact Dropdown for Analytics / Admin */}
            <div className="relative">
              <select
                aria-label="Switch Analytics or Admin Role"
                value={isMoreRoleActive ? currentUser.role : ''}
                onChange={(e) => {
                  const val = e.target.value as UserRole;
                  if (val) requestRoleSwitch(val);
                }}
                className={`w-full h-full min-h-[40px] px-1.5 pr-5 rounded-lg font-bold text-[11px] text-center appearance-none cursor-pointer focus:outline-none transition-all ${
                  isMoreRoleActive
                    ? 'bg-cyan-600 text-white shadow-sm ring-1 ring-cyan-300/60'
                    : 'bg-cyan-800/60 text-cyan-100 hover:text-white'
                }`}
              >
                <option value="" disabled className="bg-cyan-900 text-cyan-200">
                  More...
                </option>
                <option value="LGU_Analyst" className="bg-cyan-900 text-white">
                  Analytics (LGU)
                </option>
                <option value="System_Admin" className="bg-cyan-900 text-white">
                  Admin (System)
                </option>
              </select>
              <ChevronDown
                className={`w-3 h-3 pointer-events-none absolute right-1.5 top-1/2 -translate-y-1/2 ${
                  isMoreRoleActive ? 'text-white' : 'text-cyan-200'
                }`}
              />
            </div>
          </div>

          {/* Tablet & Desktop (>=640px): Evenly distributed 5-role segmented control */}
          <div className="hidden sm:flex items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-1.5 flex-1 max-w-3xl bg-cyan-900/60 p-1 rounded-xl border border-cyan-600/40">
              {ROLE_ORDER.map((role) => {
                const isActive = currentUser.role === role;
                const isUnlocked = isAuthenticatedForRole(role);
                const conf = ROLE_ACCOUNTS_META[role];
                return (
                  <button
                    key={role}
                    type="button"
                    onClick={() => requestRoleSwitch(role)}
                    className={`flex-1 px-2.5 py-2 rounded-lg font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer whitespace-nowrap text-xs min-h-[38px] ${
                      isActive
                        ? 'bg-cyan-600 text-white shadow-md ring-1 ring-cyan-300/60'
                        : 'text-cyan-100 hover:text-white hover:bg-cyan-800/70'
                    }`}
                  >
                    {!isUnlocked && <Lock className="w-3 h-3 text-cyan-200/80 shrink-0" />}
                    <span className="hidden md:inline">{conf.portalName}</span>
                    <span className="md:hidden">{conf.shortLabel}</span>
                  </button>
                );
              })}
            </div>

            {/* Quick Geofence & Trust Indicator (Desktop) */}
            <div className="hidden lg:flex items-center gap-2 text-xs text-cyan-50 shrink-0">
              <span className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-cyan-800/80 border border-cyan-600/60 text-[11px] whitespace-nowrap">
                <Radio
                  className={`w-3 h-3 ${isInsideTerminalGeofence ? 'text-emerald-300 animate-pulse' : 'text-amber-300'}`}
                />
                <span>{isInsideTerminalGeofence ? 'Geofence Active (<200m)' : `${distanceToTerminalMeters}m away`}</span>
              </span>

              <span className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-cyan-800/80 border border-cyan-600/60 text-[11px] whitespace-nowrap">
                <Shield className="w-3 h-3 text-cyan-200" />
                <span>Trust: {currentUser.trust_score.toFixed(1)}</span>
              </span>
            </div>
          </div>
        </div>
      </div>
    </header>
  );
};


import React, { useState, useRef, useEffect } from 'react';
import { useApp } from '../context/AppContext';
import { ROLE_ACCOUNTS_META, ROLE_ORDER } from '../data/roleAccounts';
import { getCommuterCopy } from '../utils/i18n';
import {
  MapPin,
  ChevronDown,
  LogIn,
  UserCheck,
  SlidersHorizontal,
  MoreVertical,
  Shield,
  X,
  Users,
  Lock,
  Check,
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
    language,
    setLanguage,
    playChime,
  } = useApp();

  const t = getCommuterCopy(language);
  const [roleMenuOpen, setRoleMenuOpen] = useState(false);
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const headerMenusRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!roleMenuOpen && !moreMenuOpen) return;
    const handleOutsideClick = (event: MouseEvent) => {
      if (headerMenusRef.current && !headerMenusRef.current.contains(event.target as Node)) {
        setRoleMenuOpen(false);
        setMoreMenuOpen(false);
      }
    };
    const handleEsc = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setRoleMenuOpen(false);
        setMoreMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [roleMenuOpen, moreMenuOpen]);

  return (
    <header className="sticky top-0 z-30 bg-[#0A5A70] text-white border-b border-[#08485A]">
      <div className="max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-14 sm:h-16 gap-2">
          {/* Left: Brand Logo & Compact Terminal Selector */}
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <button
              type="button"
              onClick={() => {
                navigateTo('/');
                setRoleMenuOpen(false);
                setMoreMenuOpen(false);
              }}
              aria-label="FullOMeter home"
              className="flex items-center gap-2 min-w-0 text-left cursor-pointer shrink-0 min-h-[44px]"
            >
              <img
                src={`${import.meta.env.BASE_URL}favicon.ico`}
                alt="FullOMeter logo"
                width={36}
                height={36}
                className="h-8 w-8 sm:h-9 sm:w-9 object-contain rounded-xl shrink-0 ring-1 ring-white/20"
              />
              <span className="text-[15px] sm:text-lg font-bold tracking-tight text-white truncate">
                FullOMeter
              </span>
            </button>

            {currentPath === '/' && (
              <div className="relative min-w-0">
                <div className="flex items-center gap-1 px-2.5 sm:px-3 rounded-xl bg-[#08485A] border border-white/15 text-white hover:bg-[#073E4E] transition min-h-[40px] max-w-[125px] min-[400px]:max-w-[155px] sm:max-w-[220px]">
                  <MapPin className="w-3.5 h-3.5 text-[#19D3A2] shrink-0" aria-hidden="true" />
                  <select
                    aria-label="Current terminal"
                    value={selectedTerminalId}
                    onChange={(e) => setSelectedTerminalId(e.target.value)}
                    className="bg-transparent text-[13px] font-medium text-white focus:outline-none cursor-pointer pr-4 appearance-none truncate w-full min-w-0"
                  >
                    {terminals.map((term) => (
                      <option key={term.terminal_id} value={term.terminal_id} className="bg-[#0A5A70] text-white">
                        {term.name.replace(' Municipal Terminal', '').replace(' Central Terminal', ' Terminal')}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="w-3.5 h-3.5 text-white/75 pointer-events-none shrink-0 -ml-3.5" aria-hidden="true" />
                </div>
              </div>
            )}
          </div>

          {/* Right: EN | FIL toggle, Switch role menu, Account / More */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0" ref={headerMenusRef}>
            {/* EN | FIL Language Toggle */}
            <div
              role="group"
              aria-label="Language"
              className="inline-flex items-center rounded-xl bg-[#08485A] border border-white/15 p-0.5 shrink-0"
            >
              <button
                type="button"
                onClick={() => setLanguage('en')}
                aria-pressed={language === 'en'}
                className={`px-2 py-1 min-h-[34px] rounded-lg text-[12px] font-semibold transition cursor-pointer ${
                  language === 'en' ? 'bg-white text-[#0A5A70]' : 'text-white/85 hover:text-white'
                }`}
              >
                EN
              </button>
              <button
                type="button"
                onClick={() => setLanguage('fil')}
                aria-pressed={language === 'fil'}
                className={`px-2 py-1 min-h-[34px] rounded-lg text-[12px] font-semibold transition cursor-pointer ${
                  language === 'fil' ? 'bg-white text-[#0A5A70]' : 'text-white/85 hover:text-white'
                }`}
              >
                FIL
              </button>
            </div>

            {/* Switch Role Dropdown */}
            {currentPath === '/' && (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setRoleMenuOpen((o) => !o);
                    setMoreMenuOpen(false);
                  }}
                  aria-expanded={roleMenuOpen}
                  aria-haspopup="menu"
                  aria-label={t.switchRole}
                  className="min-h-[40px] px-2.5 sm:px-3 rounded-xl bg-[#08485A] hover:bg-[#073E4E] border border-white/15 text-[13px] font-medium text-white inline-flex items-center gap-1.5 transition cursor-pointer shrink-0"
                >
                  <Users className="w-4 h-4 text-[#19D3A2] shrink-0" aria-hidden="true" />
                  <span className="hidden md:inline">{t.switchRole}</span>
                  <span className="hidden lg:inline text-white/70">
                    ({ROLE_ACCOUNTS_META[currentUser.role].shortLabel})
                  </span>
                  <ChevronDown className="w-3.5 h-3.5 text-white/75 shrink-0 hidden sm:inline" aria-hidden="true" />
                </button>

                {roleMenuOpen && (
                  <div
                    role="menu"
                    aria-label="Portal roles"
                    className="absolute right-0 mt-2 w-64 max-w-[calc(100vw-2rem)] rounded-2xl bg-white text-[#0B3C4C] shadow-lg border border-[#E3EEF1] p-2 space-y-1 z-50"
                  >
                    <div className="px-2.5 py-1.5 text-[12px] font-semibold text-[#3F5F6B] border-b border-[#E3EEF1]">
                      {t.switchRole}
                    </div>
                    {ROLE_ORDER.map((role) => {
                      const isActive = currentUser.role === role;
                      const unlocked = isAuthenticatedForRole(role);
                      const meta = ROLE_ACCOUNTS_META[role];
                      return (
                        <button
                          key={role}
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setRoleMenuOpen(false);
                            requestRoleSwitch(role);
                          }}
                          className={`w-full min-h-[44px] px-3 py-2 rounded-xl text-left text-[13px] font-medium flex items-center justify-between gap-2 transition cursor-pointer ${
                            isActive
                              ? 'bg-[#EAF6F8] text-[#0A5A70] font-semibold'
                              : 'hover:bg-[#F6FAFB] text-[#0B3C4C]'
                          }`}
                        >
                          <span className="truncate">{meta.shortLabel}</span>
                          {isActive ? (
                            <Check className="w-4 h-4 text-[#0A5A70] shrink-0" aria-hidden="true" />
                          ) : !unlocked ? (
                            <Lock className="w-3.5 h-3.5 text-[#3F5F6B] shrink-0" aria-hidden="true" />
                          ) : null}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* Desktop Profile / Sign In & Install */}
            <div className="hidden sm:flex items-center gap-2 shrink-0">
              {authSession ? (
                <button
                  type="button"
                  onClick={() => openSettingsModal()}
                  aria-label="Open profile and account"
                  className="min-h-[40px] px-3 rounded-xl bg-[#08485A] hover:bg-[#073E4E] border border-white/15 text-[13px] font-medium text-white inline-flex items-center gap-1.5 transition cursor-pointer"
                >
                  <UserCheck className="w-4 h-4 text-[#19D3A2] shrink-0" aria-hidden="true" />
                  <span className="max-w-[110px] truncate">{authSession.fullName}</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => openLoginModal('Commuter')}
                  className="min-h-[40px] px-3 rounded-xl border border-white/30 hover:bg-white/10 text-[13px] font-medium text-white inline-flex items-center gap-1.5 transition cursor-pointer"
                >
                  <LogIn className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Sign In</span>
                </button>
              )}

              <button
                type="button"
                onClick={openSettingsModal}
                aria-label="Open settings"
                className="min-w-[40px] min-h-[40px] rounded-xl bg-[#08485A] hover:bg-[#073E4E] border border-white/15 text-white flex items-center justify-center transition cursor-pointer"
              >
                <SlidersHorizontal className="w-4 h-4" />
              </button>

              <PWAInstallButton variant="header" />
            </div>

            {/* Mobile More Menu */}
            <div className="relative sm:hidden">
              <button
                type="button"
                onClick={() => {
                  setMoreMenuOpen((prev) => !prev);
                  setRoleMenuOpen(false);
                }}
                aria-label={moreMenuOpen ? 'Close menu' : 'More options'}
                aria-expanded={moreMenuOpen}
                className="min-w-[44px] min-h-[44px] rounded-xl bg-[#08485A] hover:bg-[#073E4E] border border-white/15 text-white flex items-center justify-center transition cursor-pointer shrink-0"
              >
                {moreMenuOpen ? <X className="w-5 h-5" /> : <MoreVertical className="w-5 h-5" />}
              </button>

              {moreMenuOpen && (
                <div className="absolute right-0 mt-2 w-72 max-w-[calc(100vw-2rem)] rounded-2xl bg-white text-[#0B3C4C] shadow-lg border border-[#E3EEF1] p-3 space-y-2 z-50">
                  {authSession ? (
                    <button
                      type="button"
                      onClick={() => {
                        setMoreMenuOpen(false);
                        openSettingsModal();
                      }}
                      className="w-full flex items-center gap-2.5 px-3.5 py-2.5 min-h-[44px] rounded-xl bg-[#EAF6F8] text-[#0A5A70] text-[13px] font-semibold transition cursor-pointer"
                    >
                      <UserCheck className="w-4 h-4 shrink-0" />
                      <span className="truncate">{authSession.fullName}</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setMoreMenuOpen(false);
                        openLoginModal('Commuter');
                      }}
                      className="w-full flex items-center gap-2.5 px-3.5 py-2.5 min-h-[44px] rounded-xl border border-[#0A5A70] text-[#0A5A70] text-[13px] font-semibold transition cursor-pointer"
                    >
                      <LogIn className="w-4 h-4 shrink-0" />
                      <span>Sign In (Optional)</span>
                    </button>
                  )}

                  <PWAInstallButton
                    variant="menu-item"
                    onActionComplete={() => setMoreMenuOpen(false)}
                  />

                  <button
                    type="button"
                    onClick={() => {
                      setMoreMenuOpen(false);
                      openSettingsModal();
                    }}
                    className="w-full flex items-center gap-2.5 px-3.5 py-2.5 min-h-[44px] rounded-xl bg-[#F6FAFB] hover:bg-[#EAF6F8] text-[#0B3C4C] text-[13px] font-medium transition cursor-pointer"
                  >
                    <SlidersHorizontal className="w-4 h-4 text-[#0A5A70] shrink-0" />
                    <span>Profile &amp; Settings</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      playChime('click');
                      setMoreMenuOpen(false);
                      navigateTo('/portal/login');
                    }}
                    className="w-full flex items-center gap-2.5 px-3.5 py-2.5 min-h-[44px] rounded-xl bg-[#F6FAFB] hover:bg-[#EAF6F8] text-[#0B3C4C] text-[13px] font-medium transition cursor-pointer"
                  >
                    <Shield className="w-4 h-4 text-[#0A5A70] shrink-0" />
                    <span>Operator &amp; LGU Portal</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      playChime('click');
                      setPitchModeEnabled(!pitchModeEnabled);
                    }}
                    className="w-full flex items-center justify-between px-3.5 py-2.5 min-h-[44px] rounded-xl border border-[#E3EEF1] bg-white text-[13px] font-medium text-[#0B3C4C] transition cursor-pointer"
                  >
                    <span>Demo mode</span>
                    <span className="text-[12px] font-semibold text-[#0A5A70]">
                      {pitchModeEnabled ? 'ON' : 'OFF'}
                    </span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </header>
  );
};

import React, { useState, useRef, useEffect } from 'react';
import { useApp } from '../context/AppContext';
import { ROLE_ACCOUNTS_META, ROLE_ORDER } from '../data/roleAccounts';
import { CORRIDOR_LOCATION_PRESETS } from '../utils/etaCalculator';
import { getCommuterCopy } from '../utils/i18n';
import { PWAInstallButton } from './Common/PWAInstallButton';
import {
  MapPin,
  ChevronDown,
  LogIn,
  UserCheck,
  SlidersHorizontal,
  Shield,
  X,
  Lock,
  Check,
  Sun,
  Moon,
  LocateFixed,
  Loader2,
  RefreshCw,
  User as UserIcon,
} from 'lucide-react';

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
    activeTerminal,
    terminals,
    userLatLong,
    locationLabel,
    locationSource,
    isLocatingGps,
    gpsError,
    requestLiveGps,
    setPresetLocation,
    navigateTo,
    currentPath,
    language,
    setLanguage,
    theme,
    toggleTheme,
    playChime,
  } = useApp();

  const t = getCommuterCopy(language);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [locationSheetOpen, setLocationSheetOpen] = useState(false);
  const menuContainerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!profileMenuOpen && !locationSheetOpen) return;
    const handleOutsideClick = (event: MouseEvent) => {
      if (
        profileMenuOpen &&
        menuContainerRef.current &&
        !menuContainerRef.current.contains(event.target as Node)
      ) {
        setProfileMenuOpen(false);
      }
    };
    const handleEsc = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setProfileMenuOpen(false);
        setLocationSheetOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [profileMenuOpen, locationSheetOpen]);

  const terminalShortName = activeTerminal.name
    .replace(' Municipal Terminal', '')
    .replace(' Central Terminal', ' Terminal')
    .replace(' Loading Area', '');

  const currentCenterLocation =
    locationSource === 'gps' || locationSource === 'preset'
      ? locationLabel
      : terminalShortName;

  const initials = authSession?.fullName
    ? authSession.fullName
        .split(' ')
        .map((n) => n[0])
        .slice(0, 2)
        .join('')
        .toUpperCase()
    : null;

  return (
    <>
      <header className="sticky top-0 z-30 bg-[var(--brand-700)] text-white border-b border-black/15">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8">
          <div className="grid grid-cols-[auto_1fr_auto] items-center h-14 sm:h-16 gap-2 sm:gap-4">
            {/* Left: Brand Logo & Tagline */}
            <button
              type="button"
              onClick={() => {
                navigateTo('/');
                setProfileMenuOpen(false);
              }}
              aria-label="FullOMeter home"
              className="flex items-center gap-2 text-left cursor-pointer min-h-[44px] shrink-0"
            >
              <img
                src="./logo.png"
                alt="FullOMeter logo"
                width={36}
                height={36}
                className="h-8 w-auto sm:h-9 object-contain rounded-xl shrink-0 bg-white/95 p-0.5 ring-1 ring-white/20"
              />
              <div className="min-w-0 leading-tight">
                <span className="block text-[15px] sm:text-[16px] font-bold tracking-tight text-white whitespace-nowrap">
                  FullOMeter
                </span>
                <span className="block text-[12px] text-white/85 whitespace-nowrap hidden min-[390px]:block">
                  {t.tagline}
                </span>
              </div>
            </button>

            {/* Center: Truncated Location Selector (Opens full-name sheet/tooltip) */}
            <div className="flex justify-center min-w-0">
              {currentPath === '/' ? (
                <button
                  type="button"
                  onClick={() => {
                    playChime('click');
                    setProfileMenuOpen(false);
                    setLocationSheetOpen(true);
                  }}
                  title={currentCenterLocation}
                  aria-label={`Current location: ${currentCenterLocation}. Tap to change location.`}
                  className="min-h-[44px] max-w-[180px] sm:max-w-[280px] md:max-w-[340px] px-3 rounded-xl bg-[var(--brand-900)]/60 hover:bg-[var(--brand-900)]/80 border border-white/15 text-white flex items-center gap-1.5 transition cursor-pointer min-w-0"
                >
                  <MapPin className="w-4 h-4 text-[var(--ok)] shrink-0" aria-hidden="true" />
                  <span className="text-[14px] font-medium truncate">
                    {currentCenterLocation}
                  </span>
                  <ChevronDown className="w-3.5 h-3.5 text-white/80 shrink-0" aria-hidden="true" />
                </button>
              ) : (
                <span className="text-[14px] font-medium text-white/90 truncate">
                  Operator &amp; LGU Portal
                </span>
              )}
            </div>

            {/* Right: Single Profile / Avatar Menu */}
            <div className="relative flex justify-end shrink-0" ref={menuContainerRef}>
              <button
                type="button"
                onClick={() => {
                  playChime('click');
                  setProfileMenuOpen((prev) => !prev);
                }}
                aria-expanded={profileMenuOpen}
                aria-haspopup="menu"
                aria-label="Account, language, theme, and role menu"
                className="min-w-[44px] min-h-[44px] px-2 rounded-xl bg-[var(--brand-900)]/60 hover:bg-[var(--brand-900)]/85 border border-white/15 text-white inline-flex items-center justify-center gap-1.5 transition cursor-pointer"
              >
                {initials ? (
                  <span className="w-7 h-7 rounded-lg bg-[var(--accent)] text-white text-[12px] font-bold flex items-center justify-center shrink-0">
                    {initials}
                  </span>
                ) : (
                  <UserIcon className="w-5 h-5 text-white shrink-0" aria-hidden="true" />
                )}
                <ChevronDown className="w-3.5 h-3.5 text-white/80 shrink-0 hidden sm:inline" aria-hidden="true" />
              </button>

              {profileMenuOpen && (
                <div
                  role="menu"
                  aria-label="Profile and app menu"
                  className="absolute right-0 top-full mt-2 w-72 max-w-[calc(100vw-1.5rem)] rounded-2xl bg-[var(--surface)] text-[var(--ink)] shadow-xl border border-[var(--line)] p-3 space-y-2.5 z-50 max-h-[80dvh] overflow-y-auto no-scrollbar"
                >
                  {/* Account Action */}
                  {authSession ? (
                    <button
                      type="button"
                      onClick={() => {
                        setProfileMenuOpen(false);
                        openSettingsModal();
                      }}
                      className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-[var(--accent-soft)] text-[var(--ink)] flex items-center justify-between gap-2 text-left cursor-pointer"
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <UserCheck className="w-4 h-4 text-[var(--ok)] shrink-0" aria-hidden="true" />
                        <span className="min-w-0">
                          <span className="block text-[14px] font-semibold truncate">
                            {authSession.fullName}
                          </span>
                          <span className="block text-[12px] text-[var(--ink-muted)] truncate">
                            {ROLE_ACCOUNTS_META[authSession.approvedRole].shortLabel}
                          </span>
                        </span>
                      </span>
                      <span className="text-[12px] font-semibold text-[var(--accent)] shrink-0">
                        Account
                      </span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setProfileMenuOpen(false);
                        openLoginModal('Commuter');
                      }}
                      className="w-full min-h-[44px] px-3.5 rounded-xl bg-[var(--accent)] text-white text-[14px] font-semibold flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <LogIn className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>Sign in</span>
                    </button>
                  )}

                  {/* Language & Theme Controls */}
                  <div className="grid grid-cols-2 gap-2 pt-1 border-t border-[var(--line)]">
                    <div
                      role="group"
                      aria-label="Language"
                      className="flex items-center rounded-xl bg-[var(--accent-soft)] p-0.5 border border-[var(--line)]"
                    >
                      <button
                        type="button"
                        onClick={() => setLanguage('en')}
                        aria-pressed={language === 'en'}
                        className={`flex-1 min-h-[38px] rounded-lg text-[13px] font-semibold transition cursor-pointer ${
                          language === 'en'
                            ? 'bg-[var(--brand-700)] text-white'
                            : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
                        }`}
                      >
                        EN
                      </button>
                      <button
                        type="button"
                        onClick={() => setLanguage('fil')}
                        aria-pressed={language === 'fil'}
                        className={`flex-1 min-h-[38px] rounded-lg text-[13px] font-semibold transition cursor-pointer ${
                          language === 'fil'
                            ? 'bg-[var(--brand-700)] text-white'
                            : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
                        }`}
                      >
                        FIL
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={toggleTheme}
                      aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
                      className="min-h-[40px] px-3 rounded-xl border border-[var(--line)] bg-[var(--surface-subtle)] text-[var(--ink)] text-[14px] font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      {theme === 'dark' ? (
                        <>
                          <Sun className="w-4 h-4 text-[var(--warn)] shrink-0" aria-hidden="true" />
                          <span>Light</span>
                        </>
                      ) : (
                        <>
                          <Moon className="w-4 h-4 text-[var(--brand-700)] shrink-0" aria-hidden="true" />
                          <span>Dark</span>
                        </>
                      )}
                    </button>
                  </div>

                  {/* Role Switcher */}
                  <div className="pt-2 border-t border-[var(--line)] space-y-1">
                    <p className="px-1 text-[12px] font-semibold text-[var(--ink-muted)]">
                      {t.switchRole}
                    </p>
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
                            setProfileMenuOpen(false);
                            requestRoleSwitch(role);
                          }}
                          className={`w-full min-h-[44px] px-3 rounded-xl text-left text-[14px] font-medium flex items-center justify-between gap-2 transition cursor-pointer ${
                            isActive
                              ? 'bg-[var(--accent-soft)] text-[var(--accent)] font-semibold'
                              : 'hover:bg-[var(--surface-subtle)] text-[var(--ink)]'
                          }`}
                        >
                          <span className="truncate">{meta.shortLabel}</span>
                          {isActive ? (
                            <Check className="w-4 h-4 text-[var(--accent)] shrink-0" aria-hidden="true" />
                          ) : !unlocked ? (
                            <Lock className="w-3.5 h-3.5 text-[var(--ink-muted)] shrink-0" aria-hidden="true" />
                          ) : null}
                        </button>
                      );
                    })}
                  </div>

                  {/* Settings, Install App, Portal & Demo Tools */}
                  <div className="pt-2 border-t border-[var(--line)] space-y-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setProfileMenuOpen(false);
                        openSettingsModal();
                      }}
                      className="w-full min-h-[44px] px-3 rounded-xl bg-[var(--surface-subtle)] hover:bg-[var(--accent-soft)] text-[var(--ink)] text-[14px] font-medium flex items-center gap-2.5 cursor-pointer transition"
                    >
                      <SlidersHorizontal className="w-4 h-4 text-[var(--accent)] shrink-0" aria-hidden="true" />
                      <span>Profile &amp; settings</span>
                    </button>

                    <PWAInstallButton
                      variant="menu-item"
                      onActionComplete={() => setProfileMenuOpen(false)}
                    />

                    <button
                      type="button"
                      onClick={() => {
                        playChime('click');
                        setProfileMenuOpen(false);
                        navigateTo('/portal/login');
                      }}
                      className="w-full min-h-[44px] px-3 rounded-xl bg-[var(--surface-subtle)] hover:bg-[var(--accent-soft)] text-[var(--ink)] text-[14px] font-medium flex items-center gap-2.5 cursor-pointer transition"
                    >
                      <Shield className="w-4 h-4 text-[var(--accent)] shrink-0" aria-hidden="true" />
                      <span>Operator &amp; LGU portal</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        playChime('click');
                        setPitchModeEnabled(!pitchModeEnabled);
                      }}
                      className="w-full min-h-[44px] px-3 rounded-xl border border-[var(--line)] text-[var(--ink)] text-[14px] font-medium flex items-center justify-between cursor-pointer transition"
                    >
                      <span>Demo tools</span>
                      <span className="text-[12px] font-semibold text-[var(--accent)]">
                        {pitchModeEnabled ? 'On' : 'Off'}
                      </span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Location Selector Sheet / Full Name Tooltip */}
      {locationSheetOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 p-0 sm:p-4"
          onClick={() => setLocationSheetOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Your corridor location"
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-md rounded-t-2xl sm:rounded-2xl bg-[var(--surface)] border border-[var(--line)] p-5 space-y-4 text-[var(--ink)] max-h-[85dvh] overflow-y-auto no-scrollbar"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[12px] font-semibold text-[var(--ink-muted)]">
                  Current location
                </p>
                <h2 className="text-[18px] font-semibold text-[var(--ink)] leading-snug mt-0.5">
                  {currentCenterLocation}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setLocationSheetOpen(false)}
                aria-label="Close location sheet"
                className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-[var(--ink-muted)] hover:bg-[var(--accent-soft)] cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                requestLiveGps();
              }}
              disabled={isLocatingGps}
              className="w-full min-h-[44px] px-4 rounded-xl bg-[var(--accent)] text-white text-[14px] font-semibold flex items-center justify-center gap-2 cursor-pointer transition disabled:opacity-60"
            >
              {isLocatingGps ? (
                <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
              ) : (
                <LocateFixed className="w-4 h-4 shrink-0" aria-hidden="true" />
              )}
              <span>{t.useLiveGps}</span>
            </button>

            {gpsError && (
              <div className="p-3 rounded-xl bg-[var(--warn-bg)] border border-[var(--warn)]/30 text-[14px] text-[var(--warn-text)] flex items-center justify-between gap-2">
                <span>{gpsError}</span>
                <button
                  type="button"
                  onClick={requestLiveGps}
                  className="min-h-[36px] px-2.5 rounded-lg border border-current font-semibold inline-flex items-center gap-1 cursor-pointer shrink-0"
                >
                  <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{t.tryAgain}</span>
                </button>
              </div>
            )}

            <div className="space-y-2">
              <p className="text-[14px] font-semibold text-[var(--ink-muted)]">
                Terminal direction
              </p>
              <div className="grid grid-cols-1 gap-2">
                {terminals.map((term) => {
                  const isActive = term.terminal_id === selectedTerminalId;
                  return (
                    <button
                      key={term.terminal_id}
                      type="button"
                      onClick={() => {
                        setSelectedTerminalId(term.terminal_id);
                        setPresetLocation(term.geo_latitude, term.geo_longitude, term.name);
                        setLocationSheetOpen(false);
                      }}
                      className={`w-full min-h-[44px] px-3.5 py-2 rounded-xl border text-left text-[14px] font-semibold flex items-center justify-between gap-2 cursor-pointer transition ${
                        isActive
                          ? 'bg-[var(--brand-700)] text-white border-[var(--brand-700)]'
                          : 'bg-[var(--surface-subtle)] text-[var(--ink)] border-[var(--line)] hover:border-[var(--accent)]'
                      }`}
                    >
                      <span>{term.name}</span>
                      {isActive && <Check className="w-4 h-4 shrink-0" aria-hidden="true" />}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-[14px] font-semibold text-[var(--ink-muted)]">
                Waiting stops along Bauan ⇄ Batangas
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {CORRIDOR_LOCATION_PRESETS.map((preset) => {
                  const isCurrent =
                    Math.abs(preset.lat - userLatLong.lat) < 0.0003 &&
                    Math.abs(preset.lng - userLatLong.lng) < 0.0003;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => {
                        setPresetLocation(preset.lat, preset.lng, preset.label);
                        setLocationSheetOpen(false);
                      }}
                      className={`min-h-[44px] px-3 py-2 rounded-xl border text-left text-[14px] font-medium cursor-pointer transition ${
                        isCurrent
                          ? 'bg-[var(--accent-soft)] border-[var(--accent)] text-[var(--ink)] font-semibold'
                          : 'bg-[var(--surface)] border-[var(--line)] text-[var(--ink)] hover:bg-[var(--surface-subtle)]'
                      }`}
                    >
                      {preset.shortLabel}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

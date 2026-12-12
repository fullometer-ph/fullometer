import React, { useEffect, useState } from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { ErrorBoundary } from './components/Common/ErrorBoundary';
import { Header } from './components/Header';
import { InstallAppBanner } from './components/Common/InstallAppBanner';
import { CommuterDashboard } from './components/CommuterView/CommuterDashboard';
import { DesktopSidebarNav } from './components/CommuterView/DesktopSidebarNav';
import { DispatcherConsole } from './components/DispatcherView/DispatcherConsole';
import { CoopDashboard } from './components/CoopAdminView/CoopDashboard';
import { LguPortal } from './components/LguAnalyticsView/LguPortal';
import { AdCampaignManager } from './components/SystemAdminView/AdCampaignManager';
import { SimulateTickerControls } from './components/Common/SimulateTickerControls';
import { OfflineIndicator } from './components/Common/OfflineIndicator';
import { RoleLoginModal } from './components/Common/RoleLoginModal';
import { RoleAccessGuard } from './components/Common/RoleAccessGuard';
import { SettingsProfileModal } from './components/Common/SettingsProfileModal';
import { AddMerchantVoucherModal } from './components/Common/AddMerchantVoucherModal';
import { ToastContainer } from './components/Common/ToastContainer';
import { PortalLoginView } from './components/Portal/PortalLoginView';
import { Shield, Store } from 'lucide-react';

const MainAppContent: React.FC = () => {
  const {
    currentUser,
    isAuthenticatedForRole,
    currentPath,
    navigateTo,
    pitchModeEnabled,
    playChime,
  } = useApp();
  const [quotaExceeded, setQuotaExceeded] = useState(false);
  const [showMerchantModal, setShowMerchantModal] = useState(false);

  useEffect(() => {
    const handleQuotaExceeded = () => setQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', handleQuotaExceeded);
    return () => window.removeEventListener('gmp-quota-exceeded', handleQuotaExceeded);
  }, []);

  const canViewActiveRole = isAuthenticatedForRole(currentUser.role);
  const isPortalRoute = currentPath === '/portal/login';
  const showCommuterShell = !isPortalRoute && currentUser.role === 'Commuter';

  return (
    <div className="min-h-screen w-full bg-[var(--accent-soft)] text-[var(--ink)] flex flex-col font-sans selection:bg-[var(--brand-700)] selection:text-white overflow-x-hidden no-scrollbar transition-colors">
      {quotaExceeded && (
        <div className="bg-[var(--warn-bg)] border-b border-[var(--warn)]/30 text-[var(--warn-text)] px-4 py-2.5 text-[14px] text-center sticky top-0 z-50">
          <span>
            Google Maps Platform quota reached. Visit the{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-[var(--ink)]"
            >
              maps developer site
            </a>{' '}
            to update your project quota.
          </span>
        </div>
      )}

      {/* Slim Sticky Header */}
      <Header />

      {/* Dismissible One-Time Install Banner (Commuter only) */}
      {showCommuterShell && <InstallAppBanner />}

      {/* Network & Weak-Signal Banner */}
      <OfflineIndicator />

      {/* Main View Area */}
      <main
        className={`flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 pt-4 ${
          pitchModeEnabled ? 'pb-36 lg:pb-24' : 'pb-20 lg:pb-12'
        } sm:py-6`}
      >
        {isPortalRoute ? (
          <PortalLoginView />
        ) : showCommuterShell ? (
          <div className="flex flex-col lg:flex-row lg:items-start gap-6">
            <DesktopSidebarNav />
            <div className="flex-1 min-w-0">
              <CommuterDashboard />
            </div>
          </div>
        ) : (
          <>
            {currentUser.role !== 'Commuter' && !canViewActiveRole && (
              <RoleAccessGuard role={currentUser.role} />
            )}
            {currentUser.role === 'Dispatcher' && canViewActiveRole && <DispatcherConsole />}
            {currentUser.role === 'Coop_Admin' && canViewActiveRole && <CoopDashboard />}
            {currentUser.role === 'LGU_Analyst' && canViewActiveRole && <LguPortal />}
            {currentUser.role === 'System_Admin' && canViewActiveRole && <AdCampaignManager />}
          </>
        )}
      </main>

      {/* Calm Footer */}
      {!isPortalRoute && (
        <footer className="border-t border-[var(--line)] bg-[var(--surface)] py-4 px-4 sm:px-6 mb-14 lg:mb-0">
          <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3 text-[14px] text-[var(--ink-muted)]">
            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
              <span className="font-semibold text-[var(--ink)]">FullOMeter</span>
              <span className="text-[var(--line)]" aria-hidden="true">
                ·
              </span>
              <span>Bauan ⇄ Batangas City Corridor</span>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => {
                  playChime('click');
                  setShowMerchantModal(true);
                }}
                className="inline-flex items-center gap-1.5 font-semibold text-[var(--perk-text)] hover:underline transition cursor-pointer py-1.5 px-2 min-h-[44px]"
              >
                <Store className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Partner as a local merchant</span>
              </button>

              <span className="text-[var(--line)]" aria-hidden="true">
                ·
              </span>

              <button
                type="button"
                onClick={() => {
                  playChime('click');
                  navigateTo('/portal/login');
                }}
                className="inline-flex items-center gap-1.5 font-semibold text-[var(--accent)] hover:underline transition cursor-pointer py-1.5 px-2 min-h-[44px]"
              >
                <Shield className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Operator &amp; LGU portal</span>
              </button>
            </div>
          </div>
        </footer>
      )}

      {/* Auth & Settings Modals */}
      <RoleLoginModal />
      <SettingsProfileModal />
      {showMerchantModal && (
        <AddMerchantVoucherModal onClose={() => setShowMerchantModal(false)} />
      )}

      {/* Global Toast Notifications */}
      <ToastContainer />

      {/* Simulation & Geofence Suite Toolbar (Demo Mode only) */}
      {pitchModeEnabled && !isPortalRoute && <SimulateTickerControls />}
    </div>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <AppProvider>
        <MainAppContent />
      </AppProvider>
    </ErrorBoundary>
  );
}

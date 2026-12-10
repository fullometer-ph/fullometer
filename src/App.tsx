import React, { useEffect, useState } from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { ErrorBoundary } from './components/Common/ErrorBoundary';
import { Header } from './components/Header';
import { CommuterDashboard } from './components/CommuterView/CommuterDashboard';
import { DispatcherConsole } from './components/DispatcherView/DispatcherConsole';
import { CoopDashboard } from './components/CoopAdminView/CoopDashboard';
import { LguPortal } from './components/LguAnalyticsView/LguPortal';
import { AdCampaignManager } from './components/SystemAdminView/AdCampaignManager';
import { SimulateTickerControls } from './components/Common/SimulateTickerControls';
import { OfflineIndicator } from './components/Common/OfflineIndicator';
import { RoleLoginModal } from './components/Common/RoleLoginModal';
import { RoleAccessGuard } from './components/Common/RoleAccessGuard';
import { SettingsProfileModal } from './components/Common/SettingsProfileModal';
import { ToastContainer } from './components/Common/ToastContainer';
import { PortalLoginView } from './components/Portal/PortalLoginView';
import { Shield, SlidersHorizontal } from 'lucide-react';

const MainAppContent: React.FC = () => {
  const {
    currentUser,
    isAuthenticatedForRole,
    currentPath,
    navigateTo,
    pitchModeEnabled,
    setPitchModeEnabled,
    playChime,
  } = useApp();
  const [quotaExceeded, setQuotaExceeded] = useState(false);

  useEffect(() => {
    const handleQuotaExceeded = () => setQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', handleQuotaExceeded);
    return () => window.removeEventListener('gmp-quota-exceeded', handleQuotaExceeded);
  }, []);

  const canViewActiveRole = isAuthenticatedForRole(currentUser.role);
  const isPortalRoute = currentPath === '/portal/login';

  return (
    <div className="min-h-screen w-full bg-[#F6FAFB] text-[#0B3C4C] flex flex-col font-sans selection:bg-[#0A5A70] selection:text-white overflow-x-hidden no-scrollbar">
      {quotaExceeded && (
        <div className="bg-[#FEF7E6] border-b border-[#FDE68A] text-[#92400E] px-4 py-2.5 text-sm text-center sticky top-0 z-50">
          <span>
            Google Maps Platform quota reached. Visit the{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-[#0B3C4C]"
            >
              maps developer site
            </a>{' '}
            to update your project quota.
          </span>
        </div>
      )}

      {/* Slim Sticky Header */}
      <Header />

      {/* Network & Weak-Signal Banner */}
      <OfflineIndicator />

      {/* Main View Area */}
      <main
        className={`flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 pt-4 ${
          pitchModeEnabled ? 'pb-36 sm:pb-24' : 'pb-20 sm:pb-12'
        } sm:py-6`}
      >
        {isPortalRoute ? (
          <PortalLoginView />
        ) : (
          <>
            {currentUser.role === 'Commuter' && <CommuterDashboard />}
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
        <footer className="border-t border-[#E3EEF1] bg-white py-4 px-4 sm:px-6 mb-14 sm:mb-0">
          <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3 text-[13px] text-[#3F5F6B]">
            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
              <span className="font-semibold text-[#0B3C4C]">FullOMeter (PunoMeter)</span>
              <span className="text-[#CBDCE1]" aria-hidden="true">
                ·
              </span>
              <span>Bauan – San Pascual – Batangas City Corridor</span>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => {
                  playChime('click');
                  navigateTo('/portal/login');
                }}
                className="inline-flex items-center gap-1.5 font-semibold text-[#0A5A70] hover:underline transition cursor-pointer py-1.5 px-2 min-h-[44px]"
              >
                <Shield className="w-4 h-4" />
                <span>Operator &amp; LGU Portal</span>
              </button>

              <span className="text-[#CBDCE1]" aria-hidden="true">
                ·
              </span>

              <button
                type="button"
                role="switch"
                aria-checked={pitchModeEnabled}
                onClick={() => {
                  playChime('click');
                  setPitchModeEnabled(!pitchModeEnabled);
                }}
                className={`inline-flex items-center gap-1.5 font-medium py-1.5 px-3 min-h-[44px] rounded-xl border transition cursor-pointer ${
                  pitchModeEnabled
                    ? 'bg-[#EAF6F8] border-[#0A5A70] text-[#0A5A70]'
                    : 'bg-white border-[#E3EEF1] text-[#3F5F6B] hover:border-[#0A5A70]'
                }`}
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <span>Demo mode: {pitchModeEnabled ? 'ON' : 'OFF'}</span>
              </button>
            </div>
          </div>
        </footer>
      )}

      {/* Auth & Settings Modals */}
      <RoleLoginModal />
      <SettingsProfileModal />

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

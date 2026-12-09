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
    <div className="min-h-screen w-full bg-[#F8F9FA] text-[#1E293B] flex flex-col font-sans selection:bg-[#1597B3] selection:text-white overflow-x-hidden no-scrollbar">
      {quotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}

      {/* Top Header */}
      <Header />

      {/* Network & Weak-Signal Banner */}
      <OfflineIndicator />

      {/* Main View Area */}
      <main
        className={`flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 pt-4 ${
          pitchModeEnabled ? 'pb-36 sm:pb-24' : 'pb-24 sm:pb-12'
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

      {/* Discreet Footer with Operator Portal & Optional Demo/Pitch Switch */}
      {!isPortalRoute && (
        <footer className="border-t border-slate-200 bg-white/90 py-4 px-4 sm:px-6 mb-16 sm:mb-0">
          <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500">
            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
              <span className="font-bold text-[#0A5A70]">FullOMeter (PunoMeter)</span>
              <span className="text-slate-300" aria-hidden="true">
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
                className="inline-flex items-center gap-1.5 font-bold text-[#0A5A70] hover:text-[#1597B3] transition cursor-pointer py-1 px-2 rounded-lg hover:bg-[#EAF6F8]"
              >
                <Shield className="w-3.5 h-3.5" />
                <span>Operator &amp; LGU Portal</span>
              </button>

              <span className="text-slate-300" aria-hidden="true">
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
                className={`inline-flex items-center gap-1.5 font-semibold py-1 px-2.5 rounded-lg border transition cursor-pointer ${
                  pitchModeEnabled
                    ? 'bg-[#EAF6F8] border-[#1597B3] text-[#0A5A70]'
                    : 'bg-white border-slate-200 text-slate-500 hover:text-slate-700'
                }`}
                title="Enable stakeholder demo tools and role preview bar"
              >
                <SlidersHorizontal className="w-3 h-3" />
                <span>Demo / Pitch Mode: {pitchModeEnabled ? 'ON' : 'OFF'}</span>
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

      {/* Simulation & Geofence Suite Toolbar (Pitch/Testing Mode only) */}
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

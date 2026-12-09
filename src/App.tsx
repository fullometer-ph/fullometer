import React, { useEffect, useState } from 'react';
import { AppProvider, useApp } from './context/AppContext';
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

const MainAppContent: React.FC = () => {
  const { currentUser, isAuthenticatedForRole } = useApp();
  const [quotaExceeded, setQuotaExceeded] = useState(false);

  useEffect(() => {
    const handleQuotaExceeded = () => setQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', handleQuotaExceeded);
    return () => window.removeEventListener('gmp-quota-exceeded', handleQuotaExceeded);
  }, []);

  const canViewActiveRole = isAuthenticatedForRole(currentUser.role);

  return (
    <div className="min-h-screen bg-[#F8F9FA] text-[#1E293B] flex flex-col font-sans selection:bg-cyan-600 selection:text-white overflow-x-clip no-scrollbar">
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

      {/* Top Header & Role Switcher */}
      <Header />

      {/* Main View Area */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-3.5 sm:px-6 lg:px-8 pt-4 pb-32 sm:py-6 sm:pb-24">
        {currentUser.role === 'Commuter' && <CommuterDashboard />}
        {currentUser.role !== 'Commuter' && !canViewActiveRole && (
          <RoleAccessGuard role={currentUser.role} />
        )}
        {currentUser.role === 'Dispatcher' && canViewActiveRole && <DispatcherConsole />}
        {currentUser.role === 'Coop_Admin' && canViewActiveRole && <CoopDashboard />}
        {currentUser.role === 'LGU_Analyst' && canViewActiveRole && <LguPortal />}
        {currentUser.role === 'System_Admin' && canViewActiveRole && <AdCampaignManager />}
      </main>

      {/* Role-Based Login Modal */}
      <RoleLoginModal />

      {/* Floating Simulation & Geofence Suite Toolbar */}
      <SimulateTickerControls />

      {/* Offline Status Toast Indicator */}
      <OfflineIndicator />
    </div>
  );
};

export default function App() {
  return (
    <AppProvider>
      <MainAppContent />
    </AppProvider>
  );
}

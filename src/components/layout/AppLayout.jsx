import React, { useState } from 'react';
import { Outlet } from 'react-router-dom';
import TopBar from './TopBar';
import Sidebar from './Sidebar';
import MobileSidebar from './MobileSidebar';
import Toast from '../Toast';
import SettingsModal from '../SettingsModal';
import BackgroundVideo from '../../features/landing/BackgroundVideo';
import { useApp } from '../../app/AppContext';
import '../../features/dashboard/dashboard.css';

export default function AppLayout() {
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const { activeAlertsCount, toast, closeToast } = useApp();

  return (
    <div className="dashboard-shell">
      {/* Persistent Atmospheric Video Layer (Fixed Across All Dashboard Pages) */}
      <div className="dashboard-stage-bg" aria-hidden="true">
        <BackgroundVideo />
        <BackgroundVideo secondary />
        <div className="landing-scrim" style={{ opacity: 0.92 }} />
      </div>

      {/* Top Application Bar */}
      <TopBar
        onOpenMobileSidebar={() => setIsMobileSidebarOpen(true)}
      />

      {/* Application Container */}
      <div className="dashboard-container">
        {/* Desktop Sidebar (5 primary items) */}
        <Sidebar activeAlertsCount={activeAlertsCount} />

        {/* Mobile Navigation Drawer */}
        <MobileSidebar
          isOpen={isMobileSidebarOpen}
          onClose={() => setIsMobileSidebarOpen(false)}
          activeAlertsCount={activeAlertsCount}
        />

        {/* Main Routed Page Content */}
        <main className="dashboard-main" id="main-content">
          <Outlet />
        </main>
      </div>

      {/* Settings Modal (accessible via header icon) */}
      <SettingsModal />

      {/* Global Toast Notifications */}
      {toast && (
        <Toast
          message={toast.message}
          type={toast.type}
          onClose={closeToast}
        />
      )}
    </div>
  );
}

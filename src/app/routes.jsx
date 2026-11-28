import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';

// Layout
import AppLayout from '../components/layout/AppLayout';

// Features / Pages
import LandingPage from '../features/landing/LandingPage';
import OverviewPage from '../features/dashboard/OverviewPage';
import SecurityPage from '../features/dashboard/SecurityPage';
import MonitoringPage from '../features/dashboard/MonitoringPage';
import AlertsPage from '../features/dashboard/AlertsPage';
import ActivityHistoryPage from '../features/dashboard/ActivityHistoryPage';
import DatasetHealthPage from '../features/dashboard/DatasetHealthPage';

export default function AppRoutes() {
  return (
    <Routes>
      {/* Landing Page */}
      <Route path="/" element={<LandingPage />} />
      <Route path="/activity" element={<Navigate to="/dashboard/history" replace />} />
      <Route path="/alerts" element={<Navigate to="/dashboard/alerts" replace />} />

      {/* Dashboard Layout & 5 Primary Views */}
      <Route path="/dashboard" element={<AppLayout />}>
        <Route index element={<Navigate to="/dashboard/overview" replace />} />
        <Route path="overview" element={<OverviewPage />} />
        <Route path="security" element={<SecurityPage />} />
        <Route path="monitoring" element={<MonitoringPage />} />
        <Route path="alerts" element={<AlertsPage />} />
        <Route path="history" element={<ActivityHistoryPage />} />
        <Route path="dataset-health" element={<DatasetHealthPage />} />

        {/* Backward-compatibility redirects for old routes */}
        <Route path="incidents" element={<Navigate to="/dashboard/alerts" replace />} />
        <Route path="health" element={<Navigate to="/dashboard/monitoring" replace />} />
        <Route path="building" element={<Navigate to="/dashboard/monitoring" replace />} />
        <Route path="safety" element={<Navigate to="/dashboard/overview" replace />} />
        <Route path="settings" element={<Navigate to="/dashboard/overview" replace />} />
      </Route>

      {/* Fallback Catch-all Route */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

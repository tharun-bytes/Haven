import React from 'react';
import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  Shield,
  Layers,
  AlertTriangle,
  History,
  Database,
} from 'lucide-react';
import { useApp } from '../../app/AppContext';

export const NAV_ITEMS = [
  { path: '/dashboard/overview', label: 'Overview', icon: LayoutDashboard },
  { path: '/dashboard/security', label: 'Security', icon: Shield },
  { path: '/dashboard/monitoring', label: 'Monitoring', icon: Layers },
  { path: '/dashboard/alerts', label: 'Alerts & Incidents', icon: AlertTriangle, badgeKey: 'alerts' },
  { path: '/dashboard/history', label: 'Activity History', icon: History },
  { path: '/dashboard/dataset-health', label: 'Dataset Health', icon: Database },
];

export default function Sidebar({ activeAlertsCount = 0 }) {
  const { connectedSensorsCount } = useApp();

  return (
    <aside className="dashboard-sidebar" aria-label="Sidebar Navigation">
      <ul className="dashboard-nav-list">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          return (
            <li key={item.path}>
              <NavLink
                to={item.path}
                className={({ isActive }) =>
                  `dashboard-nav-item ${isActive ? 'is-active' : ''}`
                }
              >
                <Icon size={18} />
                <span>{item.label}</span>
                {item.badgeKey === 'alerts' && activeAlertsCount > 0 && (
                  <span className="dashboard-nav-badge">{activeAlertsCount}</span>
                )}
              </NavLink>
            </li>
          );
        })}
      </ul>

      <div className="dashboard-sidebar-footer">
        <div>
          <span style={{ color: '#64748B' }}>Platform Mode: </span>
          <span style={{ color: '#2DD4BF', fontWeight: 600 }}>
            {connectedSensorsCount > 0 ? 'Live Hardware (Stage 5)' : 'Demo Sandbox'}
          </span>
        </div>
        <div>
          <span style={{ color: '#64748B' }}>Sensors: </span>
          <span style={{ color: connectedSensorsCount > 0 ? '#6EE7B7' : '#FCD34D', fontWeight: 600 }}>
            {connectedSensorsCount > 0 ? `${connectedSensorsCount} Connected (Online)` : 'Not Connected (Phase 5)'}
          </span>
        </div>
      </div>
    </aside>
  );
}

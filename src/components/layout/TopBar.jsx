import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Menu, ShieldAlert, ArrowLeft, Settings, CheckCircle2, WifiOff } from 'lucide-react';
import Button from '../Button';
import StatusBadge from '../StatusBadge';
import { useApp } from '../../app/AppContext';

export default function TopBar({ onOpenMobileSidebar }) {
  const navigate = useNavigate();
  const { activeAlertsCount, connectedSensorsCount, systemStatus, openSettings } = useApp();

  return (
    <header className="dashboard-header">
      {/* Brand & Mobile Toggle */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
        <button
          type="button"
          onClick={onOpenMobileSidebar}
          aria-label="Open sidebar navigation"
          style={{
            display: 'none',
            color: '#FFFFFF',
            padding: '6px',
            cursor: 'pointer',
          }}
          className="mobile-sidebar-toggle-btn"
        >
          <Menu size={22} />
        </button>

        <div className="dashboard-brand" onClick={() => navigate('/dashboard')}>
          <div className="dashboard-brand-logo" aria-label="Haven Insignia">
            <svg viewBox="0 0 46 46" fill="none" style={{ width: '22px', height: '22px' }}>
              <g stroke="#FFFFFF" strokeWidth="3" strokeLinecap="butt">
                <path d="M23 0V19.5 M14 10.2L23 19.2L32 10.2" />
                <path d="M46 23H26.5 M36.8 14L27.8 23L36.8 32" />
                <path d="M23 46V26.5 M32 35.8L23 26.8L14 35.8" />
                <path d="M0 23H19.5 M9.2 32L18.2 23L9.2 14" />
              </g>
            </svg>
          </div>
          <div className="dashboard-brand-title">
            <span className="dashboard-brand-name">HAVEN</span>
            <span className="dashboard-brand-tagline">General-Purpose Security & Monitoring</span>
          </div>
        </div>
      </div>

      {/* Telemetry Status Indicators & Header Actions */}
      <div className="dashboard-telemetry">
        <StatusBadge
          status={connectedSensorsCount > 0 ? 'connected' : 'demo'}
          label={connectedSensorsCount > 0 ? 'LIVE HARDWARE (ESP32 CSI)' : 'SIMULATED DEMO'}
        />

        {/* System Health Badge */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
            padding: '4px 10px',
            borderRadius: 'var(--radius-pill)',
            fontSize: '11px',
            fontFamily: 'var(--font-jb)',
            background:
              systemStatus.state === 'nominal'
                ? 'rgba(16, 185, 129, 0.12)'
                : systemStatus.state === 'standby'
                ? 'rgba(245, 158, 11, 0.12)'
                : 'rgba(239, 68, 68, 0.12)',
            border: `1px solid ${
              systemStatus.state === 'nominal'
                ? 'rgba(16, 185, 129, 0.3)'
                : systemStatus.state === 'standby'
                ? 'rgba(245, 158, 11, 0.3)'
                : 'rgba(239, 68, 68, 0.3)'
            }`,
            color:
              systemStatus.state === 'nominal'
                ? '#6EE7B7'
                : systemStatus.state === 'standby'
                ? '#FCD34D'
                : '#FCA5A5',
          }}
        >
          {systemStatus.state === 'nominal' ? (
            <CheckCircle2 size={13} />
          ) : systemStatus.state === 'standby' ? (
            <WifiOff size={13} />
          ) : (
            <ShieldAlert size={13} />
          )}
          <span>{systemStatus.label}</span>
        </div>

        {/* Active Alerts Pill */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
            padding: '4px 10px',
            borderRadius: 'var(--radius-pill)',
            fontSize: '11px',
            fontFamily: 'var(--font-jb)',
            background: 'rgba(255, 255, 255, 0.04)',
            border: '1px solid var(--border-card)',
            color: '#94A3B8',
          }}
        >
          <ShieldAlert size={14} color="#F97066" />
          <span>Active Alerts: <strong style={{ color: '#FFFFFF' }}>{activeAlertsCount}</strong></span>
        </div>

        {/* Header Settings Icon Button */}
        <button
          type="button"
          onClick={openSettings}
          title="Open System Settings & Configuration"
          aria-label="Settings and Configuration"
          className="ui-button ui-button-ghost ui-button-sm"
          style={{
            padding: '7px 10px',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px',
            borderRadius: '8px',
          }}
        >
          <Settings size={15} />
          <span style={{ fontSize: '12px' }}>Config</span>
        </button>

        {/* Return to Landing Page */}
        <Button
          variant="ghost"
          size="sm"
          onClick={() => navigate('/')}
          icon={<ArrowLeft size={14} />}
          style={{ padding: '6px 14px', fontSize: '11px' }}
        >
          Landing Page
        </Button>
      </div>
    </header>
  );
}

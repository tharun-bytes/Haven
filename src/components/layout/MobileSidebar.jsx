import React, { useEffect } from 'react';
import { NavLink } from 'react-router-dom';
import { X } from 'lucide-react';
import { NAV_ITEMS } from './Sidebar';

export default function MobileSidebar({ isOpen, onClose, activeAlertsCount = 0 }) {
  useEffect(() => {
    function handleKeyDown(e) {
      if (e.key === 'Escape' && isOpen) onClose();
    }
    if (isOpen) {
      window.addEventListener('keydown', handleKeyDown);
      document.body.style.overflow = 'hidden';
    }
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = '';
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(5, 14, 18, 0.85)',
        backdropFilter: 'blur(10px)',
        zIndex: 1000,
        display: 'flex',
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        style={{
          width: '280px',
          backgroundColor: 'rgba(11, 25, 31, 0.98)',
          borderRight: '1px solid var(--border-card)',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          padding: '20px 16px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '24px' }}>
          <span style={{ fontFamily: 'var(--font-sg)', fontWeight: 700, fontSize: '18px', color: '#FFFFFF' }}>
            HAVEN
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close navigation"
            style={{ color: '#FFFFFF', padding: '4px' }}
          >
            <X size={20} />
          </button>
        </div>

        <ul className="dashboard-nav-list" style={{ padding: 0 }}>
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <li key={item.path}>
                <NavLink
                  to={item.path}
                  onClick={onClose}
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
      </div>
    </div>
  );
}

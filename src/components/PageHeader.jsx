import React from 'react';
import StatusBadge from './StatusBadge';

export default function PageHeader({
  title,
  subtitle,
  children,
  badge = 'DEMO DATA',
  className = '',
}) {
  return (
    <div
      className={`page-header ${className}`.trim()}
      style={{
        display: 'flex',
        alignItems: 'flex-start',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: '16px',
        marginBottom: '24px',
        paddingBottom: '16px',
        borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
      }}
    >
      <div style={{ maxWidth: '720px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '6px' }}>
          <h1
            style={{
              fontFamily: 'var(--font-sg)',
              fontSize: '26px',
              fontWeight: 700,
              color: '#FFFFFF',
              letterSpacing: '-0.02em',
              margin: 0,
            }}
          >
            {title}
          </h1>
          {badge && <StatusBadge status="demo" label={badge} size="sm" />}
        </div>
        {subtitle && (
          <p
            style={{
              fontFamily: 'var(--font-jb)',
              fontSize: '13px',
              color: '#94A3B8',
              lineHeight: 1.5,
              margin: 0,
            }}
          >
            {subtitle}
          </p>
        )}
      </div>

      {children && (
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
          {children}
        </div>
      )}
    </div>
  );
}

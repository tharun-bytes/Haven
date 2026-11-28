import React from 'react';

export default function StatusBadge({
  status = 'active',
  label = null,
  showDot = true,
  className = '',
  size = 'md', // 'sm', 'md'
}) {
  const norm = String(status).toLowerCase().replace(/[_\s]+/g, ' ');

  const configs = {
    // Alert / Incident Lifecycles
    new: { bg: 'rgba(239, 68, 68, 0.16)', text: '#FCA5A5', border: 'rgba(239, 68, 68, 0.35)', dot: '#EF4444' },
    open: { bg: 'rgba(239, 68, 68, 0.16)', text: '#FCA5A5', border: 'rgba(239, 68, 68, 0.35)', dot: '#EF4444' },
    'under review': { bg: 'rgba(245, 158, 11, 0.16)', text: '#FCD34D', border: 'rgba(245, 158, 11, 0.35)', dot: '#F59E0B' },
    investigating: { bg: 'rgba(245, 158, 11, 0.16)', text: '#FCD34D', border: 'rgba(245, 158, 11, 0.35)', dot: '#F59E0B' },
    resolved: { bg: 'rgba(16, 185, 129, 0.16)', text: '#86EFAC', border: 'rgba(16, 185, 129, 0.35)', dot: '#10B981' },

    // Severity Levels
    critical: { bg: 'rgba(217, 45, 32, 0.22)', text: '#FCA5A5', border: 'rgba(217, 45, 32, 0.5)', dot: '#D92D20' },
    high: { bg: 'rgba(249, 112, 102, 0.18)', text: '#FCA5A5', border: 'rgba(249, 112, 102, 0.35)', dot: '#F97066' },
    medium: { bg: 'rgba(245, 158, 11, 0.16)', text: '#FCD34D', border: 'rgba(245, 158, 11, 0.35)', dot: '#F59E0B' },
    low: { bg: 'rgba(59, 130, 246, 0.16)', text: '#93C5FD', border: 'rgba(59, 130, 246, 0.35)', dot: '#3B82F6' },

    // Honest Hardware Connection States (Section 3 Requirement)
    'not configured': { bg: 'rgba(148, 163, 184, 0.12)', text: '#94A3B8', border: 'rgba(148, 163, 184, 0.25)', dot: '#64748B' },
    disconnected: { bg: 'rgba(245, 158, 11, 0.14)', text: '#FCD34D', border: 'rgba(245, 158, 11, 0.3)', dot: '#F59E0B' },
    connected: { bg: 'rgba(16, 185, 129, 0.16)', text: '#6EE7B7', border: 'rgba(16, 185, 129, 0.35)', dot: '#10B981' },
    'data unavailable': { bg: 'rgba(148, 163, 184, 0.12)', text: '#94A3B8', border: 'rgba(148, 163, 184, 0.25)', dot: '#64748B' },
    'stale data': { bg: 'rgba(249, 115, 22, 0.16)', text: '#FDBA74', border: 'rgba(249, 115, 22, 0.35)', dot: '#F97316' },

    // Area & Monitoring States
    normal: { bg: 'rgba(16, 185, 129, 0.14)', text: '#86EFAC', border: 'rgba(16, 185, 129, 0.3)', dot: '#10B981' },
    'attention needed': { bg: 'rgba(249, 112, 102, 0.18)', text: '#FCA5A5', border: 'rgba(249, 112, 102, 0.4)', dot: '#F97066' },
    'restricted watch': { bg: 'rgba(168, 85, 247, 0.16)', text: '#D8B4FE', border: 'rgba(168, 85, 247, 0.35)', dot: '#A855F7' },
    standby: { bg: 'rgba(148, 163, 184, 0.12)', text: '#94A3B8', border: 'rgba(148, 163, 184, 0.25)', dot: '#64748B' },

    // Stage 3 Classification & Data Quality States
    'potential anomaly': { bg: 'rgba(239, 68, 68, 0.16)', text: '#FCA5A5', border: 'rgba(239, 68, 68, 0.35)', dot: '#EF4444' },
    'unknown / insufficient data': { bg: 'rgba(168, 85, 247, 0.16)', text: '#D8B4FE', border: 'rgba(168, 85, 247, 0.35)', dot: '#A855F7' },
    'insufficient data': { bg: 'rgba(168, 85, 247, 0.16)', text: '#D8B4FE', border: 'rgba(168, 85, 247, 0.35)', dot: '#A855F7' },
    'unsupported sensor': { bg: 'rgba(245, 158, 11, 0.16)', text: '#FCD34D', border: 'rgba(245, 158, 11, 0.35)', dot: '#F59E0B' },
    valid: { bg: 'rgba(16, 185, 129, 0.14)', text: '#86EFAC', border: 'rgba(16, 185, 129, 0.3)', dot: '#10B981' },
    stale: { bg: 'rgba(249, 115, 22, 0.16)', text: '#FDBA74', border: 'rgba(249, 115, 22, 0.35)', dot: '#F97316' },

    // Data Provenance
    demo: { bg: 'rgba(20, 184, 166, 0.16)', text: '#2DD4BF', border: 'rgba(45, 212, 191, 0.35)', dot: '#2DD4BF' },
    simulated: { bg: 'rgba(20, 184, 166, 0.16)', text: '#2DD4BF', border: 'rgba(45, 212, 191, 0.35)', dot: '#2DD4BF' },
    active: { bg: 'rgba(20, 184, 166, 0.16)', text: '#2DD4BF', border: 'rgba(45, 212, 191, 0.35)', dot: '#2DD4BF' },
  };

  const c = configs[norm] || configs['not configured'] || configs.active;
  const displayText = label || (norm.charAt(0).toUpperCase() + norm.slice(1));
  const isSm = size === 'sm';

  return (
    <span
      className={`status-badge ${className}`.trim()}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: isSm ? '4px' : '6px',
        padding: isSm ? '2px 8px' : '4px 10px',
        borderRadius: 'var(--radius-pill)',
        fontSize: isSm ? '10px' : '11px',
        fontWeight: 600,
        fontFamily: 'var(--font-jb), monospace',
        textTransform: 'uppercase',
        letterSpacing: '0.04em',
        backgroundColor: c.bg,
        color: c.text,
        border: `1px solid ${c.border}`,
        whiteSpace: 'nowrap',
      }}
    >
      {showDot && (
        <span
          style={{
            width: isSm ? '5px' : '6px',
            height: isSm ? '5px' : '6px',
            borderRadius: '50%',
            backgroundColor: c.dot,
            boxShadow: `0 0 6px ${c.dot}`,
            flexShrink: 0,
          }}
        />
      )}
      {displayText}
    </span>
  );
}

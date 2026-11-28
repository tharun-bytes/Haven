import React, { useEffect } from 'react';
import { CheckCircle2, AlertTriangle, AlertCircle, X } from 'lucide-react';

export default function Toast({
  message,
  type = 'success', // 'success', 'warning', 'error', 'info'
  onClose,
  duration = 4000,
}) {
  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => {
      onClose();
    }, duration);
    return () => clearTimeout(timer);
  }, [message, duration, onClose]);

  if (!message) return null;

  const typeConfig = {
    success: {
      bg: 'rgba(7, 26, 21, 0.95)',
      border: 'rgba(34, 197, 94, 0.4)',
      text: '#86EFAC',
      icon: <CheckCircle2 size={18} color="#22C55E" />
    },
    warning: {
      bg: 'rgba(31, 23, 7, 0.95)',
      border: 'rgba(245, 158, 11, 0.4)',
      text: '#FCD34D',
      icon: <AlertTriangle size={18} color="#F59E0B" />
    },
    error: {
      bg: 'rgba(31, 11, 11, 0.95)',
      border: 'rgba(249, 112, 102, 0.4)',
      text: '#FCA5A5',
      icon: <AlertCircle size={18} color="#F97066" />
    },
    info: {
      bg: 'rgba(7, 21, 31, 0.95)',
      border: 'rgba(45, 212, 191, 0.4)',
      text: '#CCFBF1',
      icon: <CheckCircle2 size={18} color="#2DD4BF" />
    }
  }[type] || typeConfig.info;

  return (
    <div
      role="status"
      aria-live="polite"
      style={{
        position: 'fixed',
        bottom: '24px',
        right: '24px',
        zIndex: 2000,
        backgroundColor: typeConfig.bg,
        border: `1px solid ${typeConfig.border}`,
        borderRadius: 'var(--radius-sm)',
        boxShadow: '0 12px 32px rgba(0, 0, 0, 0.5)',
        padding: '12px 18px',
        display: 'flex',
        alignItems: 'center',
        gap: '12px',
        color: typeConfig.text,
        fontSize: '13px',
        fontFamily: 'var(--font-sg)',
        fontWeight: 500,
        animation: 'toastSlide 0.25s var(--ease-expo)',
        backdropFilter: 'blur(12px)',
        maxWidth: '420px',
      }}
    >
      {typeConfig.icon}
      <span style={{ flex: 1 }}>{message}</span>
      <button
        type="button"
        onClick={onClose}
        aria-label="Dismiss toast"
        style={{
          background: 'none',
          border: 'none',
          color: 'inherit',
          cursor: 'pointer',
          padding: '2px',
          opacity: 0.7,
        }}
        onMouseEnter={(e) => (e.currentTarget.style.opacity = '1')}
        onMouseLeave={(e) => (e.currentTarget.style.opacity = '0.7')}
      >
        <X size={14} />
      </button>
    </div>
  );
}

import React from 'react';

export default function IconButton({
  icon,
  onClick,
  ariaLabel,
  title,
  variant = 'ghost',
  className = '',
  disabled = false,
  size = 'md',
  ...props
}) {
  const sizeStyles = {
    sm: { width: '32px', height: '32px', padding: '6px' },
    md: { width: '40px', height: '40px', padding: '8px' },
    lg: { width: '48px', height: '48px', padding: '12px' }
  }[size] || { width: '40px', height: '40px', padding: '8px' };

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={ariaLabel || title}
      title={title || ariaLabel}
      className={`icon-button ${className}`.trim()}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: 'var(--radius-pill)',
        border: '1px solid rgba(255, 255, 255, 0.12)',
        background: variant === 'solid' ? 'rgba(255, 255, 255, 0.12)' : 'rgba(255, 255, 255, 0.04)',
        color: '#FFFFFF',
        cursor: disabled ? 'not-allowed' : 'pointer',
        opacity: disabled ? 0.45 : 1,
        transition: 'all 0.2s cubic-bezier(0.16, 1, 0.3, 1)',
        ...sizeStyles,
      }}
      onMouseEnter={(e) => {
        if (!disabled) {
          e.currentTarget.style.background = 'rgba(45, 212, 191, 0.15)';
          e.currentTarget.style.borderColor = 'rgba(45, 212, 191, 0.4)';
          e.currentTarget.style.transform = 'translateY(-1px)';
        }
      }}
      onMouseLeave={(e) => {
        if (!disabled) {
          e.currentTarget.style.background = variant === 'solid' ? 'rgba(255, 255, 255, 0.12)' : 'rgba(255, 255, 255, 0.04)';
          e.currentTarget.style.borderColor = 'rgba(255, 255, 255, 0.12)';
          e.currentTarget.style.transform = 'translateY(0)';
        }
      }}
      {...props}
    >
      {icon}
    </button>
  );
}

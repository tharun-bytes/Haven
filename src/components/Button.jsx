import React from 'react';
import './Button.css';

/**
 * Reusable Button Component adhering to the Uiverse-inspired Option B design specification.
 */
export default function Button({
  children,
  onClick,
  type = 'button',
  variant = 'primary', // 'primary', 'secondary', 'danger', 'ghost', 'compact', 'sm'
  size = 'md', // 'sm', 'md'
  disabled = false,
  className = '',
  icon = null,
  ariaLabel = undefined,
  ...props
}) {
  const sizeClass = size === 'sm' ? 'ui-button--sm' : '';
  const variantClass = variant ? `ui-button--${variant}` : '';
  const combinedClass = `ui-button ${variantClass} ${sizeClass} ${className}`.trim();

  return (
    <button
      type={type}
      className={combinedClass}
      onClick={onClick}
      disabled={disabled}
      aria-label={ariaLabel}
      {...props}
    >
      <span>{children}</span>
      {icon && <span className="ui-button__icon">{icon}</span>}
    </button>
  );
}

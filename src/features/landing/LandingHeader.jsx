import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronDown, ArrowRight } from 'lucide-react';
import Button from '../../components/Button';

export default function LandingHeader({ onOpenMobileMenu, isMobileMenuOpen, onOpenContactModal }) {
  const navigate = useNavigate();
  const [openDropdown, setOpenDropdown] = useState(null); // 'resources' | 'benefits' | null
  const headerRef = useRef(null);

  useEffect(() => {
    function handleClickOutside(e) {
      if (headerRef.current && !headerRef.current.contains(e.target)) {
        setOpenDropdown(null);
      }
    }
    document.addEventListener('click', handleClickOutside);
    return () => document.removeEventListener('click', handleClickOutside);
  }, []);

  const toggleDropdown = (name, e) => {
    e.stopPropagation();
    setOpenDropdown((prev) => (prev === name ? null : name));
  };

  return (
    <header className="landing-header" ref={headerRef}>
      {/* Brand & Inward 4-Chevron SVG Logo */}
      <div className="landing-logo-group" onClick={() => navigate('/')}>
        <svg className="landing-logo-svg" viewBox="0 0 46 46" fill="none" aria-label="Heaven Brand Logo">
          <g stroke="#FFFFFF" strokeWidth="3" strokeLinecap="butt">
            {/* North */}
            <path d="M23 0V19.5 M14 10.2L23 19.2L32 10.2" />
            {/* East */}
            <path d="M46 23H26.5 M36.8 14L27.8 23L36.8 32" />
            {/* South */}
            <path d="M23 46V26.5 M32 35.8L23 26.8L14 35.8" />
            {/* West */}
            <path d="M0 23H19.5 M9.2 32L18.2 23L9.2 14" />
          </g>
        </svg>
        <span className="landing-brand-text">HAVEN</span>
      </div>

      {/* Desktop Navigation */}
      <nav className="landing-nav" aria-label="Main Navigation">
        <div className="landing-nav-item">
          <button
            type="button"
            className="landing-nav-link"
            onClick={() => navigate('/')}
          >
            Home
          </button>
        </div>

        {/* Resources Dropdown */}
        <div className="landing-nav-item">
          <button
            type="button"
            className="landing-nav-link"
            onClick={(e) => toggleDropdown('resources', e)}
            aria-expanded={openDropdown === 'resources'}
          >
            <span>Resources</span>
            <ChevronDown size={14} style={{ transform: openDropdown === 'resources' ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s' }} />
          </button>
          {openDropdown === 'resources' && (
            <div className="landing-dropdown">
              <button type="button" className="landing-dropdown-item" onClick={() => { setOpenDropdown(null); navigate('/dashboard/history'); }}>Documentation</button>
              <button type="button" className="landing-dropdown-item" onClick={() => { setOpenDropdown(null); navigate('/dashboard/incidents'); }}>Threat Reports</button>
              <button type="button" className="landing-dropdown-item" onClick={() => { setOpenDropdown(null); navigate('/dashboard/history'); }}>Changelog</button>
            </div>
          )}
        </div>

        {/* Benefits Dropdown */}
        <div className="landing-nav-item">
          <button
            type="button"
            className="landing-nav-link"
            onClick={(e) => toggleDropdown('benefits', e)}
            aria-expanded={openDropdown === 'benefits'}
          >
            <span>Benefits</span>
            <ChevronDown size={14} style={{ transform: openDropdown === 'benefits' ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s' }} />
          </button>
          {openDropdown === 'benefits' && (
            <div className="landing-dropdown">
              <button type="button" className="landing-dropdown-item" onClick={() => { setOpenDropdown(null); navigate('/dashboard/security'); }}>Continuous Monitoring</button>
              <button type="button" className="landing-dropdown-item" onClick={() => { setOpenDropdown(null); navigate('/dashboard/building'); }}>Access Control</button>
              <button type="button" className="landing-dropdown-item" onClick={() => { setOpenDropdown(null); navigate('/dashboard/safety'); }}>Incident Response</button>
            </div>
          )}
        </div>

        <div className="landing-nav-item">
          <button
            type="button"
            className="landing-nav-link"
            onClick={onOpenContactModal}
          >
            Contact
          </button>
        </div>
      </nav>

      {/* Header CTA - Option B Uiverse Design */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
        <Button
          variant="primary"
          size="sm"
          onClick={() => navigate('/dashboard')}
          icon={<ArrowRight size={14} />}
          className="landing-header-cta"
        >
          Secure system
        </Button>

        {/* Mobile Burger Toggle (1023px and below) */}
        <button
          type="button"
          className={`burger-btn ${isMobileMenuOpen ? 'is-open' : ''}`}
          onClick={onOpenMobileMenu}
          aria-label={isMobileMenuOpen ? 'Close menu' : 'Open menu'}
          aria-expanded={isMobileMenuOpen}
          aria-controls="mobile-nav-menu"
        >
          <span className="burger-bar burger-bar--1" />
          <span className="burger-bar burger-bar--2" />
          <span className="burger-bar burger-bar--3" />
        </button>
      </div>
    </header>
  );
}

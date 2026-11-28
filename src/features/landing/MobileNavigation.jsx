import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronDown, ArrowRight, X } from 'lucide-react';
import Button from '../../components/Button';

export default function MobileNavigation({ isOpen, onClose }) {
  const navigate = useNavigate();
  const [activeAccordion, setActiveAccordion] = useState(null); // 'resources' | 'benefits' | null

  useEffect(() => {
    function handleKeyDown(e) {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    }
    function handleResize() {
      if (window.innerWidth >= 1024 && isOpen) {
        onClose();
      }
    }
    if (isOpen) {
      window.addEventListener('keydown', handleKeyDown);
      window.addEventListener('resize', handleResize);
      document.body.style.overflow = 'hidden';
    }
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('resize', handleResize);
      document.body.style.overflow = '';
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const toggleAccordion = (name) => {
    setActiveAccordion((prev) => (prev === name ? null : name));
  };

  const handleNavigate = (path) => {
    onClose();
    navigate(path);
  };

  return (
    <div
      id="mobile-nav-menu"
      className="mobile-nav-overlay"
      role="dialog"
      aria-modal="true"
      aria-label="Mobile Navigation Menu"
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem' }}>
        <span className="mobile-nav-eyebrow">HEAVEN ARCHITECTURE & NAVIGATION</span>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close menu"
          style={{ color: '#FFFFFF', padding: '6px' }}
        >
          <X size={24} />
        </button>
      </div>

      <nav className="mobile-nav-list">
        {/* Home */}
        <div className="mobile-nav-row" onClick={() => handleNavigate('/')}>
          <span>Home</span>
        </div>

        {/* Resources Accordion */}
        <div>
          <div className="mobile-nav-row" onClick={() => toggleAccordion('resources')}>
            <span>Resources</span>
            <ChevronDown
              size={20}
              style={{
                transform: activeAccordion === 'resources' ? 'rotate(180deg)' : 'none',
                transition: 'transform 0.25s',
              }}
            />
          </div>
          {activeAccordion === 'resources' && (
            <div className="mobile-submenu">
              <span onClick={() => handleNavigate('/dashboard/history')}>Documentation</span>
              <span onClick={() => handleNavigate('/dashboard/incidents')}>Threat reports</span>
              <span onClick={() => handleNavigate('/dashboard/history')}>Changelog</span>
            </div>
          )}
        </div>

        {/* Benefits Accordion */}
        <div>
          <div className="mobile-nav-row" onClick={() => toggleAccordion('benefits')}>
            <span>Benefits</span>
            <ChevronDown
              size={20}
              style={{
                transform: activeAccordion === 'benefits' ? 'rotate(180deg)' : 'none',
                transition: 'transform 0.25s',
              }}
            />
          </div>
          {activeAccordion === 'benefits' && (
            <div className="mobile-submenu">
              <span onClick={() => handleNavigate('/dashboard/security')}>Continuous monitoring</span>
              <span onClick={() => handleNavigate('/dashboard/building')}>Access control</span>
              <span onClick={() => handleNavigate('/dashboard/safety')}>Incident response</span>
            </div>
          )}
        </div>

        {/* Direct Dashboard Link */}
        <div className="mobile-nav-row" onClick={() => handleNavigate('/dashboard')}>
          <span>Dashboard Overview</span>
        </div>
      </nav>

      {/* Footer CTA */}
      <div style={{ marginTop: 'auto', paddingTop: '2rem' }}>
        <Button
          variant="primary"
          style={{ width: '100%' }}
          onClick={() => handleNavigate('/dashboard')}
          icon={<ArrowRight size={16} />}
        >
          Secure system
        </Button>
      </div>
    </div>
  );
}

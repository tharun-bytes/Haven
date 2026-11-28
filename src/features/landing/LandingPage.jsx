import React, { useState, useEffect } from 'react';
import BackgroundVideo from './BackgroundVideo';
import LandingHeader from './LandingHeader';
import HeroSection from './HeroSection';
import MobileNavigation from './MobileNavigation';
import Modal from '../../components/Modal';
import Button from '../../components/Button';
import './landing.css';

export default function LandingPage() {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isContactModalOpen, setIsContactModalOpen] = useState(false);
  const [isArchModalOpen, setIsArchModalOpen] = useState(false);
  const [contactSubmitted, setContactSubmitted] = useState(false);

  useEffect(() => {
    document.title = 'Security built into every system layer — HEAVEN';
  }, []);

  const handleContactSubmit = (e) => {
    e.preventDefault();
    setContactSubmitted(true);
    setTimeout(() => {
      setContactSubmitted(false);
      setIsContactModalOpen(false);
    }, 2000);
  };

  return (
    <div className="landing-viewport">
      {/* Background Graded Atmosphere Video Plates */}
      <BackgroundVideo />
      <BackgroundVideo secondary />
      <div className="landing-scrim" />

      {/* Header */}
      <LandingHeader
        onOpenMobileMenu={() => setIsMobileMenuOpen(true)}
        isMobileMenuOpen={isMobileMenuOpen}
        onOpenContactModal={() => setIsContactModalOpen(true)}
      />

      {/* Main Hero Content */}
      <main className="landing-main">
        <HeroSection onOpenOverviewModal={() => setIsArchModalOpen(true)} />
      </main>

      {/* Responsive Fullscreen Mobile Menu */}
      <MobileNavigation
        isOpen={isMobileMenuOpen}
        onClose={() => setIsMobileMenuOpen(false)}
      />

      {/* Contact Section Dialog */}
      <Modal
        isOpen={isContactModalOpen}
        onClose={() => setIsContactModalOpen(false)}
        title="Contact Engineering & Deployment"
      >
        {contactSubmitted ? (
          <div style={{ textAlign: 'center', padding: '24px 0', color: '#86EFAC' }}>
            <h3 style={{ fontSize: '18px', marginBottom: '8px' }}>Request Received</h3>
            <p style={{ color: '#94A3B8', fontSize: '13px' }}>
              Your inquiry has been logged locally in demo mode. A representative will review your technical requirements.
            </p>
          </div>
        ) : (
          <form onSubmit={handleContactSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <p style={{ color: '#94A3B8', fontSize: '13px', margin: 0 }}>
              Initiate a consultation regarding camera-free Wi-Fi CSI sensing, building automation, and privacy-first safety integration.
            </p>
            <div>
              <label style={{ display: 'block', fontSize: '12px', fontFamily: 'var(--font-jb)', color: '#CBD5E1', marginBottom: '6px' }}>
                Full Name / Organization
              </label>
              <input
                type="text"
                required
                placeholder="Dr. Jordan Hayes, SecureFacilities Corp"
                style={{ width: '100%' }}
              />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '12px', fontFamily: 'var(--font-jb)', color: '#CBD5E1', marginBottom: '6px' }}>
                Deployment Context
              </label>
              <select style={{ width: '100%' }}>
                <option value="enterprise">Commercial Smart Building (Occupancy & Perimeter)</option>
                <option value="safety">Residential Elder Care & Fall Safety</option>
                <option value="defense">Restricted Access & Server Vault Defense</option>
              </select>
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '12px' }}>
              <Button variant="ghost" size="sm" onClick={() => setIsContactModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" size="sm">
                Submit Inquiry
              </Button>
            </div>
          </form>
        )}
      </Modal>

      {/* System Architecture Modal */}
      <Modal
        isOpen={isArchModalOpen}
        onClose={() => setIsArchModalOpen(false)}
        title="Heaven Multi-Layer Architecture"
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', fontSize: '13px', color: '#CBD5E1' }}>
          <div style={{ padding: '12px', borderRadius: 'var(--radius-sm)', background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)' }}>
            <strong style={{ color: '#2DD4BF', display: 'block', marginBottom: '4px' }}>Layer 1 — RF Physical Transceivers</strong>
            Ambient 802.11n Wi-Fi Channel State Information (CSI) measures fine-grained multipath wave interference across 52 subcarrier bins without optical lenses.
          </div>
          <div style={{ padding: '12px', borderRadius: 'var(--radius-sm)', background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)' }}>
            <strong style={{ color: '#2DD4BF', display: 'block', marginBottom: '4px' }}>Layer 2 — Edge Disturbance Engine</strong>
            Continuous variance window analysis (60s watch envelopes) computes motility baselines, distinguishing benign movement from sudden fall disturbances or unauthorized breaches.
          </div>
          <div style={{ padding: '12px', borderRadius: 'var(--radius-sm)', background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)' }}>
            <strong style={{ color: '#2DD4BF', display: 'block', marginBottom: '4px' }}>Layer 3 — Unified Triage & Escalation</strong>
            Tri-pillar dashboard coordinates Security monitoring, Smart-Building occupancy, and Personal Safety under a single high-contrast interface.
          </div>
        </div>
      </Modal>
    </div>
  );
}

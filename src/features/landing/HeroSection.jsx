import React from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Layers } from 'lucide-react';
import Button from '../../components/Button';

export default function HeroSection({ onOpenOverviewModal }) {
  const navigate = useNavigate();

  return (
    <div className="hero-content">
      {/* Category Eyebrow Badge */}
      <div className="hero-badge animate-badge">
        <span className="hero-badge-dot" />
        <span>General-Purpose Security & Spatial Monitoring</span>
      </div>

      {/* Semantic Headline with overflow masked lines */}
      <h1 className="hero-h1">
        <span className="hero-line">
          <span className="hero-line-inner">Security built into</span>
        </span>
        <span className="hero-line">
          <span className="hero-line-inner">every system layer</span>
        </span>
      </h1>

      {/* Descriptive Subcopy */}
      <p className="hero-subcopy">
        Engineered to stay resilient, controlled,<br />
        and uncompromised across any physical environment.
      </p>

      {/* Hero Action CTAs */}
      <div className="hero-actions">
        <Button
          variant="primary"
          onClick={() => navigate('/dashboard')}
          icon={<ArrowRight size={16} />}
          className="hero-primary-cta"
        >
          Access Dashboard
        </Button>

        <Button
          variant="ghost"
          onClick={onOpenOverviewModal}
          icon={<Layers size={16} />}
          className="hero-secondary-cta"
        >
          View System Architecture
        </Button>
      </div>
    </div>
  );
}

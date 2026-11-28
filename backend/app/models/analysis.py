"""Event analysis and classification persistence model."""
from datetime import datetime, timezone
from sqlalchemy import Column, String, DateTime, Float, ForeignKey, Boolean, Text
from sqlalchemy.orm import relationship
from app.database import Base


class EventAnalysis(Base):
    """Persistent record of rule-based and AI-assisted event evaluation."""

    __tablename__ = "event_analyses"

    id = Column(String(50), primary_key=True, index=True)
    event_id = Column(
        String(50),
        ForeignKey("events.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    area_id = Column(
        String(50),
        ForeignKey("monitored_areas.id", ondelete="SET NULL"),
        nullable=True,
    )

    # Classification & Evidence
    classification = Column(String(50), nullable=False)  # Normal, Potential Anomaly, Unknown / Insufficient Data
    confidence = Column(Float, nullable=True)  # Only populated when meaningfully justified
    data_quality_status = Column(String(50), nullable=False, default="valid")  # valid, stale, insufficient_data, unsupported_sensor, degraded
    evidence = Column(Text, nullable=False)
    reasoning = Column(Text, nullable=True)
    limitations = Column(Text, nullable=True)

    # Rule Information
    rule_id = Column(String(100), nullable=True)
    rule_name = Column(String(200), nullable=True)

    # AI-assisted evaluation flags
    ai_assisted = Column(Boolean, default=False, nullable=False)
    ai_provider = Column(String(50), nullable=True)
    ai_summary = Column(Text, nullable=True)
    ai_interpretation = Column(Text, nullable=True)

    # Human Review & Operators
    human_review_required = Column(Boolean, default=False, nullable=False)
    human_review_status = Column(String(50), default="Pending", nullable=False)  # Pending, Reviewed, Dismissed
    human_review_notes = Column(Text, nullable=True)

    # Action & Incident Recommendations
    recommended_action = Column(String(500), nullable=False)
    recommended_alert = Column(Boolean, default=False, nullable=False)
    alert_id = Column(
        String(50),
        ForeignKey("alerts.id", ondelete="SET NULL"),
        nullable=True,
    )

    # Timestamps
    processed_at = Column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        nullable=False,
    )
    created_at = Column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        nullable=False,
    )

    # Relationships
    event = relationship("Event", back_populates="analyses")
    area = relationship("MonitoredArea")
    alert = relationship("Alert")

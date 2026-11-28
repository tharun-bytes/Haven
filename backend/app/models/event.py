"""Activity and security event database model."""
from datetime import datetime, timezone
from sqlalchemy import Column, String, DateTime, Float, ForeignKey
from sqlalchemy.orm import relationship
from app.database import Base


class Event(Base):
    """Activity and operational event record."""

    __tablename__ = "events"

    id = Column(String(50), primary_key=True, index=True)
    category = Column(String(50), nullable=False)  # Security, Monitoring, Access, System
    description = Column(String(500), nullable=False)
    area_id = Column(String(50), ForeignKey("monitored_areas.id", ondelete="SET NULL"), nullable=True)
    source = Column(String(120), nullable=False, default="Manual Operator Entry")
    timestamp = Column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        nullable=False,
    )
    severity = Column(String(30), nullable=False, default="Low")  # Low, Medium, High, Critical
    review_status = Column(String(30), nullable=False, default="Normal")  # Normal, New, Under Review, Resolved

    # Optional fields for future AI compatibility
    confidence = Column(Float, nullable=True)
    uncertainty = Column(Float, nullable=True)

    created_at = Column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        nullable=False,
    )

    # Relationships
    area = relationship("MonitoredArea", back_populates="events")
    alerts = relationship("Alert", back_populates="event")
    analyses = relationship("EventAnalysis", back_populates="event", cascade="all, delete-orphan")

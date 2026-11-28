"""Alert and incident database model."""
from datetime import datetime, timezone
from sqlalchemy import Column, String, DateTime, ForeignKey, Text
from sqlalchemy.orm import relationship
from app.database import Base


class Alert(Base):
    """Actionable alert or security incident requiring operator triage."""

    __tablename__ = "alerts"

    id = Column(String(50), primary_key=True, index=True)
    event_id = Column(String(50), ForeignKey("events.id", ondelete="SET NULL"), nullable=True)
    title = Column(String(200), nullable=False)
    description = Column(String(500), nullable=False)
    severity = Column(String(30), nullable=False, default="Medium")  # Low, Medium, High, Critical
    status = Column(String(30), nullable=False, default="New")  # New, Under Review, Resolved
    area_id = Column(String(50), ForeignKey("monitored_areas.id", ondelete="SET NULL"), nullable=True)
    assigned_to = Column(String(120), nullable=True, default="Security Operator")
    evidence = Column(Text, nullable=True)
    resolution_notes = Column(Text, nullable=True)

    created_at = Column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        nullable=False,
    )
    updated_at = Column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
        nullable=False,
    )

    # Relationships
    area = relationship("MonitoredArea", back_populates="alerts")
    event = relationship("Event", back_populates="alerts")

"""Monitored area database model."""
from datetime import datetime, timezone
from sqlalchemy import Column, String, Boolean, DateTime
from sqlalchemy.orm import relationship
from app.database import Base


class MonitoredArea(Base):
    """Monitored physical area or zone in the facility."""

    __tablename__ = "monitored_areas"

    id = Column(String(50), primary_key=True, index=True)
    name = Column(String(120), nullable=False)
    description = Column(String(500), nullable=True)
    type = Column(String(80), nullable=False, default="General Space")
    is_active = Column(Boolean, default=True, nullable=False)
    is_restricted = Column(Boolean, default=False, nullable=False)
    security_policy = Column(String(200), default="Standard Access", nullable=False)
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
    sensors = relationship("Sensor", back_populates="area", cascade="all, delete-orphan")
    events = relationship("Event", back_populates="area")
    alerts = relationship("Alert", back_populates="area")

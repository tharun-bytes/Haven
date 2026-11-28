"""Sensor registry database model."""
from datetime import datetime, timezone
from sqlalchemy import Column, String, DateTime, ForeignKey, Text
from sqlalchemy.orm import relationship
from app.database import Base


class Sensor(Base):
    """Registered hardware sensor record."""

    __tablename__ = "sensors"

    id = Column(String(50), primary_key=True, index=True)
    name = Column(String(120), nullable=False)
    sensor_type = Column(String(50), nullable=False)  # esp32_csi, pir_motion, mmwave_radar
    area_id = Column(String(50), ForeignKey("monitored_areas.id", ondelete="SET NULL"), nullable=True)

    # Honest lifecycle states:
    # connection_status: 'not_configured' | 'disconnected' | 'connected'
    # data_freshness: 'data_unavailable' | 'stale_data' | 'live'
    # registration_status: 'registered' | 'pending' | 'decommissioned'
    registration_status = Column(String(50), default="registered", nullable=False)
    connection_status = Column(String(50), default="not_configured", nullable=False)
    data_freshness = Column(String(50), default="data_unavailable", nullable=False)

    # Strictly null when no verified transmission has occurred
    last_communication_at = Column(DateTime(timezone=True), nullable=True)
    last_data_received_at = Column(DateTime(timezone=True), nullable=True)

    device_metadata = Column(Text, nullable=True)  # JSON-encoded metadata when actually provided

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
    area = relationship("MonitoredArea", back_populates="sensors")

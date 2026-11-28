"""Pydantic schemas for Sensor Registry validation and serialization."""
from datetime import datetime
from typing import Optional, Literal
from pydantic import BaseModel, Field, ConfigDict, field_validator

VALID_SENSOR_TYPES = {"esp32_csi", "pir_motion", "mmwave_radar"}
VALID_CONNECTION_STATUSES = {"not_configured", "disconnected", "connected"}
VALID_DATA_FRESHNESS = {"data_unavailable", "stale_data", "live"}
VALID_REG_STATUSES = {"registered", "pending", "decommissioned"}


class SensorBase(BaseModel):
    name: str = Field(..., min_length=1, max_length=120)
    sensor_type: str = Field(..., description="esp32_csi, pir_motion, or mmwave_radar")
    area_id: Optional[str] = Field(None, max_length=50)

    @field_validator("sensor_type")
    @classmethod
    def validate_sensor_type(cls, v: str) -> str:
        cleaned = v.strip().lower()
        if cleaned not in VALID_SENSOR_TYPES:
            raise ValueError(
                f"Invalid sensor_type '{v}'. Permitted types are: {', '.join(sorted(VALID_SENSOR_TYPES))}"
            )
        return cleaned


class SensorCreate(SensorBase):
    id: Optional[str] = Field(None, max_length=50)
    registration_status: str = Field("registered", max_length=50)
    connection_status: str = Field("not_configured", max_length=50)
    data_freshness: str = Field("data_unavailable", max_length=50)
    device_metadata: Optional[str] = None

    @field_validator("connection_status")
    @classmethod
    def validate_conn_status(cls, v: str) -> str:
        cleaned = v.strip().lower()
        if cleaned not in VALID_CONNECTION_STATUSES:
            raise ValueError(
                f"Invalid connection_status '{v}'. Permitted: {', '.join(sorted(VALID_CONNECTION_STATUSES))}"
            )
        return cleaned

    @field_validator("data_freshness")
    @classmethod
    def validate_freshness(cls, v: str) -> str:
        cleaned = v.strip().lower()
        if cleaned not in VALID_DATA_FRESHNESS:
            raise ValueError(
                f"Invalid data_freshness '{v}'. Permitted: {', '.join(sorted(VALID_DATA_FRESHNESS))}"
            )
        return cleaned


class SensorUpdate(BaseModel):
    name: Optional[str] = Field(None, min_length=1, max_length=120)
    area_id: Optional[str] = Field(None, max_length=50)
    registration_status: Optional[str] = None
    connection_status: Optional[str] = None
    data_freshness: Optional[str] = None
    last_communication_at: Optional[datetime] = None
    last_data_received_at: Optional[datetime] = None
    device_metadata: Optional[str] = None

    @field_validator("connection_status")
    @classmethod
    def validate_conn_status(cls, v: Optional[str]) -> Optional[str]:
        if v is not None:
            cleaned = v.strip().lower()
            if cleaned not in VALID_CONNECTION_STATUSES:
                raise ValueError(
                    f"Invalid connection_status '{v}'. Permitted: {', '.join(sorted(VALID_CONNECTION_STATUSES))}"
                )
            return cleaned
        return v

    @field_validator("data_freshness")
    @classmethod
    def validate_freshness(cls, v: Optional[str]) -> Optional[str]:
        if v is not None:
            cleaned = v.strip().lower()
            if cleaned not in VALID_DATA_FRESHNESS:
                raise ValueError(
                    f"Invalid data_freshness '{v}'. Permitted: {', '.join(sorted(VALID_DATA_FRESHNESS))}"
                )
            return cleaned
        return v


class SensorResponse(BaseModel):
    id: str
    name: str
    sensor_type: str
    area_id: Optional[str] = None
    area_name: Optional[str] = None
    registration_status: str
    connection_status: str
    data_freshness: str
    last_communication_at: Optional[datetime] = None
    last_data_received_at: Optional[datetime] = None
    device_metadata: Optional[str] = None
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)

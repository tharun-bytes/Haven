"""Pydantic schemas for Activity and Security Events."""
from datetime import datetime
from typing import Optional, List
from pydantic import BaseModel, Field, ConfigDict, field_validator

VALID_EVENT_CATEGORIES = {"Security", "Monitoring", "Motion", "Access", "System"}
VALID_SEVERITIES = {"Low", "Medium", "High", "Critical"}
VALID_EVENT_STATUSES = {"Normal", "New", "Under Review", "Resolved"}


class EventBase(BaseModel):
    category: str = Field(..., max_length=50)
    description: str = Field(..., min_length=1, max_length=500)
    area_id: Optional[str] = Field(None, max_length=50)
    sensor_id: Optional[str] = Field(None, max_length=50)
    source: str = Field("Manual Operator Entry", max_length=120)
    severity: str = Field("Low", max_length=30)
    review_status: str = Field("Normal", max_length=30)
    confidence: Optional[float] = Field(None, ge=0.0, le=1.0)
    uncertainty: Optional[float] = Field(None, ge=0.0, le=1.0)

    @field_validator("category")
    @classmethod
    def validate_category(cls, v: str) -> str:
        for c in VALID_EVENT_CATEGORIES:
            if v.strip().lower() == c.lower():
                return c
        raise ValueError(f"Invalid category '{v}'. Permitted: {', '.join(sorted(VALID_EVENT_CATEGORIES))}")

    @field_validator("severity")
    @classmethod
    def validate_severity(cls, v: str) -> str:
        for s in VALID_SEVERITIES:
            if v.strip().lower() == s.lower():
                return s
        raise ValueError(f"Invalid severity '{v}'. Permitted: {', '.join(sorted(VALID_SEVERITIES))}")


class EventCreate(EventBase):
    id: Optional[str] = Field(None, max_length=50)
    timestamp: Optional[datetime] = None


class EventResponse(EventBase):
    id: str
    timestamp: datetime
    area_name: Optional[str] = None
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class EventListResponse(BaseModel):
    items: List[EventResponse]
    total: int
    page: int
    page_size: int
    pages: int

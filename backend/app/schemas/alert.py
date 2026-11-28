"""Pydantic schemas for Alerts and Incidents."""
from datetime import datetime
from typing import Optional, List
from pydantic import BaseModel, Field, ConfigDict, field_validator

VALID_ALERT_STATUSES = {"New", "Under Review", "Resolved"}
VALID_ALERT_SEVERITIES = {"Low", "Medium", "High", "Critical"}


class AlertBase(BaseModel):
    title: str = Field(..., min_length=1, max_length=200)
    description: str = Field(..., min_length=1, max_length=500)
    severity: str = Field("Medium", max_length=30)
    status: str = Field("New", max_length=30)
    area_id: Optional[str] = Field(None, max_length=50)
    assigned_to: Optional[str] = Field("Security Operator", max_length=120)
    evidence: Optional[str] = None
    resolution_notes: Optional[str] = None

    @field_validator("status")
    @classmethod
    def validate_status(cls, v: str) -> str:
        for st in VALID_ALERT_STATUSES:
            if v.strip().lower() == st.lower():
                return st
        raise ValueError(f"Invalid alert status '{v}'. Permitted: {', '.join(sorted(VALID_ALERT_STATUSES))}")

    @field_validator("severity")
    @classmethod
    def validate_severity(cls, v: str) -> str:
        for s in VALID_ALERT_SEVERITIES:
            if v.strip().lower() == s.lower():
                return s
        raise ValueError(f"Invalid severity '{v}'. Permitted: {', '.join(sorted(VALID_ALERT_SEVERITIES))}")


class AlertCreate(AlertBase):
    id: Optional[str] = Field(None, max_length=50)
    event_id: Optional[str] = Field(None, max_length=50)


class AlertUpdate(BaseModel):
    title: Optional[str] = Field(None, min_length=1, max_length=200)
    description: Optional[str] = Field(None, min_length=1, max_length=500)
    severity: Optional[str] = Field(None, max_length=30)
    status: Optional[str] = Field(None, max_length=30)
    assigned_to: Optional[str] = Field(None, max_length=120)
    evidence: Optional[str] = None
    resolution_notes: Optional[str] = None

    @field_validator("status")
    @classmethod
    def validate_status(cls, v: Optional[str]) -> Optional[str]:
        if v is not None:
            for st in VALID_ALERT_STATUSES:
                if v.strip().lower() == st.lower():
                    return st
            raise ValueError(f"Invalid alert status '{v}'. Permitted: {', '.join(sorted(VALID_ALERT_STATUSES))}")
        return v


class AlertResponse(AlertBase):
    id: str
    event_id: Optional[str] = None
    area_name: Optional[str] = None
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)


class AlertListResponse(BaseModel):
    items: List[AlertResponse]
    total: int
    page: int
    page_size: int
    pages: int

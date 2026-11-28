"""Pydantic schemas for Monitored Area validation and serialization."""
from datetime import datetime
from typing import Optional
from pydantic import BaseModel, Field, ConfigDict


class AreaBase(BaseModel):
    name: str = Field(..., min_length=1, max_length=120)
    description: Optional[str] = Field(None, max_length=500)
    type: str = Field("General Space", max_length=80)
    is_active: bool = True
    is_restricted: bool = False
    security_policy: str = Field("Standard Access", max_length=200)


class AreaCreate(AreaBase):
    id: Optional[str] = Field(None, max_length=50)


class AreaUpdate(BaseModel):
    name: Optional[str] = Field(None, min_length=1, max_length=120)
    description: Optional[str] = Field(None, max_length=500)
    type: Optional[str] = Field(None, max_length=80)
    is_active: Optional[bool] = None
    is_restricted: Optional[bool] = None
    security_policy: Optional[str] = Field(None, max_length=200)


class AreaResponse(AreaBase):
    id: str
    sensors_count: int = 0
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)

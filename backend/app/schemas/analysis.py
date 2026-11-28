"""Pydantic schemas for Event Analysis and Processing."""
from datetime import datetime
from typing import Optional, List, Dict, Any
from pydantic import BaseModel, Field, ConfigDict, field_validator

VALID_CLASSIFICATIONS = {"Normal", "Potential Anomaly", "Unknown / Insufficient Data"}
VALID_DATA_QUALITY_STATUSES = {"valid", "stale", "insufficient_data", "unsupported_sensor", "degraded"}
VALID_REVIEW_STATUSES = {"Pending", "Reviewed", "Dismissed"}


class EventEvaluationRequest(BaseModel):
    """Request to evaluate an event (either existing by ID or transient payload)."""
    event_id: Optional[str] = Field(None, description="ID of existing event in database")
    category: Optional[str] = Field(None, max_length=50, description="Category if evaluating transient event")
    description: Optional[str] = Field(None, max_length=500, description="Description if evaluating transient event")
    area_id: Optional[str] = Field(None, max_length=50)
    source: Optional[str] = Field(None, max_length=120)
    severity: Optional[str] = Field(None, max_length=30)
    measurements: Optional[Dict[str, Any]] = Field(None, description="Raw telemetry or sensor measurements")
    timestamp: Optional[datetime] = Field(None, description="Observation timestamp")
    use_ai: bool = Field(False, description="Whether to request optional AI assistance")
    persist: bool = Field(True, description="Whether to persist the analysis record")


class EventAnalysisBase(BaseModel):
    classification: str = Field(..., description="Classification category")
    confidence: Optional[float] = Field(None, ge=0.0, le=1.0, description="Justified confidence score or null")
    data_quality_status: str = Field("valid", description="Quality of source telemetry")
    evidence: str = Field(..., description="Explanation of evidence used for assessment")
    reasoning: Optional[str] = Field(None, description="Detailed reasoning and rule rationale")
    limitations: Optional[str] = Field(None, description="Data-quality boundaries and limitations")
    rule_id: Optional[str] = Field(None, max_length=100)
    rule_name: Optional[str] = Field(None, max_length=200)
    ai_assisted: bool = Field(False)
    ai_provider: Optional[str] = Field(None, max_length=50)
    ai_summary: Optional[str] = None
    ai_interpretation: Optional[str] = None
    human_review_required: bool = Field(False)
    human_review_status: str = Field("Pending")
    human_review_notes: Optional[str] = None
    recommended_action: str = Field(..., max_length=500)
    recommended_alert: bool = Field(False)
    alert_id: Optional[str] = Field(None, max_length=50)

    @field_validator("classification")
    @classmethod
    def validate_classification(cls, v: str) -> str:
        for c in VALID_CLASSIFICATIONS:
            if v.strip().lower() == c.lower():
                return c
        raise ValueError(
            f"Invalid classification '{v}'. Permitted: {', '.join(sorted(VALID_CLASSIFICATIONS))}"
        )

    @field_validator("data_quality_status")
    @classmethod
    def validate_data_quality(cls, v: str) -> str:
        for q in VALID_DATA_QUALITY_STATUSES:
            if v.strip().lower() == q.lower():
                return q
        raise ValueError(
            f"Invalid data_quality_status '{v}'. Permitted: {', '.join(sorted(VALID_DATA_QUALITY_STATUSES))}"
        )


class EventAnalysisResponse(EventAnalysisBase):
    id: str
    event_id: str
    area_id: Optional[str] = None
    area_name: Optional[str] = None
    processed_at: datetime
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class AnalysisReviewUpdate(BaseModel):
    status: str = Field(..., description="Target review status: 'Reviewed' or 'Dismissed'")
    notes: Optional[str] = Field(None, max_length=500, description="Review notes from operator")
    reviewed_by: Optional[str] = Field("Security Operator", max_length=120)

    @field_validator("status")
    @classmethod
    def validate_review_status(cls, v: str) -> str:
        if v.strip() not in {"Reviewed", "Dismissed"}:
            raise ValueError("status must be either 'Reviewed' or 'Dismissed'")
        return v.strip()


class AnalysisListResponse(BaseModel):
    items: List[EventAnalysisResponse]
    total: int
    page: int
    page_size: int
    pages: int


class ProcessingStatusResponse(BaseModel):
    engine_version: str
    rules_loaded_count: int
    ai_provider_configured: bool
    ai_provider_name: str
    stale_threshold_seconds: int
    total_analyses_count: int
    pending_review_count: int

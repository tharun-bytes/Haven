"""Pydantic schemas for Dataset Inspection, Quality, Backup, and Cleaning."""
from datetime import datetime
from typing import Dict, List, Optional
from pydantic import BaseModel, Field


class BackupResponse(BaseModel):
    """Result of a verified SQLite database backup."""

    backup_path: str
    database_path: str
    size_bytes: int
    integrity_check: str
    table_counts: Dict[str, int]
    created_at: datetime


class DuplicateGroupSummary(BaseModel):
    """Summary of a duplicate event or repetitive alert group."""

    signature: str
    count: int
    excess_count: int
    sample_id: str
    area_id: Optional[str] = None
    source_or_status: Optional[str] = None
    first_seen: Optional[datetime] = None
    last_seen: Optional[datetime] = None


class SensorQualityItem(BaseModel):
    """Per-sensor data quality and telemetry completeness metrics."""

    sensor_id: str
    sensor_name: str
    sensor_type: str
    area_id: Optional[str] = None
    connection_status: str
    data_freshness: str
    last_data_received_at: Optional[datetime] = None
    last_communication_at: Optional[datetime] = None
    age_seconds: Optional[float] = None
    total_related_events: int
    valid_events: int
    duplicate_events: int
    incomplete_events: int
    out_of_range_events: int = 0
    zero_value_events: int = 0
    quality_percentage: Optional[float] = None
    flag_reasons: List[str] = Field(default_factory=list)


class QualityTrendPoint(BaseModel):
    """Historical data-quality trend bucket."""

    bucket: str
    total_events: int
    valid_events: int
    duplicate_events: int
    quality_percentage: float


class DatasetQualitySummary(BaseModel):
    """Core dataset health metrics across all persisted tables."""

    total_records: int
    total_events: int
    total_alerts: int
    total_analyses: int
    total_sensors: int
    total_areas: int
    valid_records: int
    duplicate_events: int
    near_duplicate_motion_events: int
    repetitive_alerts: int
    invalid_records: int
    missing_measurements: int
    stale_records: int
    demo_test_records: int
    orphaned_references: int
    completeness_percentage: Optional[float] = None
    dataset_quality_percentage: Optional[float] = None


class HistoricalCoverageSummary(BaseModel):
    """Actual historical timestamp coverage and zone counts from stored records."""

    earliest_event_at: Optional[datetime] = None
    latest_event_at: Optional[datetime] = None
    coverage_hours: Optional[float] = None
    zone_counts: Dict[str, int] = Field(default_factory=dict)


class DatasetInspectionReport(BaseModel):
    """Detailed non-destructive dataset inspection and quality report."""

    inspected_at: datetime
    database_url: str
    summary: DatasetQualitySummary
    coverage: HistoricalCoverageSummary
    source_breakdown: Dict[str, int]
    category_breakdown: Dict[str, int]
    alert_status_breakdown: Dict[str, int]
    duplicate_event_groups: List[DuplicateGroupSummary]
    repetitive_alert_groups: List[DuplicateGroupSummary]
    sensor_quality: List[SensorQualityItem]
    quality_trends: List[QualityTrendPoint]
    recommendations: List[str]


class CleanupPreviewRequest(BaseModel):
    """Options for generating a non-destructive cleanup preview (dry-run)."""

    deduplicate_exact_events: bool = True
    deduplicate_near_motion_events: bool = True
    motion_window_seconds: int = Field(default=10, ge=1, le=300)
    deduplicate_repetitive_alerts: bool = True
    remove_demo_test_records: bool = False
    remove_invalid_records: bool = False
    preserve_genuine_observations: bool = True


class CleanupPreviewResponse(BaseModel):
    """Non-destructive dry-run cleanup preview showing exact impact."""

    dry_run: bool = True
    generated_at: datetime
    options: CleanupPreviewRequest
    events_before: int
    events_to_remove: int
    events_after: int
    alerts_before: int
    alerts_to_remove: int
    alerts_after: int
    analyses_before: int
    analyses_to_remove: int
    analyses_after: int
    preserved_genuine_events: int
    sample_event_ids_to_remove: List[str]
    sample_alert_ids_to_remove: List[str]
    warnings: List[str]


class CleanupExecuteRequest(CleanupPreviewRequest):
    """Approval-gated cleanup execution request."""

    confirm_execute: bool = Field(
        default=False,
        description="Must be explicitly set to true to perform any database modification.",
    )
    create_backup_first: bool = True


class CleanupExecuteResponse(BaseModel):
    """Cleanup execution report."""

    executed: bool
    backup: Optional[BackupResponse] = None
    events_removed: int
    alerts_removed: int
    analyses_removed: int
    events_remaining: int
    alerts_remaining: int
    analyses_remaining: int
    executed_at: datetime
    message: str

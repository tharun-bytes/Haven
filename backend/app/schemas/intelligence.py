"""Pydantic schemas for Event Intelligence, Multi-Sensor Correlation, and Advanced Analytics."""
from datetime import datetime
from typing import Dict, List, Optional
from pydantic import BaseModel, Field


class ActivityEpisode(BaseModel):
    """Consecutive events in the same area grouped into a single activity episode."""

    episode_id: str
    area_id: Optional[str] = None
    area_name: Optional[str] = None
    start_time: datetime
    end_time: datetime
    duration_seconds: float
    event_count: int
    peak_csi: Optional[float] = None
    avg_rssi: Optional[float] = None
    max_severity: str
    dominant_source: str
    sources: List[str]
    event_ids: List[str]
    summary: str


class CorrelatedAlertGroup(BaseModel):
    """Correlated alert cluster highlighting duplicate suppression."""

    group_id: str
    canonical_alert_id: str
    title: str
    area_id: Optional[str] = None
    status: str
    severity: str
    total_occurrences: int
    suppressed_duplicates: int
    first_seen: datetime
    last_seen: datetime
    explanation_factors: List[str]


class MultiSensorCorrelationSummary(BaseModel):
    """Agreement metrics across ESP32 CSI, PIR, and mmWave Radar observations."""

    total_hardware_events: int
    csi_only_events: int
    csi_plus_pir_events: int
    csi_plus_radar_events: int
    triple_fusion_events: int
    multi_sensor_agreement_rate: Optional[float] = None


class StatisticalAnomalyItem(BaseModel):
    """Statistical anomaly detection result (distinct from raw measurements)."""

    event_id: str
    timestamp: datetime
    area_id: Optional[str] = None
    raw_csi: float
    z_score: float
    baseline_mean: float
    baseline_std: float
    severity: str
    method: str = "statistical_zscore"
    is_ai_prediction: bool = False
    explanation: str


class PredictiveSensorHealthItem(BaseModel):
    """Predictive sensor health assessment grounded in observed telemetry."""

    sensor_id: str
    sensor_name: str
    sensor_type: str
    health_status: str  # Healthy, Degrading, Stale / Attention Needed
    age_seconds: Optional[float] = None
    duplicate_rate_pct: Optional[float] = None
    rssi_std_dev: Optional[float] = None
    risk_factors: List[str] = Field(default_factory=list)


class SpatialHeatmapCell(BaseModel):
    """Zone x Hour activity intensity cell from actual stored zone records."""

    zone: str
    hour_bucket: str
    event_count: int
    avg_csi: Optional[float] = None


class AutomatedReportSummary(BaseModel):
    """Deterministic daily or weekly report grounded strictly in DB records."""

    period: str  # daily, weekly
    bucket: str
    total_events: int
    motion_events: int
    anomaly_events: int
    open_alerts: int
    narrative: str


class IntelligenceOverviewResponse(BaseModel):
    """Unified Phase 6 Event Intelligence & Advanced Analytics payload."""

    generated_at: datetime
    episodes: List[ActivityEpisode]
    correlated_alerts: List[CorrelatedAlertGroup]
    multi_sensor_correlation: MultiSensorCorrelationSummary
    statistical_anomalies: List[StatisticalAnomalyItem]
    predictive_sensor_health: List[PredictiveSensorHealthItem]
    spatial_heatmap: List[SpatialHeatmapCell]
    daily_reports: List[AutomatedReportSummary]
    weekly_reports: List[AutomatedReportSummary]

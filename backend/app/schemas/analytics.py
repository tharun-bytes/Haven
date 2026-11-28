"""Pydantic schemas for Signal Analytics, Statistical Graphs, and Time-Window Aggregations."""
from datetime import datetime
from typing import Dict, List, Optional
from pydantic import BaseModel


class SignalMeasurementPoint(BaseModel):
    """Single validated database measurement with statistical transforms."""

    event_id: str
    timestamp: datetime
    label: str
    source: str
    area_id: Optional[str] = None
    raw_csi_signal: Optional[float] = None
    rolling_avg_csi: Optional[float] = None
    median_filtered_csi: Optional[float] = None
    rolling_std_csi: Optional[float] = None
    baseline_delta: Optional[float] = None
    raw_mean_amp: Optional[float] = None
    rolling_avg_mean_amp: Optional[float] = None
    raw_rssi: Optional[int] = None
    rolling_avg_rssi: Optional[float] = None
    pir_active: Optional[int] = None
    radar_active: Optional[int] = None
    zone_label: Optional[str] = None
    has_missing_metrics: bool = False
    gap_seconds: Optional[float] = None
    is_gap_marker: bool = False


class MetricBaselineStats(BaseModel):
    """Summary statistics for a measured signal metric."""

    count: int
    mean: Optional[float] = None
    median: Optional[float] = None
    std_dev: Optional[float] = None
    min_val: Optional[float] = None
    max_val: Optional[float] = None


class AggregationBucket(BaseModel):
    """Time-windowed statistical aggregation (hourly, daily, or weekly)."""

    bucket: str
    event_count: int
    valid_measurement_count: int
    missing_measurement_count: int
    avg_csi: Optional[float] = None
    median_csi: Optional[float] = None
    std_csi: Optional[float] = None
    max_csi: Optional[float] = None
    avg_rssi: Optional[float] = None
    avg_mean_amp: Optional[float] = None
    motion_events: int
    anomaly_events: int


class ZoneActivitySummary(BaseModel):
    """Zone-level activity summary derived strictly from stored records."""

    zone: str
    event_count: int
    avg_csi: Optional[float] = None
    avg_rssi: Optional[float] = None


class SpatialLiveState(BaseModel):
    """Verified live X/Y state from connected hardware only (never fabricated)."""

    available: bool
    sensor_id: Optional[str] = None
    pos_x: Optional[float] = None
    pos_y: Optional[float] = None
    zone: Optional[str] = None
    vector: Optional[str] = None
    last_data_received_at: Optional[datetime] = None
    reason: Optional[str] = None


class SignalAnalyticsResponse(BaseModel):
    """Complete database-backed signal, RSSI, timeline, and spatial analytics."""

    generated_at: datetime
    total_events_inspected: int
    valid_measurement_events: int
    missing_measurement_events: int
    window_size: int
    gap_threshold_seconds: int
    csi_baseline: MetricBaselineStats
    mean_amp_baseline: MetricBaselineStats
    rssi_baseline: MetricBaselineStats
    series: List[SignalMeasurementPoint]
    hourly_aggregation: List[AggregationBucket]
    daily_aggregation: List[AggregationBucket]
    weekly_aggregation: List[AggregationBucket]
    zone_distribution: List[ZoneActivitySummary]
    spatial_live_state: SpatialLiveState

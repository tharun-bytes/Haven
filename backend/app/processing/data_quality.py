"""Data quality evaluation module for event telemetry and audit records."""
from datetime import datetime, timezone
from typing import Optional, Dict, Any, List
from dataclasses import dataclass, field
from app.config import settings


@dataclass
class DataQualityAssessment:
    """Outcome of data quality validation for an event."""
    status: str  # valid, stale, insufficient_data, unsupported_sensor, degraded
    is_valid: bool
    limitations: List[str] = field(default_factory=list)
    warnings: List[str] = field(default_factory=list)

    @property
    def limitations_text(self) -> Optional[str]:
        return "; ".join(self.limitations) if self.limitations else None


class DataQualityChecker:
    """Evaluates telemetry freshness, measurement completeness, and hardware validity."""

    def __init__(self, stale_threshold_seconds: Optional[int] = None):
        self.stale_threshold = stale_threshold_seconds or settings.haven_stale_threshold_seconds

    def check(
        self,
        event_timestamp: datetime,
        category: str,
        source: str,
        description: str,
        measurements: Optional[Dict[str, Any]] = None,
    ) -> DataQualityAssessment:
        limitations: List[str] = []
        warnings: List[str] = []
        now = datetime.now(timezone.utc)

        # 1. Staleness check
        ts = event_timestamp
        if ts.tzinfo is None:
            ts = ts.replace(tzinfo=timezone.utc)

        age_seconds = (now - ts).total_seconds()
        is_stale = age_seconds > self.stale_threshold

        if is_stale:
            limitations.append(
                f"Event timestamp ({ts.isoformat()}) is older than freshness threshold "
                f"({self.stale_threshold}s, elapsed: {int(age_seconds)}s). Assessment is time-degraded."
            )

        # 2. Unsupported / Unverified Hardware Check
        # Allow Stage 5 physical hardware telemetry when hardware_verified=True is passed in measurements
        source_lower = (source or "").lower()
        desc_lower = (description or "").lower()

        claims_csi = "csi" in source_lower or "csi" in desc_lower or "subcarrier" in desc_lower
        is_hw_verified = isinstance(measurements, dict) and measurements.get("hardware_verified") is True

        if claims_csi and not is_hw_verified:
            limitations.append(
                "ESP32 Wi-Fi CSI sensing hardware is unconfigured and disconnected in Stage 3. "
                "CSI raw subcarrier analysis is unverified."
            )
            return DataQualityAssessment(
                status="unsupported_sensor",
                is_valid=False,
                limitations=limitations,
                warnings=warnings,
            )

        # 3. Missing Measurements Check
        is_telemetry_event = category.lower() in {"monitoring"} or "sensor" in source_lower
        if is_telemetry_event:
            if not measurements:
                limitations.append("Expected sensor telemetry or metrics dictionary is missing or empty.")
                return DataQualityAssessment(
                    status="insufficient_data",
                    is_valid=False,
                    limitations=limitations,
                    warnings=warnings,
                )

            if all(v is None for v in measurements.values()):
                limitations.append("All reported measurement channels are null or unreadable.")
                return DataQualityAssessment(
                    status="insufficient_data",
                    is_valid=False,
                    limitations=limitations,
                    warnings=warnings,
                )

        # 4. Incomplete or Malformed payload check
        if not description or len(description.strip()) < 5:
            limitations.append("Event description payload is incomplete or below minimal detail threshold.")
            return DataQualityAssessment(
                status="degraded",
                is_valid=False,
                limitations=limitations,
                warnings=warnings,
            )

        # 5. Stale data status
        if is_stale:
            return DataQualityAssessment(
                status="stale",
                is_valid=False,
                limitations=limitations,
                warnings=warnings,
            )

        return DataQualityAssessment(
            status="valid",
            is_valid=True,
            limitations=limitations,
            warnings=warnings,
        )

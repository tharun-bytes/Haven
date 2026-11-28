"""Configurable, deterministic rule-based event evaluation layer."""
from typing import Optional, List, Dict, Any
from dataclasses import dataclass
from datetime import datetime, timezone
from app.models.event import Event
from app.models.area import MonitoredArea
from app.processing.data_quality import DataQualityAssessment


@dataclass
class RuleEvaluationResult:
    """Outcome of rule-based evaluation."""
    rule_id: str
    rule_name: str
    classification: str  # "Normal", "Potential Anomaly", "Unknown / Insufficient Data"
    confidence: Optional[float]
    evidence: str
    reasoning: str
    recommended_action: str
    recommend_alert: bool
    alert_severity: Optional[str] = None
    human_review_required: bool = False


class BaseRule:
    """Abstract base class for all detection and evaluation rules."""

    rule_id: str = "BASE_RULE"
    rule_name: str = "Base Evaluation Rule"

    def evaluate(
        self,
        event: Event,
        area: Optional[MonitoredArea],
        data_quality: DataQualityAssessment,
        measurements: Optional[Dict[str, Any]] = None,
    ) -> Optional[RuleEvaluationResult]:
        raise NotImplementedError


class DataQualityGateRule(BaseRule):
    """Guards against missing, stale, or unsupported hardware data. Never classifies missing data as safe."""

    rule_id: str = "RULE_DATA_QUALITY_GATE"
    rule_name: str = "Data Quality & Telemetry Integrity Gate"

    def evaluate(
        self,
        event: Event,
        area: Optional[MonitoredArea],
        data_quality: DataQualityAssessment,
        measurements: Optional[Dict[str, Any]] = None,
    ) -> Optional[RuleEvaluationResult]:
        if data_quality.is_valid:
            return None

        # Data quality failure: Must classify as Unknown / Insufficient Data
        status = data_quality.status
        limitations = data_quality.limitations_text or "Unspecified telemetry degradation."

        if status == "unsupported_sensor":
            return RuleEvaluationResult(
                rule_id=self.rule_id,
                rule_name=self.rule_name,
                classification="Unknown / Insufficient Data",
                confidence=None,  # Do not invent confidence
                evidence=f"Hardware Modality Unverified: {limitations}",
                reasoning=(
                    "Physical sensors (ESP32 CSI, mmWave, PIR) are not verified or connected in Stage 3. "
                    "Reported event claims unsupported or disconnected physical hardware measurements."
                ),
                recommended_action="Inspect hardware deployment status. Verify physical sensor integration before trusting readings.",
                recommend_alert=False,
                human_review_required=True,
            )

        if status == "insufficient_data":
            return RuleEvaluationResult(
                rule_id=self.rule_id,
                rule_name=self.rule_name,
                classification="Unknown / Insufficient Data",
                confidence=None,  # Do not invent confidence
                evidence=f"Telemetry Incomplete: {limitations}",
                reasoning=(
                    "The event category indicates automated telemetry, but measurement channels are missing, "
                    "empty, or corrupted. Safety cannot be inferred from absent data."
                ),
                recommended_action="Verify device network pipeline and telemetry ingestion stream. Manual area check recommended.",
                recommend_alert=False,
                human_review_required=True,
            )

        if status == "stale":
            should_alert = event.severity in ("High", "Critical")
            return RuleEvaluationResult(
                rule_id=self.rule_id,
                rule_name=self.rule_name,
                classification="Unknown / Insufficient Data",
                confidence=None,
                evidence=f"Stale Observation: {limitations}",
                reasoning=(
                    "The observation timestamp is older than the configured staleness threshold. "
                    "Current physical state cannot be reliably determined from delayed records."
                ),
                recommended_action="Dispatch personnel to confirm current physical condition of the monitored area.",
                recommend_alert=should_alert,
                alert_severity=event.severity,
                human_review_required=True,
            )

        # Degraded or malformed payload
        return RuleEvaluationResult(
            rule_id=self.rule_id,
            rule_name=self.rule_name,
            classification="Unknown / Insufficient Data",
            confidence=None,
            evidence=f"Degraded Telemetry: {limitations}",
            reasoning="Event data format does not satisfy baseline validation criteria.",
            recommended_action="Audit event source logging and inspect originating subsystem.",
            recommend_alert=False,
            human_review_required=True,
        )


class TamperDetectionRule(BaseRule):
    """Detects physical enclosure tamper switch or microswitch state transitions."""

    rule_id: str = "RULE_TAMPER_DETECTED"
    rule_name: str = "Hardware Enclosure Tamper Trigger"

    def evaluate(
        self,
        event: Event,
        area: Optional[MonitoredArea],
        data_quality: DataQualityAssessment,
        measurements: Optional[Dict[str, Any]] = None,
    ) -> Optional[RuleEvaluationResult]:
        desc = (event.description or "").lower()
        if any(term in desc for term in ["tamper", "enclosure open", "housing open", "microswitch break", "tamper switch"]):
            area_name = area.name if area else (event.area_id or "Unassigned Area")
            severity = "High" if event.severity in ("High", "Critical") else "Medium"
            return RuleEvaluationResult(
                rule_id=self.rule_id,
                rule_name=self.rule_name,
                classification="Potential Anomaly",
                confidence=0.95,  # Justified by direct hardware tamper circuit switch
                evidence=f"Physical tamper indication in description: '{event.description}'. Monitored Area: {area_name}.",
                reasoning="Physical enclosure tamper circuit reported open state or mechanical microswitch resistance change.",
                recommended_action="Dispatch maintenance technician to inspect hardware enclosure for physical breach or vandalism.",
                recommend_alert=True,
                alert_severity=severity,
                human_review_required=True,
            )
        return None


class RestrictedAreaPolicyRule(BaseRule):
    """Detects elevated or unusual activity in restricted zones (e.g. server vaults, hazardous bays)."""

    rule_id: str = "RULE_RESTRICTED_AREA_ACTIVITY"
    rule_name: str = "Restricted Area Security Policy Violation"

    def evaluate(
        self,
        event: Event,
        area: Optional[MonitoredArea],
        data_quality: DataQualityAssessment,
        measurements: Optional[Dict[str, Any]] = None,
    ) -> Optional[RuleEvaluationResult]:
        if not area or not area.is_restricted:
            return None

        # In restricted area, Medium/High/Critical events or Security category events are anomalous
        is_elevated = event.severity in ("Medium", "High", "Critical") or event.category.lower() == "security"
        if is_elevated:
            return RuleEvaluationResult(
                rule_id=self.rule_id,
                rule_name=self.rule_name,
                classification="Potential Anomaly",
                confidence=0.90,  # Justified by strict boundary policy on verified restricted zone
                evidence=(
                    f"Activity logged in restricted zone '{area.name}' (Policy: {area.security_policy or 'Restricted'}). "
                    f"Severity: {event.severity}, Category: {event.category}. Description: '{event.description}'."
                ),
                reasoning="Monitored area has active restriction policy; elevated activity warrants immediate operator verification.",
                recommended_action="Escalate to security operations. Verify badge credentials and physical presence in restricted space.",
                recommend_alert=True,
                alert_severity=event.severity,
                human_review_required=True,
            )
        return None


class PerimeterBreachRule(BaseRule):
    """Detects perimeter boundary unlatched doors, gates, or perimeter transits."""

    rule_id: str = "RULE_PERIMETER_BREACH"
    rule_name: str = "Perimeter Boundary Security Alert"

    def evaluate(
        self,
        event: Event,
        area: Optional[MonitoredArea],
        data_quality: DataQualityAssessment,
        measurements: Optional[Dict[str, Any]] = None,
    ) -> Optional[RuleEvaluationResult]:
        desc = (event.description or "").lower()
        keywords = ["perimeter", "exterior gate", "loading dock", "unlatched", "door forced", "curfew", "after-hours"]
        matches = [kw for kw in keywords if kw in desc]

        if len(matches) >= 2 or (event.severity in ("High", "Critical") and any(kw in desc for kw in ["perimeter", "exterior", "gate"])):
            area_name = area.name if area else "Perimeter Area"
            return RuleEvaluationResult(
                rule_id=self.rule_id,
                rule_name=self.rule_name,
                classification="Potential Anomaly",
                confidence=0.85,  # Justified by perimeter state transition matches
                evidence=f"Perimeter transit or unlatched barrier indicator in '{event.description}'. Matched terms: {', '.join(matches)}.",
                reasoning="Perimeter boundaries require strict containment. Unsecured gate or after-hours transit poses access risk.",
                recommended_action="Review exterior surveillance feed and dispatch patrol to verify perimeter closure.",
                recommend_alert=True,
                alert_severity="High",
                human_review_required=True,
            )
        return None


class RoutineAccessRule(BaseRule):
    """Identifies standard operational baseline events (badge scans, daily sync, normal audit logs)."""

    rule_id: str = "RULE_ROUTINE_ACCESS_NORMAL"
    rule_name: str = "Routine Operational Baseline"

    def evaluate(
        self,
        event: Event,
        area: Optional[MonitoredArea],
        data_quality: DataQualityAssessment,
        measurements: Optional[Dict[str, Any]] = None,
    ) -> Optional[RuleEvaluationResult]:
        # Low severity Access or System events in non-restricted areas
        is_restricted = area.is_restricted if area else False
        if not is_restricted and event.severity == "Low" and event.category in ("Access", "System"):
            desc = (event.description or "").lower()
            if any(term in desc for term in ["synchronization", "sync", "routine", "heartbeat", "scheduled", "daily", "normal", "started"]):
                return RuleEvaluationResult(
                    rule_id=self.rule_id,
                    rule_name=self.rule_name,
                    classification="Normal",
                    confidence=0.90,  # Justified by scheduled operational log pattern
                    evidence=f"Operational maintenance or routine sync event: '{event.description}'.",
                    reasoning="Event details conform to regular system maintenance schedule and normal access baseline.",
                    recommended_action="No intervention required. Event preserved in audit trail.",
                    recommend_alert=False,
                    human_review_required=False,
                )
        return None


class DefaultBaselineRule(BaseRule):
    """Fallback rule when telemetry is valid and no specific anomaly rule fired."""

    rule_id: str = "RULE_DEFAULT_BASELINE"
    rule_name: str = "Default Baseline Normal Operation"

    def evaluate(
        self,
        event: Event,
        area: Optional[MonitoredArea],
        data_quality: DataQualityAssessment,
        measurements: Optional[Dict[str, Any]] = None,
    ) -> Optional[RuleEvaluationResult]:
        # If event severity is High or Critical, require human review even if no specific rule caught it
        if event.severity in ("High", "Critical"):
            return RuleEvaluationResult(
                rule_id=self.rule_id,
                rule_name=self.rule_name,
                classification="Potential Anomaly",
                confidence=None,  # Do not invent arbitrary confidence
                evidence=f"Unclassified high-severity event logged: '{event.description}'. Category: {event.category}.",
                reasoning="Event was designated High or Critical severity by source, but no specific specialized rule pattern matched.",
                recommended_action="Operator triage required to review unclassified high-severity occurrence.",
                recommend_alert=True,
                alert_severity=event.severity,
                human_review_required=True,
            )

        return RuleEvaluationResult(
            rule_id=self.rule_id,
            rule_name=self.rule_name,
            classification="Normal",
            confidence=None,  # No invented score
            evidence=f"Event description '{event.description}' evaluated against configured security rules. No anomaly detected.",
            reasoning="Telemetry and operational records remain within normal expected boundaries.",
            recommended_action="Continue standard monitoring.",
            recommend_alert=False,
            human_review_required=False,
        )


class RuleEngine:
    """Configurable rule evaluation engine for Haven."""

    def __init__(self, custom_rules: Optional[List[BaseRule]] = None):
        self.rules: List[BaseRule] = custom_rules or [
            DataQualityGateRule(),
            TamperDetectionRule(),
            RestrictedAreaPolicyRule(),
            PerimeterBreachRule(),
            RoutineAccessRule(),
            DefaultBaselineRule(),
        ]

    def evaluate(
        self,
        event: Event,
        area: Optional[MonitoredArea],
        data_quality: DataQualityAssessment,
        measurements: Optional[Dict[str, Any]] = None,
    ) -> RuleEvaluationResult:
        """Run event through the rule chain until a rule matches."""
        for rule in self.rules:
            result = rule.evaluate(event, area, data_quality, measurements)
            if result is not None:
                return result

        # Fallback to default
        fallback = DefaultBaselineRule()
        return fallback.evaluate(event, area, data_quality, measurements)

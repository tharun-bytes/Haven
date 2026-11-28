"""Event processing engine orchestrator coordinating validation, rules, AI, and alerts."""
import uuid
import logging
from datetime import datetime, timezone
from typing import Optional, Dict, Any, List
from sqlalchemy.orm import Session

from app.config import settings
from app.models.event import Event
from app.models.area import MonitoredArea
from app.models.alert import Alert
from app.models.analysis import EventAnalysis
from app.schemas.analysis import (
    EventEvaluationRequest,
    EventAnalysisResponse,
    ProcessingStatusResponse,
)
from app.processing.data_quality import DataQualityChecker, DataQualityAssessment
from app.processing.rule_engine import RuleEngine, RuleEvaluationResult
from app.processing.ai_provider import get_ai_provider, BaseAIProvider

logger = logging.getLogger("haven.processing")


class EventProcessingEngine:
    """Core modular processing pipeline for security and operational events."""

    def __init__(
        self,
        data_quality_checker: Optional[DataQualityChecker] = None,
        rule_engine: Optional[RuleEngine] = None,
        ai_provider: Optional[BaseAIProvider] = None,
    ):
        self.data_quality_checker = data_quality_checker or DataQualityChecker()
        self.rule_engine = rule_engine or RuleEngine()
        self.ai_provider = ai_provider or get_ai_provider()

    async def evaluate_event(
        self,
        db: Session,
        event_id: str,
        use_ai: bool = False,
        persist: bool = True,
        measurements: Optional[Dict[str, Any]] = None,
    ) -> EventAnalysis:
        """Evaluate an existing persisted event by ID."""
        event = db.query(Event).filter(Event.id == event_id).first()
        if not event:
            raise ValueError(f"Event with ID '{event_id}' not found.")

        area = db.query(MonitoredArea).filter(MonitoredArea.id == event.area_id).first() if event.area_id else None

        return await self._process_and_record(
            db=db,
            event=event,
            area=area,
            measurements=measurements,
            use_ai=use_ai,
            persist=persist,
        )

    async def evaluate_transient(
        self,
        db: Session,
        request: EventEvaluationRequest,
        persist: bool = False,
    ) -> EventAnalysis:
        """Evaluate an in-memory or newly submitted event payload."""
        timestamp = request.timestamp or datetime.now(timezone.utc)
        area = (
            db.query(MonitoredArea).filter(MonitoredArea.id == request.area_id).first()
            if request.area_id
            else None
        )

        # Build ephemeral Event object for processing
        ephemeral_event = Event(
            id=request.event_id or f"EVT-EVAL-{uuid.uuid4().hex[:6].upper()}",
            category=request.category or "Security",
            description=request.description or "Transient event evaluation request",
            area_id=request.area_id,
            source=request.source or "Evaluation API",
            timestamp=timestamp,
            severity=request.severity or "Medium",
            review_status="New",
        )

        return await self._process_and_record(
            db=db,
            event=ephemeral_event,
            area=area,
            measurements=request.measurements,
            use_ai=request.use_ai,
            persist=persist,
        )

    async def _process_and_record(
        self,
        db: Session,
        event: Event,
        area: Optional[MonitoredArea],
        measurements: Optional[Dict[str, Any]],
        use_ai: bool,
        persist: bool,
    ) -> EventAnalysis:
        """Run the core pipeline stages: quality -> rules -> ai -> alert -> persistence."""
        now = datetime.now(timezone.utc)

        # Stage 1: Data Quality Check
        quality: DataQualityAssessment = self.data_quality_checker.check(
            event_timestamp=event.timestamp,
            category=event.category,
            source=event.source,
            description=event.description,
            measurements=measurements,
        )

        # Stage 2: Rule-Based Evaluation
        rule_result: RuleEvaluationResult = self.rule_engine.evaluate(
            event=event,
            area=area,
            data_quality=quality,
            measurements=measurements,
        )

        # Stage 3: Optional AI-Assisted Enrichment
        ai_assisted = False
        ai_provider_name = None
        ai_summary = None
        ai_interpretation = None
        human_review = rule_result.human_review_required

        # Only invoke AI if requested and either quality is valid or advisory is sought
        if use_ai and settings.haven_ai_enabled:
            event_context = {
                "id": event.id,
                "category": event.category,
                "description": event.description,
                "severity": event.severity,
                "area_name": area.name if area else "Unassigned Area",
                "source": event.source,
                "timestamp": event.timestamp.isoformat() if event.timestamp else None,
            }
            try:
                ai_result = await self.ai_provider.analyze(event_context)
                if ai_result.success:
                    ai_assisted = True
                    ai_provider_name = ai_result.provider_name
                    ai_summary = ai_result.summary
                    ai_interpretation = ai_result.possible_interpretation
                    # AI interpretations always require human operator confirmation
                    human_review = True
                else:
                    logger.info(f"AI advisory skipped or failed: {ai_result.error_message}")
            except Exception as exc:
                logger.warning(f"Error during AI analysis stage: {exc}")

        # Stage 4: Alert Recommendation and Deduplication
        alert_id = None
        if rule_result.recommend_alert and persist and event.id:
            # Check for existing open or active alert for this event
            existing_alert = (
                db.query(Alert)
                .filter(Alert.event_id == event.id, Alert.status != "Resolved")
                .first()
            )

            if existing_alert:
                alert_id = existing_alert.id
                logger.info(f"Existing alert '{existing_alert.id}' found for event '{event.id}'. Avoiding duplicate.")
            else:
                # Create a new alert
                area_name = area.name if area else "Monitored Zone"
                new_alert = Alert(
                    id=f"ALT-{uuid.uuid4().hex[:6].upper()}",
                    event_id=event.id,
                    title=f"{rule_result.rule_name}: {area_name}",
                    description=rule_result.reasoning,
                    severity=rule_result.alert_severity or event.severity or "Medium",
                    status="New",
                    area_id=event.area_id,
                    assigned_to="Duty Security Officer",
                    evidence=rule_result.evidence,
                    resolution_notes=None,
                )
                db.add(new_alert)
                db.commit()
                db.refresh(new_alert)
                alert_id = new_alert.id
                logger.info(f"Generated new alert '{alert_id}' for event '{event.id}'.")

        # Stage 5: Build Analysis Record
        analysis_id = f"ANL-{uuid.uuid4().hex[:8].upper()}"
        analysis = EventAnalysis(
            id=analysis_id,
            event_id=event.id,
            area_id=event.area_id,
            classification=rule_result.classification,
            confidence=rule_result.confidence,
            data_quality_status=quality.status,
            evidence=rule_result.evidence,
            reasoning=rule_result.reasoning,
            limitations=quality.limitations_text,
            rule_id=rule_result.rule_id,
            rule_name=rule_result.rule_name,
            ai_assisted=ai_assisted,
            ai_provider=ai_provider_name,
            ai_summary=ai_summary,
            ai_interpretation=ai_interpretation,
            human_review_required=human_review,
            human_review_status="Pending" if human_review else "Reviewed",
            recommended_action=rule_result.recommended_action,
            recommended_alert=rule_result.recommend_alert,
            alert_id=alert_id,
            processed_at=now,
            created_at=now,
        )

        if persist:
            db.add(analysis)
            db.commit()
            db.refresh(analysis)

        return analysis

    def review_analysis(
        self,
        db: Session,
        analysis_id: str,
        status: str,
        notes: Optional[str] = None,
        reviewed_by: Optional[str] = "Security Operator",
    ) -> EventAnalysis:
        """Update the human review status of an analysis record."""
        analysis = db.query(EventAnalysis).filter(EventAnalysis.id == analysis_id).first()
        if not analysis:
            raise ValueError(f"Analysis with ID '{analysis_id}' not found.")

        analysis.human_review_status = status
        review_stamp = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M:%S UTC")
        analysis.human_review_notes = (
            f"[{review_stamp} - {reviewed_by}] {notes}"
            if notes
            else f"[{review_stamp} - {reviewed_by}] Status updated to {status}."
        )

        db.commit()
        db.refresh(analysis)
        return analysis

    def get_status(self, db: Session) -> ProcessingStatusResponse:
        """Retrieve telemetry and operational status of the processing engine."""
        total_analyses = db.query(EventAnalysis).count()
        pending_review = (
            db.query(EventAnalysis)
            .filter(
                EventAnalysis.human_review_required == True,  # noqa: E712
                EventAnalysis.human_review_status == "Pending",
            )
            .count()
        )

        is_ai_configured = bool(
            settings.haven_ai_enabled and settings.haven_ai_provider != "none"
        )

        return ProcessingStatusResponse(
            engine_version="1.0.0",
            rules_loaded_count=len(self.rule_engine.rules),
            ai_provider_configured=is_ai_configured,
            ai_provider_name=settings.haven_ai_provider if settings.haven_ai_enabled else "none",
            stale_threshold_seconds=settings.haven_stale_threshold_seconds,
            total_analyses_count=total_analyses,
            pending_review_count=pending_review,
        )


# Global singleton instance for application use
processing_engine = EventProcessingEngine()

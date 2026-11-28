"""REST API endpoints for Dataset Inspection, Health, Backup, and Safe Cleanup."""
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.schemas.dataset import (
    BackupResponse,
    CleanupExecuteRequest,
    CleanupExecuteResponse,
    CleanupPreviewRequest,
    CleanupPreviewResponse,
    DatasetInspectionReport,
)
from app.services.dataset_cleaning_service import (
    create_verified_backup,
    execute_cleanup,
    inspect_dataset,
    preview_cleanup,
)

router = APIRouter(prefix="/api/dataset", tags=["Dataset Health & Cleaning"])


@router.get("/health", response_model=DatasetInspectionReport)
@router.get("/inspect", response_model=DatasetInspectionReport)
def get_dataset_inspection(
    motion_window_seconds: int = Query(default=10, ge=1, le=300),
    db: Session = Depends(get_db),
):
    """Non-destructive inspection of database records, duplicates, and data quality."""
    return inspect_dataset(db, motion_window_seconds=motion_window_seconds)


@router.post("/backup", response_model=BackupResponse)
def create_database_backup():
    """Create a verified SQLite online backup of the active database."""
    try:
        return create_verified_backup()
    except (FileNotFoundError, ValueError) as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc


@router.post("/cleanup/preview", response_model=CleanupPreviewResponse)
def post_cleanup_preview(
    payload: CleanupPreviewRequest = CleanupPreviewRequest(),
    db: Session = Depends(get_db),
):
    """Generate a non-destructive dry-run cleanup preview."""
    return preview_cleanup(db, payload)


@router.post("/cleanup/execute", response_model=CleanupExecuteResponse)
def post_cleanup_execute(
    payload: CleanupExecuteRequest,
    db: Session = Depends(get_db),
):
    """Execute dataset cleanup only when confirm_execute=true is explicitly provided."""
    if not payload.confirm_execute:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Dry-run mode only: set confirm_execute=true to execute approved cleanup.",
        )
    return execute_cleanup(db, payload)

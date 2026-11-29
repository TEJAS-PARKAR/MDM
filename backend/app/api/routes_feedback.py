import json
import uuid
from datetime import datetime, timezone
from typing import Optional

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field, field_validator

from app.core.config import settings

router = APIRouter(prefix="/feedback", tags=["User Feedback"])


class FeedbackRequest(BaseModel):
    name: str = Field(..., min_length=1, max_length=120)
    occupation: str = Field(..., min_length=1, max_length=120)
    feedback: str = Field(..., min_length=3, max_length=4000)
    suggestions: Optional[str] = Field(default="", max_length=4000)
    page_context: Optional[str] = Field(default="", max_length=250)

    @field_validator("name", "occupation", "feedback", mode="before")
    @classmethod
    def strip_required(cls, value: str) -> str:
        cleaned = (value or "").strip()
        if not cleaned:
            raise ValueError("This field cannot be empty.")
        return cleaned

    @field_validator("suggestions", "page_context", mode="before")
    @classmethod
    def strip_optional(cls, value: Optional[str]) -> str:
        return (value or "").strip()


def _persist_submission(record: dict) -> None:
    """Appends each feedback entry as JSONL so no submission is ever lost."""
    settings.FEEDBACK_DIR.mkdir(parents=True, exist_ok=True)
    log_path = settings.FEEDBACK_DIR / "submissions.jsonl"
    with open(log_path, "a", encoding="utf-8") as fh:
        fh.write(json.dumps(record, ensure_ascii=False) + "\n")


@router.post("")
async def submit_feedback(req: FeedbackRequest):
    """
    Receives user feedback, persists it to a local JSONL log file.
    Email delivery to the recipient is handled on the frontend side
    via FormSubmit.co (browser-based, no server SMTP config needed).
    """
    recipient = settings.FEEDBACK_RECIPIENT_EMAIL
    submission_id = uuid.uuid4().hex[:10]
    submitted_at = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M:%S UTC")

    record = {
        "submission_id": submission_id,
        "submitted_at": submitted_at,
        "recipient": recipient,
        "name": req.name,
        "occupation": req.occupation,
        "feedback": req.feedback,
        "suggestions": req.suggestions,
        "page_context": req.page_context,
    }

    try:
        _persist_submission(record)
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Could not save feedback: {exc}")

    return {
        "status": "success",
        "submission_id": submission_id,
        "recipient": recipient,
        "submitted_at": submitted_at,
        "message": "Feedback recorded successfully.",
    }


@router.get("/status")
async def feedback_status():
    """Reports feedback recipient email."""
    return {
        "recipient": settings.FEEDBACK_RECIPIENT_EMAIL,
    }

import asyncio
import html
import json
import smtplib
import uuid
from datetime import datetime, timezone
from email.message import EmailMessage
from typing import Optional

import aiohttp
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


def _build_email_message(record: dict, recipient: str) -> EmailMessage:
    """Constructs a formatted plain-text + HTML feedback email."""
    sender = settings.SMTP_FROM_EMAIL or settings.SMTP_USER or recipient
    msg = EmailMessage()
    msg["Subject"] = f"[AI Kamishibai Feedback] {record['name']} ({record['occupation']})"
    msg["From"] = sender
    msg["To"] = recipient

    suggestions_text = record["suggestions"] or "None provided"
    context_text = record["page_context"] or "App"

    plain_body = (
        f"New Feedback Received on AI Kamishibai\n"
        f"{'=' * 48}\n"
        f"Submission ID : {record['submission_id']}\n"
        f"Submitted At  : {record['submitted_at']}\n"
        f"Page Context  : {context_text}\n\n"
        f"Name          : {record['name']}\n"
        f"Occupation    : {record['occupation']}\n\n"
        f"Feedback:\n{record['feedback']}\n\n"
        f"Suggestions:\n{suggestions_text}\n"
    )

    html_body = f"""
    <div style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 640px; margin: 0 auto; background: #180e08; color: #f6eadc; border: 1px solid #6b3b1e; border-radius: 12px; overflow: hidden;">
      <div style="background: linear-gradient(90deg, #2d180d, #4a2612); padding: 18px 24px; border-bottom: 1px solid #7c4623;">
        <h2 style="margin: 0; color: #f7d58b; font-size: 18px;">AI Kamishibai — User Feedback</h2>
        <p style="margin: 4px 0 0; color: #d8b48a; font-size: 12px;">Submitted {html.escape(record['submitted_at'])} • ID: {html.escape(record['submission_id'])}</p>
      </div>
      <div style="padding: 22px 24px; line-height: 1.6;">
        <table style="width: 100%; border-collapse: collapse; margin-bottom: 16px;">
          <tr>
            <td style="padding: 6px 0; color: #d4a36a; font-weight: 600; width: 130px;">Name</td>
            <td style="padding: 6px 0; color: #fff4e6;">{html.escape(record['name'])}</td>
          </tr>
          <tr>
            <td style="padding: 6px 0; color: #d4a36a; font-weight: 600;">Occupation</td>
            <td style="padding: 6px 0; color: #fff4e6;">{html.escape(record['occupation'])}</td>
          </tr>
          <tr>
            <td style="padding: 6px 0; color: #d4a36a; font-weight: 600;">Context</td>
            <td style="padding: 6px 0; color: #e2c8a8;">{html.escape(context_text)}</td>
          </tr>
        </table>
        <div style="background: #110905; border: 1px solid #4c2a16; border-radius: 8px; padding: 14px; margin-bottom: 14px;">
          <div style="color: #f3c46b; font-size: 12px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.05em; margin-bottom: 6px;">Feedback</div>
          <div style="white-space: pre-wrap; color: #f7ece0;">{html.escape(record['feedback'])}</div>
        </div>
        <div style="background: #110905; border: 1px solid #4c2a16; border-radius: 8px; padding: 14px;">
          <div style="color: #f3c46b; font-size: 12px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.05em; margin-bottom: 6px;">Suggestions</div>
          <div style="white-space: pre-wrap; color: #f7ece0;">{html.escape(suggestions_text)}</div>
        </div>
      </div>
    </div>
    """

    msg.set_content(plain_body)
    msg.add_alternative(html_body, subtype="html")
    return msg


def _send_smtp_sync(record: dict, recipient: str) -> None:
    """Blocking SMTP dispatch executed inside a worker thread."""
    msg = _build_email_message(record, recipient)
    if settings.SMTP_PORT == 465:
        with smtplib.SMTP_SSL(settings.SMTP_HOST, settings.SMTP_PORT, timeout=12) as server:
            server.login(settings.SMTP_USER, settings.SMTP_PASSWORD)
            server.send_message(msg)
    else:
        with smtplib.SMTP(settings.SMTP_HOST, settings.SMTP_PORT, timeout=12) as server:
            if settings.SMTP_USE_TLS:
                server.starttls()
            server.login(settings.SMTP_USER, settings.SMTP_PASSWORD)
            server.send_message(msg)


async def _send_via_formsubmit(record: dict, recipient: str) -> tuple[bool, str]:
    """Zero-config HTTP email relay fallback via FormSubmit.co."""
    url = f"https://formsubmit.co/ajax/{recipient}"
    payload = {
        "_subject": f"[AI Kamishibai Feedback] {record['name']} ({record['occupation']})",
        "_template": "table",
        "_captcha": "false",
        "Name": record["name"],
        "Occupation": record["occupation"],
        "Feedback": record["feedback"],
        "Suggestions": record["suggestions"] or "None provided",
        "Page Context": record["page_context"] or "App",
        "Submission ID": record["submission_id"],
        "Submitted At": record["submitted_at"],
    }
    headers = {
        "Content-Type": "application/json",
        "Accept": "application/json",
        "Referer": "http://localhost:3000",
    }
    try:
        timeout = aiohttp.ClientTimeout(total=6)
        async with aiohttp.ClientSession(timeout=timeout) as session:
            async with session.post(url, json=payload, headers=headers) as resp:
                data = await resp.json(content_type=None)
                if resp.status == 200 and str(data.get("success", "")).lower() == "true":
                    return True, "Delivered via FormSubmit email relay."
                return False, str(data.get("message") or f"HTTP {resp.status}")
    except Exception as exc:
        return False, str(exc)


def _persist_submission(record: dict) -> None:
    """Appends each feedback entry as JSONL so no feedback is ever lost."""
    settings.FEEDBACK_DIR.mkdir(parents=True, exist_ok=True)
    log_path = settings.FEEDBACK_DIR / "submissions.jsonl"
    with open(log_path, "a", encoding="utf-8") as fh:
        fh.write(json.dumps(record, ensure_ascii=False) + "\n")


@router.post("")
async def submit_feedback(req: FeedbackRequest):
    """
    Collects user feedback (name, occupation, feedback, suggestions),
    persists it locally, and dispatches it to the configured recipient email.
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

    delivery_method = "saved_local"
    delivery_note = "Saved locally; configure SMTP or activate FormSubmit to auto-deliver emails."

    # 1. Try SMTP when credentials are configured
    if settings.SMTP_HOST and settings.SMTP_USER and settings.SMTP_PASSWORD:
        try:
            await asyncio.to_thread(_send_smtp_sync, record, recipient)
            delivery_method = "smtp"
            delivery_note = f"Email sent directly to {recipient}."
        except Exception as exc:
            print(f"[Feedback] SMTP delivery failed: {exc}")
            delivery_note = f"SMTP delivery failed ({exc}); archived locally."
    else:
        # 2. Try zero-config FormSubmit relay
        sent, relay_note = await _send_via_formsubmit(record, recipient)
        if sent:
            delivery_method = "formsubmit"
            delivery_note = f"Email forwarded to {recipient}."
        else:
            print(f"[Feedback] FormSubmit relay notice: {relay_note}")
            delivery_note = (
                f"Feedback recorded (server SMTP not configured; relay status: {relay_note})."
            )

    record["delivery_method"] = delivery_method
    record["delivery_note"] = delivery_note

    try:
        _persist_submission(record)
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Could not save feedback: {exc}")

    return {
        "status": "success",
        "submission_id": submission_id,
        "recipient": recipient,
        "delivery_method": delivery_method,
        "message": delivery_note,
        "submitted_at": submitted_at,
    }


@router.get("/status")
async def feedback_status():
    """Reports feedback recipient and whether SMTP email delivery is configured."""
    smtp_configured = bool(settings.SMTP_HOST and settings.SMTP_USER and settings.SMTP_PASSWORD)
    return {
        "recipient": settings.FEEDBACK_RECIPIENT_EMAIL,
        "smtp_configured": smtp_configured,
    }

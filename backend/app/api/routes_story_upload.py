"""
routes_story_upload.py — User-friendly story upload & full pipeline orchestration
Accepts .txt file upload OR JSON body, segments the story, generates images + audio,
and streams real-time progress via SSE.
"""

import asyncio
import json
import re
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Optional

from fastapi import APIRouter, File, Form, HTTPException, UploadFile
from fastapi.responses import StreamingResponse
from pydantic import BaseModel

from app.core.config import settings
from app.pipeline.narrative_segmenter import (
    ACTIVE_STORIES,
    KamishibaiStory,
    narrative_segmenter,
)
from app.pipeline.image_generator import image_generator
from app.pipeline.tts_generator import tts_generator

router = APIRouter(prefix="/story", tags=["Story Upload & Pipeline"])

# --- Persistent Storage for User-Created Stories ---
STORIES_DIR = settings.STATIC_DIR / "user_stories"
STORIES_DIR.mkdir(parents=True, exist_ok=True)


def _save_story_to_disk(story: KamishibaiStory) -> Path:
    """Persists a KamishibaiStory to a JSON file so it survives server restarts."""
    filepath = STORIES_DIR / f"{story.story_id}.json"
    filepath.write_text(story.model_dump_json(indent=2), encoding="utf-8")
    return filepath


def _load_story_from_disk(story_id: str) -> Optional[KamishibaiStory]:
    """Loads a previously saved story from disk."""
    filepath = STORIES_DIR / f"{story_id}.json"
    if filepath.exists():
        data = json.loads(filepath.read_text(encoding="utf-8"))
        return KamishibaiStory(**data)
    return None


def _load_all_user_stories() -> list[dict]:
    """Returns metadata for all user-created stories saved on disk."""
    stories = []
    for f in sorted(STORIES_DIR.glob("*.json"), key=lambda p: p.stat().st_mtime, reverse=True):
        try:
            data = json.loads(f.read_text(encoding="utf-8"))
            stories.append({
                "story_id": data["story_id"],
                "title": data["title"],
                "title_translations": data.get("title_translations", {}),
                "source_tradition": data.get("source_tradition", ""),
                "indian_style": data.get("indian_style", "madhubani"),
                "japanese_style": data.get("japanese_style", "ukiyoe"),
                "fusion_style_summary": data.get("fusion_style_summary", ""),
                "moral": data.get("moral", {}),
                "panel_count": len(data.get("panels", [])),
                "is_user_story": True,
                "created_at": datetime.fromtimestamp(f.stat().st_mtime).isoformat(),
            })
        except Exception:
            continue
    return stories


# --- Endpoints ---

@router.post("/upload-file")
async def upload_story_file(
    file: UploadFile = File(...),
    title: str = Form("My Indian Folk Tale"),
    source: str = Form("Panchatantra"),
    indian_style: str = Form("madhubani"),
    japanese_style: str = Form("ukiyoe"),
):
    """
    Accepts a .txt file upload containing an Indian folk tale.
    Segments the story into Kamishibai panels and returns the story data.
    """
    if not file.filename or not file.filename.lower().endswith(".txt"):
        raise HTTPException(
            status_code=400,
            detail="Please upload a plain text (.txt) file containing your story."
        )

    content = await file.read()
    try:
        story_text = content.decode("utf-8")
    except UnicodeDecodeError:
        story_text = content.decode("latin-1")

    story_text = story_text.strip()
    if len(story_text) < 50:
        raise HTTPException(
            status_code=400,
            detail="Story text is too short. Please provide at least a few sentences (50+ characters)."
        )

    if len(story_text) > 15000:
        raise HTTPException(
            status_code=400,
            detail="Story text is too long (max 15,000 characters). Please shorten your story."
        )

    # Segment the story
    story = narrative_segmenter.segment_story(
        story_text=story_text,
        title=title.strip() or "My Indian Folk Tale",
        source=source,
        indian_style=indian_style,
        japanese_style=japanese_style,
    )

    # Persist to disk
    _save_story_to_disk(story)
    ACTIVE_STORIES[story.story_id] = story
    from app.pipeline.narrative_segmenter import PRESET_STORIES
    if story.story_id not in PRESET_STORIES:
        _save_story_to_disk(story)

    return story


@router.post("/upload-text")
async def upload_story_text(
    title: str = Form("My Indian Folk Tale"),
    source: str = Form("Panchatantra"),
    story_text: str = Form(...),
    indian_style: str = Form("madhubani"),
    japanese_style: str = Form("ukiyoe"),
):
    """
    Accepts story text via form submission (for simpler frontend forms).
    """
    story_text = story_text.strip()
    if len(story_text) < 50:
        raise HTTPException(status_code=400, detail="Story text too short (min 50 characters).")

    story = narrative_segmenter.segment_story(
        story_text=story_text,
        title=title.strip() or "My Indian Folk Tale",
        source=source,
        indian_style=indian_style,
        japanese_style=japanese_style,
    )

    _save_story_to_disk(story)
    ACTIVE_STORIES[story.story_id] = story
    from app.pipeline.narrative_segmenter import PRESET_STORIES
    if story.story_id not in PRESET_STORIES:
        _save_story_to_disk(story)
    return story


@router.get("/generate-with-progress/{story_id}")
async def generate_assets_with_progress(story_id: str, force: bool = False):
    """
    Generates images and audio for a story, streaming SSE progress events.
    Frontend connects to this as an EventSource for real-time updates.
    """
    story = ACTIVE_STORIES.get(story_id) or _load_story_from_disk(story_id)
    if not story:
        story = narrative_segmenter.get_preset_story(story_id)
    if not story:
        raise HTTPException(status_code=404, detail=f"Story '{story_id}' not found.")

    # Also ensure it's in ACTIVE_STORIES for other endpoints
    ACTIVE_STORIES[story.story_id] = story
    from app.pipeline.narrative_segmenter import PRESET_STORIES
    if story.story_id not in PRESET_STORIES:
        _save_story_to_disk(story)

    async def event_stream():
        total_steps = len(story.panels) * 4  # 1 image + 3 audio per panel
        completed = 0

        # Step 1: Generate panel images
        for panel in story.panels:
            yield _sse_event({
                "step": "image",
                "panel_id": panel.panel_id,
                "total_panels": len(story.panels),
                "message": f"🎨 Generating artwork for Card {panel.panel_id} of {len(story.panels)}...",
                "progress": round((completed / total_steps) * 100),
            })

            try:
                image_generator.generate_panel_image(
                    story_id=story.story_id,
                    panel_id=panel.panel_id,
                    prompt=panel.image_prompt,
                    indian_style=story.indian_style,
                    japanese_style=story.japanese_style,
                    camera_angle=panel.camera_angle,
                    force_regenerate=force,
                )
            except Exception as e:
                yield _sse_event({
                    "step": "image_error",
                    "panel_id": panel.panel_id,
                    "message": f"⚠️ Card {panel.panel_id} artwork: {str(e)[:80]}",
                })

            completed += 1
            await asyncio.sleep(0.05)  # Let the event flush

        # Step 2: Generate audio for each panel in all 3 languages
        lang_labels = {"en": "English", "hi": "Hindi", "ja": "Japanese"}
        for panel in story.panels:
            for lang_code, lang_name in lang_labels.items():
                text = getattr(panel.dialogue, lang_code, panel.dialogue.en)

                yield _sse_event({
                    "step": "audio",
                    "panel_id": panel.panel_id,
                    "lang": lang_code,
                    "message": f"🔊 Synthesizing {lang_name} narration for Card {panel.panel_id}...",
                    "progress": round((completed / total_steps) * 100),
                })

                try:
                    await tts_generator.synthesize_speech_async(
                        text=text,
                        lang=lang_code,
                        story_id=story.story_id,
                        panel_id=panel.panel_id,
                        force_regenerate=force,
                    )
                except Exception as e:
                    yield _sse_event({
                        "step": "audio_error",
                        "panel_id": panel.panel_id,
                        "lang": lang_code,
                        "message": f"⚠️ {lang_name} audio Card {panel.panel_id}: {str(e)[:80]}",
                    })

                completed += 1
                await asyncio.sleep(0.02)

        # Done
        yield _sse_event({
            "step": "complete",
            "message": "✅ Your Kamishibai story is ready! Opening the Digital Butai stage...",
            "progress": 100,
            "story_id": story.story_id,
        })

    return StreamingResponse(
        event_stream(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no",
        },
    )


@router.get("/my-stories")
async def list_user_stories():
    """Returns all user-created stories (saved to disk)."""
    return _load_all_user_stories()


@router.get("/my-stories/{story_id}")
async def get_user_story(story_id: str):
    """Retrieves a specific user-created story."""
    story = _load_story_from_disk(story_id)
    if not story:
        raise HTTPException(status_code=404, detail=f"User story '{story_id}' not found.")
    # Ensure it's in active stories for image/audio serving
    ACTIVE_STORIES[story.story_id] = story
    from app.pipeline.narrative_segmenter import PRESET_STORIES
    if story.story_id not in PRESET_STORIES:
        _save_story_to_disk(story)
    return story


@router.delete("/my-stories/{story_id}")
async def delete_user_story(story_id: str):
    """Deletes a user-created story and its assets."""
    filepath = STORIES_DIR / f"{story_id}.json"
    if not filepath.exists():
        raise HTTPException(status_code=404, detail=f"Story '{story_id}' not found.")

    filepath.unlink()
    ACTIVE_STORIES.pop(story_id, None)

    # Optionally clean up generated assets
    for panel_file in settings.PANELS_DIR.glob(f"{story_id}_panel_*"):
        panel_file.unlink(missing_ok=True)
    for audio_file in settings.AUDIO_DIR.glob(f"{story_id}_panel_*"):
        audio_file.unlink(missing_ok=True)

    return {"status": "deleted", "story_id": story_id}


def _sse_event(data: dict) -> str:
    """Formats a dict as a Server-Sent Event string."""
    return f"data: {json.dumps(data)}\n\n"
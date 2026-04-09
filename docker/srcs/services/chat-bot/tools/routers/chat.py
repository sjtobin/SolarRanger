import logging
import uuid
import json
import redis
import os
import threading
import asyncio
from fastapi import APIRouter, HTTPException, UploadFile, File
from fastapi.responses import StreamingResponse
from pydantic import BaseModel
from typing import Optional, List

from ..services.llama_index import llama_index_service
from ..services.chat_history import chat_history_service

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api", tags=["chat"])

# TODO: move redis hash and stream names to env vars
REDIS_URL = os.getenv("REDIS_URL", "redis://redis:6379/0")
REDIS_CA_CERT = os.getenv("REDIS_CA_CERT", "")
r = redis.Redis.from_url(
    REDIS_URL,
    decode_responses=True,
    ssl_ca_certs=REDIS_CA_CERT,
)

# ── Request / Response models ────────────────────────────────────────────

class ChatRequest(BaseModel):
    message: str
    session_id: Optional[str] = None
    user_id: Optional[str] = None
    current_page: Optional[str] = None


class IngestRequest(BaseModel):
    text: str
    metadata: Optional[dict] = None


class IngestResponse(BaseModel):
    success: bool
    message: str
    files_processed: Optional[int] = None


# ── GDPR deletion redis poller ────────────────────────────────────────────────────

def _gdpr_delete_poller(main_loop):
    last_id = "0"

    while True:
        try:
            del_msgs = r.xread({"gdpr:delete": last_id}, count=1, block=5000)
            if not del_msgs:
                continue

            for _stream, entries in del_msgs:
                for entry_id, fields in entries:
                    user_id = fields.get("user_id")
                    if user_id:
                        try:
                            # Run the deletion in the main loop to avoid sharing the Prisma client across loops
                            future = asyncio.run_coroutine_threadsafe(
                                chat_history_service.delete_user_sessions(user_id),
                                main_loop
                            )
                            future.result(timeout=10)
                            r.hincrby("gdpr:delete:status", entry_id, -1)
                            logger.info("GDPR: Deleted chat history for user %s", user_id)
                        except Exception as e:
                            logger.error("Error deleting chat history for user %s: %s", user_id, e)
                    last_id = entry_id
        except Exception as e:
            logger.error("Error in GDPR poller loop: %s", e)
            import time
            time.sleep(5) # Prevent tight error loop


@router.on_event("startup")
async def start_gdpr_delete_poller():
    main_loop = asyncio.get_running_loop()
    t = threading.Thread(target=_gdpr_delete_poller, args=(main_loop,), daemon=True)
    t.start()

# ── SSE stream helper ────────────────────────────────────────────────────

async def generate_stream(message: str, session_id: str, current_page: str = None):
    """Generate Server-Sent Events from the LLM and persist the AI reply."""
    full_response = ""
    try:
        async for token in llama_index_service.chat_stream(message, session_id, current_page):
            full_response += token
            yield f"data: {json.dumps({'token': token})}\n\n"

        # Persist AI response after streaming completes
        if full_response:
            await chat_history_service.add_message(session_id, "ai", full_response)

        yield f"data: {json.dumps({'done': True})}\n\n"
    except Exception as e:
        logger.error("Error in generate_stream: %s: %s", type(e).__name__, e)
        yield f"data: {json.dumps({'error': str(e)})}\n\n"


# ── Routes ────────────────────────────────────────────────────────────────

@router.post("/chat")
async def chat(request: ChatRequest):
    """Stream a chat response using Server-Sent Events."""
    logger.info("POST /api/chat — message: %s", request.message[:80])

    if not request.message.strip():
        raise HTTPException(status_code=400, detail="Message cannot be empty")

    user_id = request.user_id or "default_user"
    session_id = request.session_id or str(uuid.uuid4())

    # Ensure session row exists
    await chat_history_service.create_or_get_session(session_id, user_id)

    # Save the user message
    await chat_history_service.add_message(session_id, "user", request.message)

    return StreamingResponse(
        generate_stream(request.message, session_id, request.current_page),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no",
            "X-Session-Id": session_id,
        },
    )


@router.get("/chat/history/{session_id}")
async def get_chat_history(session_id: str):
    """Get chat history for a session."""
    logger.info("GET /api/chat/history/%s", session_id)

    messages = await chat_history_service.get_session_messages(session_id)
    return [
        {
            "role": msg.role,
            "content": msg.content,
            "created_at": msg.created_at,
        }
        for msg in messages
    ]


@router.post("/ingest", response_model=IngestResponse)
async def ingest(request: IngestRequest):
    """Ingest text into the vector store for RAG."""
    logger.info("POST /api/ingest — text length: %d", len(request.text))

    if not request.text.strip():
        raise HTTPException(status_code=400, detail="Text cannot be empty")

    success = await llama_index_service.ingest_text(
        text=request.text,
        metadata=request.metadata,
    )

    if success:
        return IngestResponse(success=True, message="Text successfully ingested into vector store")

    raise HTTPException(status_code=500, detail="Failed to ingest text into vector store")


@router.post("/upload", response_model=IngestResponse)
async def upload_files(files: List[UploadFile] = File(...)):
    """Upload and ingest markdown / text files into the vector store.

    Accepts: .md, .txt, .markdown
    """
    logger.info("POST /api/upload — %d file(s)", len(files))

    allowed_extensions = {".md", ".txt", ".markdown"}
    processed_count = 0
    errors: list[str] = []

    for file in files:
        filename = file.filename or "unknown"
        ext = "." + filename.rsplit(".", 1)[-1].lower() if "." in filename else ""

        if ext not in allowed_extensions:
            errors.append(f"{filename}: Unsupported format. Use .md, .txt, or .markdown")
            continue

        try:
            content = await file.read()
            text = content.decode("utf-8")

            if not text.strip():
                errors.append(f"{filename}: File is empty")
                continue

            success = await llama_index_service.ingest_text(
                text=text,
                metadata={
                    "source": "file_upload",
                    "filename": filename,
                    "content_type": file.content_type or "text/plain",
                },
            )

            if success:
                processed_count += 1
                logger.info("Ingested: %s", filename)
            else:
                errors.append(f"{filename}: Failed to ingest")

        except UnicodeDecodeError:
            errors.append(f"{filename}: Could not decode file (ensure UTF-8 encoding)")
        except Exception as e:
            errors.append(f"{filename}: {e}")
            logger.error("Error processing %s: %s", filename, e)

    if processed_count == 0 and errors:
        raise HTTPException(
            status_code=400,
            detail=f"No files processed. Errors: {'; '.join(errors)}",
        )

    message = f"Successfully processed {processed_count} file(s)"
    if errors:
        message += f". Errors: {'; '.join(errors)}"

    return IngestResponse(success=True, message=message, files_processed=processed_count)

# TODO: rm once redis polling is functional
@router.delete("/chat/history/user/{user_id}")
async def delete_user_chat_history(user_id: str):
    """Delete all chat history for a user."""
    logger.info("DELETE /api/chat/history/user/%s", user_id)
    try:
        await chat_history_service.delete_user_sessions(user_id)
        return {"success": True, "message": "Deleted chat history for user"}
    except Exception as e:
        logger.error("Error deleting chat history for user %s: %s", user_id, e)
        raise HTTPException(status_code=500, detail=f"Failed to delete chat history: {str(e)}")


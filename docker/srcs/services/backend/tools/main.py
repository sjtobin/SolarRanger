from typing import Union, Literal
from pydantic import BaseModel
from urllib.parse import quote
from fastapi import FastAPI, HTTPException
from fastapi.responses import StreamingResponse
from fastapi.middleware.cors import CORSMiddleware
import httpx

import os
import json
import redis
import time
import uuid
import logging
import threading
import ssl

# r = redis.Redis(host='job_queue', port=6379, decode_responses=True)
REDIS_HOST = os.getenv("REDIS_HOST", "redis")
REDIS_PORT = int(os.getenv("REDIS_PORT", "6379"))
REDIS_SSL = os.getenv("REDIS_SSL", "false").lower() in {"1", "true", "yes"}
REDIS_CA_CERT = os.getenv("REDIS_CA_CERT", "/certs/ca.crt")

redis_kwargs = {
    "host": REDIS_HOST,
    "port": REDIS_PORT,
    "decode_responses": True,
}
if REDIS_SSL:
    redis_kwargs["ssl"] = True
    redis_kwargs["ssl_ca_certs"] = REDIS_CA_CERT

r = redis.Redis(**redis_kwargs)

RESULT_STREAM = os.getenv("REDIS_RESULT_STREAM", "openeo:results")
logger = logging.getLogger("backend")

def _result_stream_poller():
    last_id = "$"  # only new messages (no replays)
    while True:
        try:
            msgs = r.xread({RESULT_STREAM: last_id}, count=1, block=5000)
            if not msgs:
                continue
            for _stream, entries in msgs:
                for msg_id, fields in entries:
                    last_id = msg_id
                    payload = fields.get("payload")
                    job_id = fields.get("job_id")
                    if not job_id or not payload:
                        logger.warning("Result missing fields: id=%s fields=%s", msg_id, fields)
                        continue
                    try:
                        result = json.loads(payload)
                    except Exception:
                        result = {}

                    now = str(time.time())
                    status = result.get("status", "UNKNOWN")
                    error_code = result.get("error_code")
                    error_message = result.get("error_message")

                    # Cancelled status overrides!
                    current_status = r.hget(f"job:{job_id}", "status")
                    if current_status == "CANCELLED":
                        continue

                    # Store status summary
                    r.hset(f"job:{job_id}", mapping={
                        "status": status,
                        "error_code": error_code or "",
                        "error_message": error_message or "",
                        "result_payload": payload,
                        "finished_at": now,
                        "updated_at": now,
                    })
        except ssl.SSLWantReadError:
            # Non-blocking TLS read can time out on XREAD poll; retry quietly.
            continue
        except Exception as exc:
            logger.exception("Result poller error: %s", exc)
            time.sleep(2)

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # here specify your frontend domain
    allow_methods=["*"],
    allow_headers=["*"],
)

class BBox(BaseModel):
    north: float
    east: float
    south: float
    west: float

class Polygon(BaseModel):
    # GeoJSON Polygon
    type: Literal["Polygon"] = "Polygon"
    coordinates: list[list[list[float]]]

class Item(BaseModel):
    user_id: str
    data: BBox

class JobOptions(BaseModel):
    basemap_zoom: int | None = None
    use_local_scale: bool | None = None
    fetch_concurrency: int | None = None
    provider_delay_seconds: float | None = None
    write_geotiff: bool | None = None
    verbose: bool | None = None

class JobRequestIn(BaseModel):
    bbox: BBox | None = None
    polygon: Polygon | None = None
    product: str = "solar_potential"
    options: JobOptions | None = None

## HTTP routes
@app.on_event("startup")
def start_result_poller():
    t = threading.Thread(target=_result_stream_poller, daemon=True)
    t.start()

# set root directory
@app.get("/")
def read_root():
    return {"ai": "ba"}

@app.post("/jobs")
def create_job(req: JobRequestIn):
    user_id = os.getenv("DEFAULT_USER_ID", "dev-user")
    job_id = str(uuid.uuid4())

    now = str(time.time())
    r.hset(f"job:{job_id}", mapping={
        "status": "QUEUED",
        "created_at": now,
        "updated_at": now,
    })

    payload = {
        "schema_version": "1.0",
        "user_id": user_id,
        "job_id": job_id,
        "bbox": req.bbox.model_dump() if req.bbox else None,
        "product": req.product,
    }

    def _polygon_from_bbox(b: BBox) -> dict:
        return {
            "type": "Polygon",
            "coordinates": [[
                [b.west, b.south],
                [b.east, b.south],
                [b.east, b.north],
                [b.west, b.north],
                [b.west, b.south],
            ]]
        }

    def _bbox_from_polygon(p: Polygon) -> BBox:
        coords = p.coordinates[0]
        lons = [c[0] for c in coords]
        lats = [c[1] for c in coords]
        return BBox(
            west=min(lons),
            south=min(lats),
            east=max(lons),
            north=max(lats),
        )

    if (req.bbox is None) == (req.polygon is None):
        raise HTTPException(status_code=400, detail="Provide exactly one of bbox or polygon")

    if req.polygon is not None:
        payload["polygon"] = req.polygon.model_dump()
        if req.bbox is None:
            req = req.model_copy(update={"bbox": _bbox_from_polygon(req.polygon)})
    else:
        # bbox-only request
        payload["polygon"] = _polygon_from_bbox(req.bbox)

    payload["bbox"] = req.bbox.model_dump()

    if req.options is not None:
        payload["options"] = req.options.model_dump(exclude_none=True)

    r.xadd("openeo:jobs", {"payload": json.dumps(payload)})
    return {"job_id": job_id, "status": "QUEUED"}

@app.get("/jobs/{job_id}")
def get_job_status(job_id: str):
    data = r.hgetall(f"job:{job_id}")
    if not data:
        raise HTTPException(status_code=404, detail="Job not found")
    return {
        "job_id": job_id,
        "status": data.get("status"),
        "created_at": data.get("created_at"),
#        "started_at": data.get("started_at"),
        "finished_at": data.get("finished_at"),
        "updated_at": data.get("updated_at"),
        "error_code": data.get("error_code"),
        "error_message": data.get("error_message"),
    }

@app.get("/jobs/{job_id}/results")
def get_job_results(job_id: str):
    data = r.hgetall(f"job:{job_id}")
    if not data:
        raise HTTPException(status_code=404, detail="Job not found")

    status = data.get("status")
    payload = data.get("result_payload")

    if not payload:
        # Job exists but no result yet
        raise HTTPException(status_code=202, detail="Result not ready")

    try:
        result = json.loads(payload)
    except Exception:
        if not isinstance(result, dict): # TEMPORARY! UNTIL FRONTEND MOCKUP IS FULLY REPLACED
            raise HTTPException(status_code=500, detail="Invalid stored result payload")

    artifacts = []
    for idx, a in enumerate(result.get("artifacts", [])):
        if not isinstance(a, dict):
            raise HTTPException(status_code=500, detail=f"Invalid artifact at index {idx}")
        # Worker artifact has: kind, path, mime
        mime = a.get("mime")
        kind = a.get("kind")
        path = a.get("path")
        if not mime or not kind or not path:
            raise HTTPException(status_code=500, detail=f"Malformed artifact at index {idx}")
        rel = path[len("/data/"):] if path.startswith("/data/") else None
        if not rel:
            raise HTTPException(status_code=500, detail=f"Unexpected artifact path at index {idx}")
        artifacts.append({
            "id": str(idx),
            "name": os.path.basename(path),
            "type": mime,
            "kind": kind,
            "path": path,
            "download_url": f"/downloads/{quote(rel)}",
        })

    return {
        "job_id": job_id,
        "status": result.get("status", status),
        "artifacts": artifacts,
        "stats": result.get("stats", {}),
        "metadata": result.get("metadata", {}),
    }

@app.get("/jobs/{job_id}/results/{artifact_id}")
def get_job_artifact(job_id: str, artifact_id: int):
    data = r.hgetall(f"job:{job_id}")
    if not data:
        raise HTTPException(status_code=404, detail="Job not found")

    payload = data.get("result_payload")
    if not payload:
        raise HTTPException(status_code=202, detail="Result not ready")

    try:
        result = json.loads(payload)
    except Exception:
        raise HTTPException(status_code=500, detail="Invalid stored result payload")

    artifacts = result.get("artifacts", [])
    if artifact_id < 0 or artifact_id >= len(artifacts):
        raise HTTPException(status_code=404, detail="Artifact not found")

    a = artifacts[artifact_id]
    path = a.get("path")
    if not path:
        raise HTTPException(status_code=500, detail="Malformed artifact")

    # Minimal ownership check stub (dev-only)
    current_user = os.getenv("DEFAULT_USER_ID", "dev-user")
    job_user = result.get("user_id") or data.get("user_id")
    if job_user and job_user != current_user:
        raise HTTPException(status_code=403, detail="Forbidden")

    # Convert absolute /data/... path to /downloads/... URL
    if not path.startswith("/data/"):
        raise HTTPException(status_code=500, detail="Unexpected artifact path")

    rel = path[len("/data/"):]
    return {"download_url": f"/downloads/{quote(rel)}"}

# # set paths to resources
# @app.get("/items/{item_id}")
# def read_item(item_id: int, q: Union[str, None] = None):
#     match item_id:
#         #        case 0:
#         #            return 
#         #                r.rpush('openEO_queue', 'dynamic_job_id')
#         #                r.json.set('dynamic_job_id',  {NE, NW, SE, SW})
#         case 1:
#             return {"name": "beebop", "style": 1}
#         case 2:
#             return {"name": "rocksteady", "style": 0}
#         case _:  # default case
#             return {"item_id": item_id, "q": q}

@app.delete("/jobs/{job_id}")
def cancel_job(job_id: str):
    data = r.hgetall(f"job:{job_id}")
    if not data:
        raise HTTPException(status_code=404, detail="Job not found")

    now = str(time.time())
    r.hmset(f"job:{job_id}", {
        "status": "CANCELLED",
        "updated_at": now,
    })

    return {"job_id": job_id, "status": "CANCELLED"}

CHATBOT_URL = os.getenv("CHATBOT_URL", "http://chat-bot:3232")
_chatbot_client: httpx.AsyncClient | None = None

@app.on_event("startup")
async def _start_chatbot_client():
    global _chatbot_client
    _chatbot_client = httpx.AsyncClient(
        base_url=CHATBOT_URL,
        timeout=httpx.Timeout(10.0, read=120.0),  # 120s read timeout for streaming
    )

@app.on_event("shutdown")
async def _stop_chatbot_client():
    global _chatbot_client
    if _chatbot_client:
        await _chatbot_client.aclose()

class ChatMessageProxy(BaseModel):
    message: str
    session_id: str | None = None

@app.post("/chat")
async def chat(body: ChatMessageProxy):
    """Proxy chat to the chat-bot service. Streams SSE through to the client."""
    try:
        req = _chatbot_client.build_request(
            "POST", "/api/chat",
            json=body.model_dump(exclude_none=False),
        )
        resp = await _chatbot_client.send(req, stream=True)
        resp.raise_for_status()

        async def _relay():
            try:
                async for chunk in resp.aiter_bytes():
                    yield chunk
            finally:
                await resp.aclose()

        return StreamingResponse(
            _relay(),
            media_type="text/event-stream",
            headers={
                "Cache-Control": "no-cache",
                "Connection": "keep-alive",
                "X-Accel-Buffering": "no",
            },
        )
    except httpx.ConnectError:
        raise HTTPException(status_code=503, detail="Chat-bot service is unavailable")
    except httpx.HTTPStatusError as exc:
        body = await resp.aread()
        await resp.aclose()
        raise HTTPException(status_code=exc.response.status_code, detail=body.decode())
    except httpx.TimeoutException:
        raise HTTPException(status_code=504, detail="Chat-bot service timed out")

@app.get("/chat/history/{session_id}")
async def chat_history(session_id: str):
    try:
        resp = await _chatbot_client.get(f"/api/chat/history/{session_id}")
        resp.raise_for_status()
        return resp.json()
    except httpx.ConnectError:
        raise HTTPException(status_code=503, detail="Chat-bot service is unavailable")
    except httpx.HTTPStatusError as exc:
        raise HTTPException(status_code=exc.response.status_code, detail=exc.response.text)
    except httpx.TimeoutException:
        raise HTTPException(status_code=504, detail="Chat-bot service timed out")

#    r.xadd(
#            "openeo:jobs",
#            {"payload": json.dumps({
#              "schema_version": "1.0",
#              "user_id": "demo-user",
#              "job_id": "berlin-0001",
#              "bbox": {
#                "west": 13.30,
#                "south": 52.38,
#                "east": 13.60,
#                "north": 52.55
#              },
#              "product": "solar_potential",
#              "options": {
#                "basemap_zoom": 12,
#                "use_local_scale": False,
#                "fetch_concurrency": 3,
#                "provider_delay_seconds": 0.0,
#                "write_geotiff": True,
#                "verbose": False
#              }
#            })

# @app.post("/items/{item_id}")
# # def create_job(req: JobRequestIn):
# def create_job(item_id: int, item: Item):
#     match item_id:
#         case 0:
#             user_id = os.getenv("DEFAULT_USER_ID", "dev-user")
#             job_id = str(uuid.uuid4())
# 
#             payload = {
#                 "schema_version": "1.0",
#                 "user_id": user_id,
#                 "job_id": job_id,
#                 "bbox": item.data.model_dump(),
# 
#                 "product": "solar_potential",
#             }
# 
#             r.xadd("openeo:jobs", {"payload": json.dumps(payload)})
# 
#     return {"job_id": job_id, "status": "QUEUED"}


## set paths for PUT requests
#@app.put("/items/{item_id}")
#def update_item(item_id: int, item: Item):
#
#    match item_id:
#        case 0:
#            # r.xadd('test_post_queue', item.dict())
#            # rather add all items as strings explicitly
#            r.xadd('openeo:jobs', {k: str(v) for k, v in item.dict().items()})

#@app.put("/items/{item_id}")
#def update_item(item_id: int, item: Item):
#    print("=== FastAPI received request ===")
#    print("item_id (path param):", item_id)
#    print("item (body):", item.dict())
#    print("Raw item JSON:", item.json())
#    print("===============================")
#
#    match item_id:
#        case 0:
#            r.xadd('test_post_queue', {k: str(v) for k, v in item.dict().items()})
#            #pass
#
#    return {"status": "received"}

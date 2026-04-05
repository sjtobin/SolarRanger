from typing import Union, Literal
from pydantic import BaseModel
from urllib.parse import quote
from fastapi import FastAPI, HTTPException, Request
from fastapi.responses import StreamingResponse
import resend
import httpx
import os
import json
import redis
import time
import uuid
import logging
import threading
import ssl

# ---------------------------------------------------------------------------
# INIT REDIS
# ---------------------------------------------------------------------------

REDIS_HOST = os.getenv("REDIS_HOST", "redis")
REDIS_PORT = int(os.getenv("REDIS_PORT", "6379"))
REDIS_SSL = os.getenv("REDIS_SSL", "false").lower() in {"1", "true", "yes"}
REDIS_CA_CERT = os.getenv("REDIS_CA_CERT", "/certs/ca.crt")
RESULT_STREAM = os.getenv("REDIS_RESULT_STREAM", "openeo:results")
GDPR_DELETE_STREAM = os.getenv("REDIS_GDPR_DELETE_STREAM", "gdpr:delete")
GDPR_DELETE_STATUS_HASH = "gdpr:delete:status"
ACCOUNT_SERVICE_USER_ID_URL = os.getenv("ACCOUNT_SERVICE_USER_ID_URL")
SERVICE_NAMES = [s.strip() for s in os.getenv("SERVICE_NAMES", "").split(",") if s.strip()]
RESEND_API_KEY = os.getenv("RESEND_API_KEY")
ACCOUNT_SERVICE_URL = os.getenv("ACCOUNT_SERVICE_URL")

redis_kwargs = {
    "host": REDIS_HOST,
    "port": REDIS_PORT,
    "ssl_ca_certs": REDIS_CA_CERT,
    "decode_responses": True,
    "ssl": True
}

r = redis.Redis(**redis_kwargs)

logger = logging.getLogger("uvicorn.error")

# ---------------------------------------------------------------------------
# OPENEO JOBS
# ---------------------------------------------------------------------------
# cancelled jobs skipped so status is never overwritten

def _result_stream_poller() -> None:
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



# ---------------------------------------------------------------------------
# GDPR JOBS
# ---------------------------------------------------------------------------

def _gdpr_delete_poller():
    while True:
        try:
            all_jobs = r.hgetall(GDPR_DELETE_STATUS_HASH)
        
            # check all current jobs for completion
            # extract entry_id and remaining services
            for entry_id, remaining_bytes in all_jobs.items():
                remaining = int(remaining_bytes)

                if remaining <= 0:
                    entries = r.xrange(GDPR_DELETE_STREAM, entry_id, entry_id)
                    email = entries[0][1]["email"] if entries else None
                    name = entries[0][1]["name"] if entries else None
                    r.hdel(GDPR_DELETE_STATUS_HASH, entry_id)
                    r.xdel(GDPR_DELETE_STREAM, entry_id)
                    logger.info(f"GDPR deletion completed:job {entry_id}")
                    # TODO: inform frontend job done
                    gdpr_del_msg = f"Hello {name}, your SolarScout data has been deleted."
                    
                    resend.api_key = RESEND_API_KEY

                    res = resend.Emails.send({
                        "from": "noreply@crisppackettriangle.de",
                        "to": email,
                        "subject": "SolarScout Data Deletion Request",
                        "html": f"<p>{gdpr_del_msg}</p>"
                    })
                    logger.info("Del confirm email id: %s", res["id"])

        except Exception as exp:
            logger.exception("_gdpr_delete_poller error: %s", exp)
            pass
        time.sleep(2)  # avoid constant calls to redis

# ---------------------------------------------------------------------------
# GET USER ID
# ---------------------------------------------------------------------------

def get_user_creds(request: Request) -> str:
    logger.info(
        "Incoming request: method=%s url=%s headers=%s cookies=%s",
        request.method,
        request.url,
        dict(request.headers),
        dict(request.cookies),
    )

    session_cookie = request.cookies.get("auth_token")
    try:
        with httpx.Client(verify="/certs/ca.crt") as client:
            response = client.get(
                ACCOUNT_SERVICE_USER_ID_URL,
                cookies={"auth_token": session_cookie},
            )
            ###### REMOVE LOGGING OF DATA / ID IN PRODUCTION
            response.raise_for_status()
            data = response.json()
            logger.info(
                "Account service /auth/me response: %s",
                json.dumps(data, indent=2)
            )
            id = data["id"]
            email = data["email"]
            name = data["fullName"]
            if (len(id) == 0 or len(email) == 0 or len(name) == 0):
                return None
            logger.info("User id: %s <-------", id)
            return [str(id), str(email), str(name)]
    except httpx.HTTPStatusError as e:
        logger.error("Auth service returned error %s: %s", e.response.status_code, e.response.text)
    except httpx.RequestError as e:
        logger.error("Could not reach auth service: %s", e)
    except Exception as e:
        logger.error("Unexpected error in get_user_id: %s", e)
    return None

# ---------------------------------------------------------------------------
# INIT API
# ---------------------------------------------------------------------------

app = FastAPI()

# ---------------------------------------------------------------------------
# SCHEMAS FOR JSON RECEIVED OVER ENDPOINTS
# ---------------------------------------------------------------------------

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


class DeleteDataRequest(BaseModel):
    confirmation: str

# ---------------------------------------------------------------------------
# ROUTES
# ---------------------------------------------------------------------------

@app.get("/")
def read_root():
    return {"status": "ok"}

@app.on_event("startup")
def start_result_poller():
    t = threading.Thread(target=_result_stream_poller, daemon=True)
    t.start()

@app.on_event("startup")
def start_gdpr_delete_poller():
    t = threading.Thread(target=_gdpr_delete_poller, daemon=True)
    t.start()

# create a job for openeo-worker
@app.post("/jobs")
def create_job(req: JobRequestIn, request: Request):
    creds = get_user_creds(request)
    if not creds:
        raise HTTPException(status_code=401, detail="Authentication required")
    user_id = creds[0]
    job_id = str(uuid.uuid4())

    now = str(time.time())
    r.hset(f"job:{job_id}", mapping={
        "user_id": user_id,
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


# frontend polls for status of job
@app.get("/jobs/{job_id}")
def get_job_status(job_id: str, request: Request):
    creds = get_user_creds(request)
    if not creds:
        raise HTTPException(status_code=401, detail="Authentication required")
    user_id = creds[0]
    data = r.hgetall(f"job:{job_id}")
    if not data:
        raise HTTPException(status_code=404, detail="Job not found")
    if data.get("user_id") != user_id:
        raise HTTPException(status_code=403, detail="Forbidden")
    return {
        "job_id": job_id,
        "status": data.get("status"),
        "created_at": data.get("created_at"),
        "finished_at": data.get("finished_at"),
        "updated_at": data.get("updated_at"),
        "error_code": data.get("error_code"),
        "error_message": data.get("error_message"),
    }


@app.get("/jobs/{job_id}/results")
def get_job_results(job_id: str, request: Request):
    creds = get_user_creds(request)
    if not creds:
        raise HTTPException(status_code=401, detail="Authentication required")
    
    user_id = creds[0]
    data = r.hgetall(f"job:{job_id}")
    if not data:
        raise HTTPException(status_code=404, detail="Job not found")

    if data.get("user_id") != user_id:
        raise HTTPException(status_code=403, detail="Forbidden")
    
    status = data.get("status")
    payload = data.get("result_payload")

    result = {}
    if payload:
        try:
            result = json.loads(payload)
        except Exception:
            if status != "FAILED":
                raise HTTPException(status_code=500, detail="Invalid stored result payload")

    artifacts = []
    for idx, a in enumerate(result.get("artifacts", [])):
        if not isinstance(a, dict):
            raise HTTPException(status_code=500, detail=f"Invalid artifact at index {idx}")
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
        "error_code": result.get("error_code") or data.get("error_code"),
        "jobErrorMessage": result.get("error_message") or data.get("error_message"),
    }


# TODO: remove min ownership check for production
# returns url for download
@app.get("/jobs/{job_id}/results/{artifact_id}")
def get_job_artifact(job_id: str, artifact_id: int, request: Request):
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

    # Ownership check
    creds = get_user_creds(request)
    if not creds:
        raise HTTPException(status_code=401, detail="Authentication required")
    user_id = creds[0]
    job_user = data.get("user_id") or result.get("user_id")
    if job_user != user_id:
        raise HTTPException(status_code=403, detail="Forbidden")    

    # Convert absolute /data/... path to /downloads/... URL
    if not path.startswith("/data/"):
        raise HTTPException(status_code=500, detail="Unexpected artifact path")

    rel = path[len("/data/"):]
    return {"download_url": f"/downloads/{quote(rel)}"}


# cancel a job
@app.delete("/jobs/{job_id}")
def cancel_job(job_id: str, request: Request):
    creds = get_user_creds(request)
    if not creds:
        raise HTTPException(status_code=401, detail="Authentication required")
    user_id = creds[0]
    data = r.hgetall(f"job:{job_id}")
    if not data:
        raise HTTPException(status_code=404, detail="Job not found")
    if data.get("user_id") != user_id:
        raise HTTPException(status_code=403, detail="Forbidden")

    logger.info("Cancel requested job_id=%s", job_id)

    now = str(time.time())
    r.hset(
        f"job:{job_id}", 
        mapping={
            "status": "CANCELLING",
            "updated_at": now,
        },
    )

    logger.info(
        "Cancel persisted job_id=%s status=%s",
        job_id,
        r.hget(f"job:{job_id}", "status"),
    )

    return {"job_id": job_id, "status": "CANCELLING"}

# TODO: set redis job success for account-service on successful response from account service
# TODO: how do we handle partial successful deletion? If no user data exists for service (already deleted)
# counts as successful? allows for retry for other services

# entry_id - what workers use to acknowledge
# STATUS_HASH - updated with the number of services still to process job
# SERVICE_NAMES - all the services that will consume job

@app.delete("/me")
def delete_account(request: Request, delete_request: DeleteDataRequest = None):                                              

    logger.info("Received DELETE /me request. delete_request:\n%s:", delete_request)
    # TODO: check for admin delete request
    if request.headers.get("admin") == "true":
        admin_delete = True
        user_id = request.headers.get("user-id")
        logger.info(f"success: admin route: user id: {user_id} <<<<<<<<<<<<<<<<<")
        try:
            with httpx.Client(verify="/certs/ca.crt") as client:
                logger.info("Get user info <<<<<<<<<<<")
                response = client.request(
                    method="GET",
                    url=f"https://account-service:8000/api/v1/admin/users/{user_id}",
                    cookies={"auth_token": request.cookies.get("auth_token")},
                )
                response.raise_for_status()
                logger.info("Got user info successfully. Response:\n%s", response)
        except httpx.HTTPStatusError as e:
            logger.error(
                "HTTP error when forwarding to account-service: %s %s",
                e.response.status_code, e.response.text
            )
            try:
                detail = e.response.json()
            except Exception:
                detail = e.response.text
            raise HTTPException(status_code=e.response.status_code, detail=detail)
        logger.info(f"success: response:\n{response.json()} <<<<<<<<<<<<<<<<<")
        user_data = response.json()
        user_email = user_data["email"]
        user_name = user_data["fullName"]
    else:
        admin_delete = False
        creds = get_user_creds(request)
        if not creds:
            raise HTTPException(status_code=401, detail="Authentication required")
        user_id = creds[0]
        user_email = creds[1]
        user_name = creds[2]

    # TODO: check id request successful
    entry_id = r.xadd(GDPR_DELETE_STREAM, {"user_id": user_id, "email": user_email, "name": user_name})
    
    # add deletion job to stream
    # create status counter for all services to track delete completion
    # stream entry id generated by xadd is key for hash associating the
    # stream entry and the hash
    r.hset(GDPR_DELETE_STATUS_HASH, entry_id, len(SERVICE_NAMES))

    # forward job to account-service
    if not admin_delete:
        try:
            with httpx.Client(verify="/certs/ca.crt") as client:
                logger.info("Forwarding DELETE /me to account-service: %s", ACCOUNT_SERVICE_URL)
                response = client.request(
                    method=request.method,
                    url=ACCOUNT_SERVICE_URL,
                    json=delete_request.dict(),
                    cookies={"auth_token": request.cookies.get("auth_token")},
                )
                response.raise_for_status()
                logger.info("Forwarded DELETE /me to account-service successfully. Response:\n%s", response)
        except httpx.HTTPStatusError as e:
            logger.error(
                "HTTP error when forwarding to account-service: %s %s",
                e.response.status_code, e.response.text
            )
            try:
                detail = e.response.json()
            except Exception:
                detail = e.response.text
            raise HTTPException(status_code=e.response.status_code, detail=detail)
    
    return {"detail": "Deleting all user data..."}


# ---------------------------------------------------------------------------
# CHATBOT
# ---------------------------------------------------------------------------

# TODO: order by category, e.g. schema, routes, etc, or by service
# current code organisation is inconsistent 
CHATBOT_URL = os.getenv("CHATBOT_URL", "https://chat-bot:3232")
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
    current_page: str | None = None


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


from __future__ import annotations
from pathlib import Path
from openeo_worker.logging_config import configure_logging
from openeo_worker.schemas import JobRequest, JobResult, ArtifactRef
from openeo_worker.db import JobDB
from openeo_worker.processing import run_solar_potential_job
from openeo_worker.redis_streams import ensure_group, read_one, ack, add
import shutil
import os
import time
import redis
import logging
# import json

logger = logging.getLogger(__name__)

WORKER_VERSION = os.getenv("WORKER_VERSION", "dev")

DATA_ROOT = Path(os.getenv("DATA_ROOT", "/data"))
DB_PATH = Path(os.getenv("DB_PATH", str(DATA_ROOT / "db" / "openeo.sqlite")))

REQUEST_STREAM = os.getenv("REDIS_REQUEST_STREAM", "openeo:jobs")
REQUEST_GROUP = os.getenv("REDIS_REQUEST_GROUP", "openeo-workers")
CONSUMER_NAME = os.getenv("REDIS_CONSUMER_NAME", os.getenv("HOSTNAME", "worker-1"))

RESULT_STREAM = os.getenv("REDIS_RESULT_STREAM", "openeo:results")


def job_base_dir(user_id: str, job_id: str) -> Path:
    return DATA_ROOT / "users" / user_id / "jobs" / job_id


def main():
    configure_logging()

    redis_url = os.getenv("REDIS_URL", "redis://redis:6379/0")
    redis_ca_cert = os.getenv("REDIS_CA_CERT", "")
    redis_kwargs = {"decode_responses": True}
    if redis_url.startswith("rediss://") and redis_ca_cert:
        redis_kwargs["ssl_ca_certs"] = redis_ca_cert
    r = redis.Redis.from_url(redis_url, **redis_kwargs)

    for attempt in range(1, 11):
        try:
            ensure_group(r, REQUEST_STREAM, REQUEST_GROUP)
            break
        except Exception as exc:
            if attempt == 10:
                raise
            wait = attempt * 2
            logger.warning(f"Redis not ready (attempt {attempt}/10): {exc}. Retrying in {wait}s...")
            time.sleep(wait)

    db = JobDB(DB_PATH)

    logger.info(f"Worker starting. stream={REQUEST_STREAM} group={REQUEST_GROUP} consumer={CONSUMER_NAME} data_root={DATA_ROOT}")
    
    last_id = "0"
    while True:
        # --------------------------------------------------------------
        # gdpr deletion
        # --------------------------------------------------------------
        del_msgs = r.xread({"gdpr:delete": last_id}, count=1, block=5000)
        if not del_msgs:
            pass
        else:
            for _stream, entries in del_msgs:
                for entry_id, fields in entries:
                    user_id = fields.get("user_id")
                    # deletion logic
                    # shutil safer than f"rm -rf data/users/{user_id}"
                    # as a shell command through os.system
                    if (user_id):
                        try:
                            shutil.rmtree(f"/data/users/{user_id}")
                        except Exception as e:
                            # no data to delete
                            logger.warning(f"/data/users{user_id}: {e}")
                        finally:
                            r.hincrby("gdpr:delete:status", entry_id, -1)
                            last_id = entry_id

        # --------------------------------------------------------------
        

        item = read_one(r, REQUEST_STREAM, REQUEST_GROUP, CONSUMER_NAME, block_ms=5000)
        if not item:
            continue
        msg_id, fields = item

        raw = fields.get("payload")
        if not raw:
            # Malformed message: ack to avoid poison-loop.
            logger.error(f"Missing 'payload' field in message id={msg_id}. Acking.")
            ack(r, REQUEST_STREAM, REQUEST_GROUP, msg_id)
            continue

        try:
            req = JobRequest.model_validate_json(raw)
        except Exception as e:
            logger.error(f"Invalid job payload. id={msg_id} err={e}. Acking.")
            ack(r, REQUEST_STREAM, REQUEST_GROUP, msg_id)
            continue

        job_id = req.job_id
        current_status = r.hget(f"job:{job_id}", "status")
        if current_status in {"CANCELLING", "CANCELLED"}:
            logger.info(f"Skipping cancelled job_id={job_id} msg_id={msg_id}")
            ack(r, REQUEST_STREAM, REQUEST_GROUP, msg_id)
            continue

        now = str(time.time())
        r.hset(f"job:{job_id}", mapping={
            "status": "RUNNING",
            "updated_at": now,
        })
        job_dir = job_base_dir(req.user_id, job_id)
        job_dir.mkdir(parents=True, exist_ok=True)

        # Persist request for reproducibility
        (job_dir / "request.json").write_text(req.model_dump_json(indent=2), encoding="utf-8")

        bbox_display = (req.bbox.west, req.bbox.south, req.bbox.east, req.bbox.north)

        # bbox_fetch gets computed inside processing; store display initially
        db.upsert_created(
            job_id,
            schema_version=req.schema_version,
            product=req.product,
            user_id=req.user_id,
            bbox_display=req.bbox.model_dump(),
            bbox_fetch=req.bbox.model_dump(),
            options=req.options.model_dump(),
            request=req.model_dump(),
            worker_version=WORKER_VERSION,
        )
        db.mark_started(job_id)

        try:
            out = run_solar_potential_job(
                job_id=job_id,
                bbox_display_4326=bbox_display,
                job_dir=job_dir,
                options=req.options.model_dump(),
                polygon=req.polygon.model_dump() if req.polygon else None,
            )

            jr = JobResult(
                job_id=job_id,
                status="SUCCEEDED",
                artifacts=[ArtifactRef(**a) for a in out["artifacts"]],
                stats=out["stats"],
                metadata=out["metadata"],
            )
            
            # job_dir is a Path object (an instantiatoin of the Path class) with / overloaded
            # to concatenate paths
            (job_dir / "result.json").write_text(jr.model_dump_json(indent=2), encoding="utf-8")

            db.mark_succeeded(
                job_id,
                artifacts={"items": [a.model_dump() for a in jr.artifacts]},
                stats=jr.stats,
                metadata=jr.metadata,
                result=jr.model_dump(),
            )

            add(r, RESULT_STREAM, {"job_id": job_id, "payload": jr.model_dump_json()})
            ack(r, REQUEST_STREAM, REQUEST_GROUP, msg_id)

            logger.info(f"Job SUCCEEDED job_id={job_id} msg_id={msg_id}")

        except Exception as e:
            msg = str(e)
            logger.error("Job failed with user-facing message job_id=%s message=%s",
                         job_id,
                         msg[:2000]
            )

            # If user cancelled while job was running, keep CANCELLED state and do not overwrite to FAILED.
            current_status = r.hget(f"job:{job_id}", "status")
            if current_status in {"CANCELLING", "CANCELLED"}:
                logger.info(f"Job cancelled during processing job_id={job_id} msg_id={msg_id}")
                ack(r, REQUEST_STREAM, REQUEST_GROUP, msg_id)
                continue

            logger.exception(f"Job FAILED job_id={job_id} msg_id={msg_id} err={msg}")

            jr = JobResult(
                job_id=job_id,
                status="FAILED",
                artifacts=[],
                stats={},
                metadata={},
                error_code="PROCESSING_ERROR",
                error_message=msg[:2000],
            )
            (job_dir / "result.json").write_text(jr.model_dump_json(indent=2), encoding="utf-8")
            db.mark_failed(job_id, error_code="PROCESSING_ERROR", error_message=msg[:2000], result=jr.model_dump())

            add(r, RESULT_STREAM, {"job_id": job_id, "payload": jr.model_dump_json()})
            # Ack request to avoid infinite retry storms; backend-manager can re-enqueue if desired.
            ack(r, REQUEST_STREAM, REQUEST_GROUP, msg_id)


if __name__ == "__main__":
    main()

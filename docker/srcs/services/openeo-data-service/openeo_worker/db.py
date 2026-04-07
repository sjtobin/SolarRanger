from __future__ import annotations

import json
import sqlite3

from pathlib import Path
from typing import Any, Dict, Optional
from datetime import datetime, timezone

def now_iso_utc() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="milliseconds").replace("+00:00", "Z")

SCHEMA_SQL = """
CREATE TABLE IF NOT EXISTS jobs (
  job_id TEXT PRIMARY KEY,
  status TEXT NOT NULL,
  created_at TEXT NOT NULL,
  started_at TEXT,
  finished_at TEXT,

  schema_version TEXT,
  product TEXT,
  user_id TEXT,

  bbox_display_json TEXT,
  bbox_fetch_json TEXT,
  options_json TEXT,
  request_json TEXT,

  artifacts_json TEXT,
  stats_json TEXT,
  metadata_json TEXT,
  result_json TEXT,

  worker_version TEXT,
  attempt INTEGER DEFAULT 0,

  error_code TEXT,
  error_message TEXT
);

CREATE INDEX IF NOT EXISTS idx_jobs_status ON jobs(status);
"""

class JobDB:
    def __init__(self, db_path: Path):
        db_path.parent.mkdir(parents=True, exist_ok=True)
        self.db_path = db_path
        self._init()

    def _conn(self):
        return sqlite3.connect(self.db_path)

    def _init(self):
        with self._conn() as c:
            c.executescript(SCHEMA_SQL)

    def upsert_created(self, job_id: str, *, schema_version: str, product: str, user_id: str,
                       bbox_display: Dict[str, Any], bbox_fetch: Dict[str, Any],
                       options: Dict[str, Any], request: Dict[str, Any],
                       worker_version: str):
        with self._conn() as c:
            c.execute(
                """
                INSERT INTO jobs(job_id, status, created_at, schema_version, product, user_id,
                                 bbox_display_json, bbox_fetch_json, options_json, request_json,
                                 worker_version, attempt)
                VALUES(?, 'CREATED', ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)
                ON CONFLICT(job_id) DO UPDATE SET
                  schema_version=excluded.schema_version,
                  product=excluded.product,
                  user_id=excluded.user_id,
                  bbox_display_json=excluded.bbox_display_json,
                  bbox_fetch_json=excluded.bbox_fetch_json,
                  options_json=excluded.options_json,
                  request_json=excluded.request_json,
                  worker_version=excluded.worker_version
                """,
                (
                    job_id, now_iso_utc(), schema_version, product, user_id,
                    json.dumps(bbox_display), json.dumps(bbox_fetch),
                    json.dumps(options), json.dumps(request),
                    worker_version
                )
            )

    def mark_started(self, job_id: str):
        with self._conn() as c:
            c.execute(
                "UPDATE jobs SET status='RUNNING', started_at=?, attempt=attempt+1 WHERE job_id=?",
                (now_iso_utc(), job_id)
            )

    def mark_succeeded(self, job_id: str, *, artifacts: Dict[str, Any], stats: Dict[str, Any],
                       metadata: Dict[str, Any], result: Dict[str, Any]):
        with self._conn() as c:
            c.execute(
                """
                UPDATE jobs SET status='SUCCEEDED', finished_at=?,
                  artifacts_json=?, stats_json=?, metadata_json=?, result_json=?,
                  error_code=NULL, error_message=NULL
                WHERE job_id=?
                """,
                (now_iso_utc(), json.dumps(artifacts), json.dumps(stats),
                 json.dumps(metadata), json.dumps(result), job_id)
            )

    def mark_failed(self, job_id: str, *, error_code: str, error_message: str, result: Optional[Dict[str, Any]] = None):
        with self._conn() as c:
            c.execute(
                """
                UPDATE jobs SET status='FAILED', finished_at=?,
                  error_code=?, error_message=?, result_json=COALESCE(?, result_json)
                WHERE job_id=?
                """,
                (now_iso_utc(), error_code, error_message, json.dumps(result) if result else None, job_id)
            )

    def mark_cancelled(self, job_id: str, *, error_code: str, error_message: str, result: Optional[Dict[str, Any]] = None):
        with self._conn() as c:
            c.execute(
                """
                UPDATE jobs SET status='CANCELLED', finished_at=?,
                  error_code=?, error_message=?, result_json=COALESCE(?, result_json)
                WHERE job_id=?
                """,
                (now_iso_utc(), error_code, error_message, json.dumps(result) if result else None, job_id)
            )

    def list_active_job_ids_for_user(self, user_id: str) -> list[str]:
        with self._conn() as c:
            rows = c.execute(
                """
                SELECT job_id
                FROM jobs
                WHERE user_id = ?
                  AND status IN ('CREATED', 'QUEUED', 'RUNNING', 'CANCELLING')
                """,
                (user_id,),
            ).fetchall()
            return [row[0] for row in rows]

    def delete_jobs_for_user(self, user_id: str):
        with self._conn() as c:
            c.execute(
                """
                DELETE FROM jobs
                WHERE user_id = ?
                """,
                (user_id,),
            )


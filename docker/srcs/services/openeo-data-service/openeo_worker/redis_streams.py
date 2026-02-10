from __future__ import annotations
import time
import redis
from typing import Dict, Any, Optional, Tuple


def ensure_group(r: redis.Redis, stream: str, group: str):
    try:
        # Create group starting from the beginning; MKSTREAM ensures stream exists.
        r.xgroup_create(stream, group, id="0-0", mkstream=True)
    except redis.ResponseError as e:
        # BUSYGROUP means it already exists.
        if "BUSYGROUP" not in str(e):
            raise


def read_one(r: redis.Redis, stream: str, group: str, consumer: str,
             block_ms: int = 5000) -> Optional[Tuple[str, Dict[str, Any]]]:
    resp = r.xreadgroup(groupname=group, consumername=consumer,
                        streams={stream: ">"}, count=1, block=block_ms)
    if not resp:
        return None
    # resp = [(stream_name, [(msg_id, {field: value, ...})])]
    _stream, messages = resp[0]
    msg_id, fields = messages[0]
    return msg_id, fields


def ack(r: redis.Redis, stream: str, group: str, msg_id: str):
    r.xack(stream, group, msg_id)


def add(r: redis.Redis, stream: str, fields: Dict[str, Any]) -> str:
    # Streams require string/bytes field values
    f = {k: (v if isinstance(v, (str, bytes)) else str(v)) for k, v in fields.items()}
    return r.xadd(stream, f)

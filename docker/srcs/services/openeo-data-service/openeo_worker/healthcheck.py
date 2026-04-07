from __future__ import annotations

import os
import sys
import redis

from pathlib import Path


def main() -> int:
    data_root = Path(os.getenv("DATA_ROOT", "/data"))
    redis_url = os.getenv("REDIS_URL", "redis://redis:6379/0")
    redis_ca_cert = os.getenv("REDIS_CA_CERT", "")

    redis_kwargs = {"decode_responses": True}
    if redis_url.startswith("rediss://") and redis_ca_cert:
        redis_kwargs["ssl_ca_certs"] = redis_ca_cert

    # data dir writable
    data_root.mkdir(parents=True, exist_ok=True)
    test_file = data_root / ".health_write_test"
    test_file.write_text("ok", encoding="utf-8")
    test_file.unlink(missing_ok=True)

    r = redis.Redis.from_url(redis_url, **redis_kwargs)
    if not r.ping():
        return 2
    return 0


if __name__ == "__main__":
    raise SystemExit(main())


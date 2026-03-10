import os
import redis


def main():

    redis_kwargs = {
        "host": os.getenv("REDIS_HOST", "redis"),
        "port": int(os.getenv("REDIS_PORT", "6379")),
        "decode_responses": True,
    }
    if os.getenv("REDIS_SSL", "false").lower() in {"1", "true", "yes"}:
        redis_kwargs["ssl"] = True
        redis_kwargs["ssl_ca_certs"] = os.getenv("REDIS_CA_CERT", "/app/certs/ca.crt")

    r = redis.Redis(**redis_kwargs)

    # setup redis stream / queue for GDPR deletion requests



if __name__ == "__main__":
    main()

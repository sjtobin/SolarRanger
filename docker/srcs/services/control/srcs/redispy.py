import os
import redis


def main():
    # r = redis.Redis(host="job_queue", port="6379", decode_responses=True)

    # r.set("openEO_database_queue", "test_job1")

    redis_kwargs = {
        "host": os.getenv("REDIS_HOST", "redis"),
        "port": int(os.getenv("REDIS_PORT", "6379")),
        "decode_responses": True,
    }
    if os.getenv("REDIS_SSL", "false").lower() in {"1", "true", "yes"}:
        redis_kwargs["ssl"] = True
        redis_kwargs["ssl_ca_certs"] = os.getenv("REDIS_CA_CERT", "/app/certs/ca.crt")
    r = redis.Redis(**redis_kwargs)
#    r.xadd(
#            "openEO_process_queue",
#            {
#                "user_id": "0",
#                "data": json.dumps({
#                    "north": {"lat": 51.52},
#                    "east": {"lng": -0.01},
#                    "south": {"lat": 51.48},
#                    "west": {"lng": -0.17}
#                    }),
#            }
#    )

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
#        }
#)


if __name__ == "__main__":
    main()

import redis
import json

def main():
    r = redis.Redis(host="job_queue", port="6379", decode_responses=True)
    
    r.set("openEO_database_queue", "test_job1")
    
    r.xadd(
            "openEO_process_queue",
            {
                "user_id": "0",
                "data": json.dumps({
                    "north": {"lat": 51.52},
                    "east": {"lng": -0.01},
                    "south": {"lat": 51.48},
                    "west": {"lng": -0.17}
                    }),
            }
    )


if __name__ == "__main__":
    main()

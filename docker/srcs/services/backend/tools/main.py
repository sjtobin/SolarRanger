from typing import Union
from fastapi import FastAPI
from pydantic import BaseModel
from fastapi.middleware.cors import CORSMiddleware

import os
import json
import redis
import uuid

r = redis.Redis(host='job_queue', port=6379, decode_responses=True)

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

class Item(BaseModel):
    user_id: str
    data: BBox

class JobRequestIn(BaseModel):
    bbox: BBox

# set root directory
@app.get("/")
def read_root():
    return {"ai": "ba"}

# set paths to resources
@app.get("/items/{item_id}")
def read_item(item_id: int, q: Union[str, None] = None):
    match item_id:
        #        case 0:
        #            return 
        #                r.rpush('openEO_queue', 'dynamic_job_id')
        #                r.json.set('dynamic_job_id',  {NE, NW, SE, SW})
        case 1:
            return {"name": "beebop", "style": 1}
        case 2:
            return {"name": "rocksteady", "style": 0}
        case _:  # default case
            return {"item_id": item_id, "q": q}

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

@app.post("/items/{item_id}")
# def create_job(req: JobRequestIn):
def create_job(item_id: int, item: Item):
    match item_id:
        case 0:
            user_id = os.getenv("DEFAULT_USER_ID", "dev-user")
            job_id = str(uuid.uuid4())

            payload = {
                "schema_version": "1.0",
                "user_id": user_id,
                "job_id": job_id,
                "bbox": item.data.model_dump(),

                "product": "solar_potential",
            }

            r.xadd("openeo:jobs", {"payload": json.dumps(payload)})

    return {"job_id": job_id, "status": "QUEUED"}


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

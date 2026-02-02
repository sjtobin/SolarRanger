from typing import Union
from fastapi import FastAPI
from pydantic import BaseModel
from fastapi.middleware.cors import CORSMiddleware

import redis

r = redis.Redis(host='job_queue', port=6379, decode_responses=True)

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # here specify your frontend domain
    allow_methods=["*"],
    allow_headers=["*"],
)

class Item(BaseModel):
    user_id: str
    data: str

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

# set paths for POST requests
@app.put("/items/{item_id}")
def update_item(item_id: int, item: Item):

    match item_id:
        case 0:
            # r.xadd('test_post_queue', item.dict())
            # rather add all items as strings explicitly
            r.xadd('test_post_queue', {k: str(v) for k, v in item.dict().items()})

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

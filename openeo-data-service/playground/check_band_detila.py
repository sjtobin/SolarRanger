import openeo
import json
import re
from pprint import pprint

BACKEND_URL = "https://umm-api.apps.eo4eu.eu/EO"
COLLECTION_ID = "ECMWF/ERA5_LAND/HOURLY"

conn = openeo.connect(BACKEND_URL)

meta = conn.describe_collection("ECMWF/ERA5_LAND/HOURLY")
dims = meta["cube:dimensions"]
bandinfo = dims["bands"].get("description")  # sometimes not present
#print(bandinfo)
#print(meta["summaries"])
#print(meta["assets"].keys())

for b in meta["summaries"]["eo:bands"]:
    if b["name"] in ["surface_solar_radiation_downwards", "surface_net_solar_radiation"]:
        print(b["name"], b.get("gee:units"), b.get("description","")[:80])

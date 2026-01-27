import openeo
import re

BACKEND_URL = "https://umm-api.apps.eo4eu.eu/EO"  # your EO4EU endpoint
COLLECTION_ID = "ECMWF/ERA5_LAND/HOURLY"

conn = openeo.connect(BACKEND_URL)
conn = openeo.connect()

meta = conn.describe_collection(COLLECTION_ID)
bands = meta.get("bands", [])
band_names = [b.get("name") for b in bands if b.get("name")]

print(f"Collection: {COLLECTION_ID}")
print("Bands:")
for n in band_names:
    print(" -", n)

# Heuristic shortlist
pat = re.compile(r"(ssrd|ssr|solar.*radiation|surface.*solar|radiation.*down)", re.I)
candidates = [n for n in band_names if pat.search(n)]
print("\nCandidates:")
for n in candidates:
    print(" *", n)

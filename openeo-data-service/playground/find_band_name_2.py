import openeo
import json
import re
from pprint import pprint

BACKEND_URL = "https://umm-api.apps.eo4eu.eu/EO"
COLLECTION_ID = "ECMWF/ERA5_LAND/HOURLY"

conn = openeo.connect(BACKEND_URL)
meta = conn.describe_collection(COLLECTION_ID)

print(f"Collection: {COLLECTION_ID}")
print("\nTop-level keys:")
print(sorted(meta.keys()))

# ---- Try multiple known schema locations for band names ----
band_names = set()

# 1) openEO-ish: cube:dimensions -> bands -> values/categories
cube_dims = meta.get("cube:dimensions") or meta.get("cube_dimensions") or {}
bands_dim = cube_dims.get("bands") or {}
for k in ("values", "categories"):
    vals = bands_dim.get(k)
    if isinstance(vals, list):
        for v in vals:
            if isinstance(v, str):
                band_names.add(v)

# 2) Sometimes bands are a list of objects somewhere
# Common STAC-ish: summaries -> eo:bands
summaries = meta.get("summaries") or {}
eo_bands = summaries.get("eo:bands")
if isinstance(eo_bands, list):
    for b in eo_bands:
        if isinstance(b, dict) and b.get("name"):
            band_names.add(b["name"])

# 3) Less common: top-level bands array of objects
top_bands = meta.get("bands")
if isinstance(top_bands, list):
    for b in top_bands:
        if isinstance(b, dict) and b.get("name"):
            band_names.add(b["name"])
        elif isinstance(b, str):
            band_names.add(b)

band_names = sorted(band_names)

print("\nDetected band names (all):")
for n in band_names:
    print(" -", n)

# Heuristic shortlist for SSRD/solar radiation
pat = re.compile(r"(ssrd|ssr|solar|radiation|surface.*solar|down)", re.I)
candidates = [n for n in band_names if pat.search(n)]

print("\nCandidates (radiation-ish):")
for n in candidates:
    print(" *", n)

# If still nothing, dump a compact JSON to inspect
if not band_names:
    print("\nNo band names detected via known paths. Dumping meta excerpt...")
    # Print only cube:dimensions if present (usually where bands are)
    if cube_dims:
        print("\nmeta['cube:dimensions']:")
        pprint(cube_dims)
    else:
        # Fallback: dump first ~2000 chars of JSON
        meta_json = json.dumps(meta, indent=2)
        print(meta_json[:2000] + ("\n...(truncated)" if len(meta_json) > 2000 else ""))

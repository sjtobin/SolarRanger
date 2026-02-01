import openeo
import json

EO4EU_URL = "https://umm-api.apps.eo4eu.eu/EO"
con = openeo.connect(EO4EU_URL)

caps_obj = con.capabilities()
print("Capabilities object type:", type(caps_obj))

# best effort: stringify raw JSON via internal field if available
raw = getattr(caps_obj, "_data", None) or getattr(caps_obj, "_capabilities", None)

if raw is None:
    # fallback: print known fields
    print("URL:", con.capabilities().url)
    print("Title:", getattr(con.capabilities(), "title", None))
else:
    print(json.dumps(raw.get("authentication", {}), indent=2))

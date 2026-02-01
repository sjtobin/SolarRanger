# import openeo, json
# eo4eu = openeo.connect("https://umm-api.apps.eo4eu.eu/EO")
# caps = eo4eu.capabilities().dict()
# print(json.dumps(caps.get("authentication", {}), indent=2))

import json
import openeo

EO4EU_URL = "https://umm-api.apps.eo4eu.eu/EO"

eo4eu = openeo.connect(EO4EU_URL)

print(eo4eu._get_oidc_provider())

# caps_obj = eo4eu.capabilities()

# # Try common ways to get a plain dict
# caps = None
# for attr in ("as_dict", "to_dict"):
#     if hasattr(caps_obj, attr):
#         caps = getattr(caps_obj, attr)()
#         break
# if caps is None and hasattr(caps_obj, "_capabilities"):
#     caps = caps_obj._capabilities  # fallback

# print("Backend URL:", caps.get("url", EO4EU_URL))
# print("Backend title:", caps.get("title"))
# print("API version:", caps.get("api_version"))

# print("\nAuthentication section:")
# print(json.dumps(caps.get("authentication", {}), indent=2))

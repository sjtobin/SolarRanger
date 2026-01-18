import openeo
import os

CDSE_URL = "https://openeo.dataspace.copernicus.eu"
EO4EU_URL = "https://umm-api.apps.eo4eu.eu/EO"

def connect_cdse():
    con = openeo.connect(CDSE_URL)
    con.authenticate_oidc_refresh_token()
    return con

def connect_eo4eu():
    con = openeo.connect(EO4EU_URL)
    con.session.headers["Connection"] = "close"

    try:
        # works after you've done the auth-code flow once with store_refresh_token=True
        con.authenticate_oidc_refresh_token()
        print("EO4EU user:", con.describe_account()["stobin"])
        print("EO4EU user:", con.describe_account())
    except Exception:
        # one-time interactive login fallback
        con.authenticate_oidc_authorization_code(
            client_id="openeo-platform-client",
            provider_id="keycloak",
            server_address=("localhost", 1410),
            store_refresh_token=True,
        )
    return con

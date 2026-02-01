import openeo
import os

CDSE_URL = "https://openeo.dataspace.copernicus.eu"
EO4EU_URL = "https://umm-api.apps.eo4eu.eu/EO"

def connect_cdse():
    con = openeo.connect(CDSE_URL)
    con.authenticate_oidc_refresh_token()
    return con

# def connect_eo4eu():
#     con = openeo.connect(EO4EU_URL)
#     con.authenticate_basic(
#         username=os.environ["EO4EU_USERNAME"],
#         password=os.environ["EO4EU_PASSWORD"],
#     )
#     return con
# EO4EU_URL = "https://umm-api.apps.eo4eu.eu/EO"

# def connect_eo4eu():
#     con = openeo.connect(EO4EU_URL)

#     # Workaround for flaky chunked/keep-alive behavior
#     con.session.headers["Connection"] = "close"

#     con.authenticate_basic(
#         os.environ["EO4EU_USERNAME"],
#         os.environ["EO4EU_PASSWORD"],
#     )
#     return con

# def connect_eo4eu():
#     con = openeo.connect(EO4EU_URL)

#     # Workaround for flaky/proxy issues
#     con.session.headers["Connection"] = "close"

#     # First-time interactive device flow:
#     # It should print "Visit <url> to authenticate"
#     con.authenticate_oidc(provider_id="keycloak")

#     return con

# def connect_eo4eu():
#     con = openeo.connect(EO4EU_URL)

#     # Work around flaky HTTP/2 / chunked responses
#     con.session.headers["Connection"] = "close"

#     # Use EO4EU Keycloak provider + the advertised default client
#     con.authenticate_oidc(
#         provider_id="keycloak",
#         client_id="openeo-platform-client",
#     )
#     return con

# def connect_eo4eu():
#     con = openeo.connect(EO4EU_URL)
#     con.session.headers["Connection"] = "close"

#     # Auth-code flow (opens browser / uses redirect to localhost)
#     con.authenticate_oidc_authorization_code(
#         provider_id="keycloak",
#         client_id="openeo-platform-client",
#         port=1410,          # allowed by redirect_Urls
#         timeout=300,        # optional
#     )
#     return con

# def connect_eo4eu():
#     con = openeo.connect(EO4EU_URL)
#     con.session.headers["Connection"] = "close"

#     # con.authenticate_oidc_authorization_code(
#     #     provider_id="keycloak",
#     #     client_id="openeo-platform-client",
#     #     redirect_uri="http://localhost:1410/",
#     # )
#     # con.authenticate_oidc_authorization_code(
#     #     "keycloak",
#     #     "openeo-platform-client",
#     #     "http://localhost:1410/",
#     # )
#     # con.authenticate_oidc_authorization_code(
#     #     provider_id="keycloak",
#     #     client_id="openeo-platform-client",
#     #     callback_url="http://localhost:1410/",
#     # )
#     # print(inspect.signature(con.authenticate_oidc_authorization_code))
#     con.authenticate_oidc_authorization_code(
#         client_id="openeo-platform-client",
#         provider_id="keycloak",
#         server_address=("localhost", 1410),
#     )

#     return con

# def connect_eo4eu():
#     con = openeo.connect(EO4EU_URL)

#     # Work around flaky HTTP/2 / chunked responses
#     con.session.headers["Connection"] = "close"

#     con.authenticate_oidc_authorization_code(
#         client_id="openeo-platform-client",
#         provider_id="keycloak",
#         server_address=("localhost", 1410),
#         store_refresh_token=True,   # strongly recommended
#     )
#     return con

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

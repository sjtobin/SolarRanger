import os
import openeo

EO4EU_URL = "https://umm-api.apps.eo4eu.eu/EO"

def connect_eo4eu():
    con = openeo.connect(EO4EU_URL)

    # Workaround for flaky chunked/keep-alive behavior
    con.session.headers["Connection"] = "close"

    con.authenticate_basic(
        os.environ["EO4EU_USERNAME"],
        os.environ["EO4EU_PASSWORD"],
    )
    return con

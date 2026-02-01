import openeo

CDSE_URL = "https://openeo.dataspace.copernicus.eu"
EO4EU_URL = "https://umm-api.apps.eo4eu.eu/EO"

def connect():
    # con = openeo.connect("https://umm-api.apps.eo4eu.eu/EO")
    # con = openeo.connect("https://openeo.dataspace.copernicus.eu")
    # con.authenticate_oidc_refresh_token()
    cdse_con = connect_cdse()
    eo4eu_con = connect_eo4eu()
    return cdse_con, eo4eu_con

def connect_cdse():
    con = openeo.connect(CDSE_URL)
    con.authenticate_oidc_refresh_token()
    return con

def connect_eo4eu():
    return(openeo.connect(EO4EU_URL))

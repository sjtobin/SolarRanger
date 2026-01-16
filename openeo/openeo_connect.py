import openeo

def connect():
    con = openeo.connect("https://openeo.dataspace.copernicus.eu")
    con.authenticate_oidc_refresh_token()
    return con


import openeo

con = openeo.connect("https://openeo.dataspace.copernicus.eu")
con.authenticate_oidc_refresh_token()
print(con.capabilities().url)


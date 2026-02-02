from openeo_connect import connect

def main():
    con = connect()
    caps = con.capabilities()
    print("Connected to:", con.root_url)
    print("Backend title:", caps.get("title"))

    main()

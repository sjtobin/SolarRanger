from typing import Tuple

def bbox_fetch_from_basemap_tiles(bbox_display_4326: Tuple[float, float, float, float], zoom: int = 12):
    import contextily as ctx
    from contextily import providers
    from rasterio.warp import transform_bounds

    source = providers.OpenStreetMap.Mapnik

    x0, y0, x1, y1 = transform_bounds(
        "EPSG:4326", "EPSG:3857",
        bbox_display_4326[0], bbox_display_4326[1], bbox_display_4326[2], bbox_display_4326[3],
        densify_pts=21
    )

    _, ext = ctx.bounds2img(x0, y0, x1, y1, zoom=min(int(zoom), 19), source=source, ll=False)
    west_3857, east_3857, south_3857, north_3857 = ext[0], ext[1], ext[2], ext[3]

    lon_w, lat_s, lon_e, lat_n = transform_bounds(
        "EPSG:3857", "EPSG:4326",
        west_3857, south_3857, east_3857, north_3857,
        densify_pts=21
    )
    return (lon_w, lat_s, lon_e, lat_n)



from __future__ import annotations
import time
import logging
import concurrent.futures
import numpy as np

from pathlib import Path
from typing import Dict, Any, Tuple
from rasterio.features import geometry_mask
from rasterio.windows import from_bounds
from rasterio.warp import transform_bounds, transform_geom, reproject, Resampling

from openeo_worker.util_bbox import bbox_fetch_from_basemap_tiles
from openeo_worker.openeo_connect import connect_cdse, connect_eo4eu
from solar_processor_hm_slope import SolarDataProcessor

logger = logging.getLogger(__name__)

def _default_time_range():
    # MVP default if backend-manager doesn't provide a time range yet
    return ("2024-06-01", "2024-09-01")

def run_solar_potential_job(
    job_id: str,
    bbox_display_4326: Tuple[float, float, float, float],
    job_dir: Path,
    options: Dict[str, Any],
    polygon: Dict[str, Any] | None = None,
) -> Dict[str, Any]:
    verbose = bool(options.get("verbose", False))
    basemap_zoom = int(options.get("basemap_zoom", 12))
    use_local_scale = bool(options.get("use_local_scale", False))
    fetch_concurrency = max(1, min(int(options.get("fetch_concurrency", 3)), 3))
    provider_delay_seconds = float(options.get("provider_delay_seconds", 0.0))
    write_geotiff = bool(options.get("write_geotiff", False))

    tr = options.get("time_range") or {}
    if tr.get("start_date") and tr.get("end_date"):
        start_date = str(tr["start_date"])
        end_date = str(tr["end_date"])
    else:
        start_date, end_date = _default_time_range()

    artifacts_dir = job_dir / "artifacts"
    artifacts_dir.mkdir(parents=True, exist_ok=True)

    bbox_fetch_4326 = bbox_fetch_from_basemap_tiles(bbox_display_4326, zoom=basemap_zoom)

    s2_conn = connect_cdse()
    era5_conn = connect_eo4eu()
    processor = SolarDataProcessor(s2_conn, era5_conn, verbose=verbose, logger=logger)

    def fetch_cloud():
        return processor.get_cloud_coverage_grid(bbox_fetch_4326, start_date, end_date)

    def fetch_radiation():
        return processor.get_solar_radiation_grid(bbox_fetch_4326, start_date, end_date)

    with concurrent.futures.ThreadPoolExecutor(max_workers=fetch_concurrency) as ex:
        futs = {
            ex.submit(fetch_cloud): "cloud",
            ex.submit(fetch_radiation): "radiation",
        }
        results: Dict[str, Any] = {}
        for fut in concurrent.futures.as_completed(futs):
            results[futs[fut]] = fut.result()

    clear_sky, quality1, s2_transform, s2_crs = results["cloud"]
    radiation_raw, quality2, rad_transform, rad_crs = results["radiation"]

    # Guard against tiny AOIs that resolve to sub-pixel windows in the source grid.
    west_m, south_m, east_m, north_m = transform_bounds(
        "EPSG:4326",
        s2_crs,
        bbox_display_4326[0],
        bbox_display_4326[1],
        bbox_display_4326[2],
        bbox_display_4326[3],
        densify_pts=21,
    )
    bbox_w = abs(east_m - west_m)
    bbox_h = abs(north_m - south_m)
    pixel_w = abs(s2_transform.a)
    pixel_h = abs(s2_transform.e)
    win = from_bounds(west_m, south_m, east_m, north_m, transform=s2_transform)
    if bbox_w < pixel_w or bbox_h < pixel_h or win.width < 1 or win.height < 1:
        raise ValueError(
            "AOI too small for data resolution: "
            f"bbox={bbox_display_4326} => {bbox_w:.2f} x {bbox_h:.2f} (map units), "
            f"pixel={pixel_w:.2f} x {pixel_h:.2f}. "
            "Increase the area (e.g., >= 5 km²) or use a larger bbox."
        )

    # Reproject radiation to S2 grid (match test pipeline).
    radiation_grid = np.full(clear_sky.shape, np.nan, dtype=np.float32)
    reproject(
        source=radiation_raw,
        destination=radiation_grid,
        src_transform=rad_transform,
        src_crs=rad_crs,
        dst_transform=s2_transform,
        dst_crs=s2_crs,
        resampling=Resampling.bilinear,
    )

    if provider_delay_seconds > 0:
        time.sleep(provider_delay_seconds)
    terrain_raw, quality3, terrain_transform, terrain_crs = processor.get_terrain_factor_raw(
        bbox_fetch_4326
    )

    terrain_factor = np.full(clear_sky.shape, np.nan, dtype=np.float32)
    if terrain_transform is not None and terrain_crs is not None:
        reproject(
            source=terrain_raw,
            destination=terrain_factor,
            src_transform=terrain_transform,
            src_crs=terrain_crs,
            dst_transform=s2_transform,
            dst_crs=s2_crs,
            resampling=Resampling.bilinear,
        )
        terrain_factor[np.isnan(terrain_factor)] = 1.0
    else:
        terrain_factor = np.ones_like(clear_sky, dtype=np.float32)

    solar_potential, _quality = processor.calculate_solar_potential_index(
        radiation_grid,
        clear_sky,
        terrain_factor,
    )
    # radiation_grid is already kWh/m²/day from get_solar_radiation_grid
    radiation_kwh = radiation_grid

    # Mask to polygon if provided
    if polygon:
        geom_4326 = polygon
        geom_s2 = transform_geom("EPSG:4326", s2_crs, geom_4326, precision=6)
        mask = geometry_mask(
            [geom_s2],
            out_shape=solar_potential.shape,
            transform=s2_transform,
            invert=True,
        )
        solar_potential = np.where(mask, solar_potential, np.nan)
        radiation_kwh = np.where(mask, radiation_kwh, np.nan)

    # Debug: log crop window stats for display bbox to explain empty heatmaps.
    def _log_bbox_window(label: str, bbox_4326: Tuple[float, float, float, float]) -> None:
        west_m, south_m, east_m, north_m = transform_bounds(
            "EPSG:4326",
            s2_crs,
            bbox_4326[0],
            bbox_4326[1],
            bbox_4326[2],
            bbox_4326[3],
            densify_pts=21,
        )
        win = from_bounds(west_m, south_m, east_m, north_m, transform=s2_transform)
        win = win.round_offsets().round_lengths()
        row0 = int(win.row_off)
        col0 = int(win.col_off)
        row1 = int(win.row_off + win.height)
        col1 = int(win.col_off + win.width)
        arr = solar_potential[row0:row1, col0:col1]
        valid = int(np.count_nonzero(~np.isnan(arr)))
        logger.info(
            "Heatmap window %s job_id=%s win=%s shape=%s valid=%d/%d",
            label,
            job_id,
            win,
            arr.shape,
            valid,
            int(arr.size),
        )

    if verbose:
        _log_bbox_window("bbox_display_4326", bbox_display_4326)

    # Absolute scale (0-100)
    heatmap_abs_bytes = processor.generate_heatmap_png(
        solar_potential, radiation_kwh,
        bbox_display_4326=bbox_display_4326,
        data_transform=s2_transform,
        data_crs=s2_crs,
        include_basemap=False,
        use_local_scale=False,
        basemap_zoom=basemap_zoom,
    )
    heatmap_abs_path = artifacts_dir / "heatmap_absolute.png"
    heatmap_abs_path.write_bytes(heatmap_abs_bytes)

    # Overlay is used in the map: no title/legend/grid, transparent background.
    overlay_abs_bytes = processor.generate_heatmap_png(
        solar_potential, radiation_kwh,
        bbox_display_4326=bbox_display_4326,
        data_transform=s2_transform,
        data_crs=s2_crs,
#        include_basemap=True,
        include_basemap=False, # overlay at requested bounds
        draw_basemap=False,
        use_local_scale=False,
        basemap_zoom=basemap_zoom,
        include_colorbar=False,
        include_title=False,
        include_grid=False,
        transparent=True,
    )
    overlay_abs_path = artifacts_dir / "overlay_absolute.png"
    overlay_abs_path.write_bytes(overlay_abs_bytes)

    # Local scale (contrast-enhanced)
    heatmap_local_bytes = processor.generate_heatmap_png(
        solar_potential, radiation_kwh,
        bbox_display_4326=bbox_display_4326,
        data_transform=s2_transform,
        data_crs=s2_crs,
        include_basemap=False,
        use_local_scale=True,
        basemap_zoom=basemap_zoom,
    )
    heatmap_local_path = artifacts_dir / "heatmap_local.png"
    heatmap_local_path.write_bytes(heatmap_local_bytes)

    # Overlay is used in the map: no title/legend/grid, transparent background.
    overlay_local_bytes = processor.generate_heatmap_png(
        solar_potential, radiation_kwh,
        bbox_display_4326=bbox_display_4326,
        data_transform=s2_transform,
        data_crs=s2_crs,
#        include_basemap=True,
        include_basemap=False, # overlay at requested bounds
        draw_basemap=False,
        use_local_scale=True,
        basemap_zoom=basemap_zoom,
        include_colorbar=False,
        include_title=False,
        include_grid=False,
        transparent=True,
    )
    overlay_local_path = artifacts_dir / "overlay_local.png"
    overlay_local_path.write_bytes(overlay_local_bytes)

    geotiff_path = None
    if write_geotiff:
        geotiff_path = artifacts_dir / "solar_potential.tif"
        processor.generate_geotiff(solar_potential, bbox_fetch_4326, geotiff_path)

    stats = processor.get_statistics(solar_potential)

    # Legend payload for UI: absolute is fixed, local uses percentile scaling.
    valid_src = solar_potential[~np.isnan(solar_potential)]
    if valid_src.size > 0:
        local_vmin = float(np.percentile(valid_src, 2))
        local_vmax = float(np.percentile(valid_src, 98))
        if (local_vmax - local_vmin) < 5:
            local_vmin, local_vmax = float(valid_src.min()), float(valid_src.max())
    else:
        local_vmin, local_vmax = None, None

    artifacts = [
        {"kind": "heatmap_absolute", "path": str(heatmap_abs_path), "mime": "image/png"},
        {"kind": "overlay_absolute", "path": str(overlay_abs_path), "mime": "image/png"},
        {"kind": "heatmap_local", "path": str(heatmap_local_path), "mime": "image/png"},
        {"kind": "overlay_local", "path": str(overlay_local_path), "mime": "image/png"},
    ]
    if geotiff_path:
        artifacts.append({"kind": "geotiff", "path": str(geotiff_path), "mime": "image/tiff"})

#    overlay_extent = processor.get_basemap_extent_4326(bbox_display_4326, basemap_zoom)
    overlay_extent = bbox_display_4326 # overlay at requested bounds
    metadata = {
        "bbox_display_4326": {"west": bbox_display_4326[0], "south": bbox_display_4326[1], "east": bbox_display_4326[2], "north": bbox_display_4326[3]},
        "bbox_fetch_4326": {"west": bbox_fetch_4326[0], "south": bbox_fetch_4326[1], "east": bbox_fetch_4326[2], "north": bbox_fetch_4326[3]},
        "time_range": {"start_date": start_date, "end_date": end_date},
        "options_effective": {
            "basemap_zoom": basemap_zoom,
            "use_local_scale": use_local_scale,
            "fetch_concurrency": fetch_concurrency,
            "provider_delay_seconds": provider_delay_seconds,
            "write_geotiff": write_geotiff,
        },
        # Tile-aligned bounds used to render overlays; use these for placement.
        "overlay_bbox_4326": {
            "west": overlay_extent[0],
            "south": overlay_extent[1],
            "east": overlay_extent[2],
            "north": overlay_extent[3],
        },
#        "legend": {
#            "colormap": "solar_potential_index",
#            "units": "index",
#            "absolute": {"vmin": 0.0, "vmax": 100.0},
#            "local": {"vmin": local_vmin, "vmax": local_vmax},
#            "labels": ["Low", "Medium", "High"],
#        },
        "legend": {
              "colormap": "solar_potential_kwh_m2_day",
              "units": "kwh_m2_day",
              "absolute": {"vmin": 0.0, "vmax": 8.0},
              "local": {"vmin": local_vmin, "vmax": local_vmax},
              "labels": ["Low", "Medium", "High"],
        }
    }

    return {"artifacts": artifacts, "stats": stats, "metadata": metadata}

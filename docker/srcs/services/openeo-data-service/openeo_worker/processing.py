from __future__ import annotations

import time
import logging
import concurrent.futures
import io
import numpy as np
import os
import redis

from PIL import Image
from pathlib import Path
from datetime import date
from typing import Dict, Any, Tuple, List
from rasterio.features import geometry_mask
from rasterio.windows import from_bounds
from rasterio.warp import transform_bounds, transform_geom, reproject, Resampling

from openeo_worker.providers.earthsearch_provider import (
    fetch_cloud_coverage_grid_earthsearch,
    fetch_terrain_factor_raw_earthsearch,
)
from openeo_worker.providers.cdse_stac_provider import (
    fetch_cloud_coverage_grid_cdse_stac,
)
from openeo_worker.domain.util_bbox import bbox_fetch_from_basemap_tiles
from openeo_worker.openeo_connect import connect_cdse, connect_eo4eu
from openeo_worker.domain.solar_processor import SolarDataProcessor

logger = logging.getLogger(__name__)


PROVIDER_S2 = os.getenv("PROVIDER_S2", "cdse").strip().lower()
PROVIDER_DEM = os.getenv("PROVIDER_DEM", "cdse").strip().lower()
PROVIDER_RAD = os.getenv("PROVIDER_RAD", "eo4eu").strip().lower()
ALLOWED_S2 = {"cdse", "earthsearch", "cdse_stac"}
ALLOWED_DEM = {"cdse", "earthsearch"}
ALLOWED_RAD = {"eo4eu"}

if PROVIDER_S2 not in ALLOWED_S2:
    logger.warning("Invalid PROVIDER_S2=%s, falling back to 'cdse'", PROVIDER_S2)
    PROVIDER_S2 = "cdse"
if PROVIDER_DEM not in ALLOWED_DEM:
    logger.warning("Invalid PROVIDER_DEM=%s, falling back to 'cdse'", PROVIDER_DEM)
    PROVIDER_DEM = "cdse"
if PROVIDER_RAD not in ALLOWED_RAD:
    logger.warning("Invalid PROVIDER_RAD=%s, falling back to 'eo4eu'", PROVIDER_RAD)
    PROVIDER_RAD = "eo4eu"

MIN_AOI_HECTARES = 0.01
MAX_AOI_HECTARES = 1000.0
MIN_AOI_SIDE_METERS = 5.0

def _build_cancel_checker(job_id: str):
    redis_url = os.getenv("REDIS_URL", "redis://redis:6379/0")
    redis_ca_cert = os.getenv("REDIS_CA_CERT", "")
    redis_kwargs = {"decode_responses": True}
    if redis_url.startswith("rediss://") and redis_ca_cert:
        redis_kwargs["ssl_ca_certs"] = redis_ca_cert
    r = redis.Redis.from_url(redis_url, **redis_kwargs)

    def _is_cancelled() -> bool:
        try:
            status = r.hget(f"job:{job_id}", "status")
            return status in {"CANCELLING", "CANCELLED"}
        except Exception as exc:
            logger.warning("Cancel check failed for job_id=%s: %s", job_id, exc)
            return False

    return _is_cancelled


def _default_time_range():
    # MVP default if backend-manager doesn't provide a time range yet
    return ("2024-01-01", "2024-12-31")


def _ensure_nonempty_png(png_bytes: bytes, *, width: int = 1, height: int = 1) -> bytes:
    if png_bytes:
        return png_bytes
    img = Image.new("RGBA", (max(1, int(width)), max(1, int(height))), (0, 0, 0, 0))
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    return buf.getvalue()


def _log_array_dims(name: str, arr: np.ndarray, *, job_id: str) -> None:
    if not isinstance(arr, np.ndarray):
        logger.info("Provider payload %s job_id=%s type=%s", name, job_id, type(arr).__name__)
        return
    total = int(arr.size)
    nan_count = int(np.count_nonzero(~np.isfinite(arr)))
    logger.info(
        "Provider payload %s job_id=%s ndim=%d shape=%s dtype=%s nan=%d/%d",
        name,
        job_id,
        int(arr.ndim),
        tuple(arr.shape),
        str(arr.dtype),
        nan_count,
        total,
    )


def _validate_aoi_geometry(
    bbox_display_4326: Tuple[float, float, float, float],
    polygon: Dict[str, Any] | None,
) -> None:
    if polygon:
        ring = polygon["coordinates"][0]
        lons = [c[0] for c in ring]
        lats = [c[1] for c in ring]
        west = min(lons)
        east = max(lons)
        south = min(lats)
        north = max(lats)
    else:
        west, south, east, north = bbox_display_4326

    mean_lat = (north + south) / 2.0
    height_m = (north - south) * 111_320.0
    width_m = (east - west) * 111_320.0 * np.cos(np.radians(mean_lat))

    # Same approximate area logic as the frontend intent.
    area_m2 = abs(width_m) * abs(height_m)
    area_hectares = area_m2 / 10_000.0

    logger.info(
        "AOI geometry validation bbox=%s area_hectares=%.4f width_m=%.2f height_m=%.2f",
        bbox_display_4326,
        area_hectares,
        abs(width_m),
        abs(height_m),
    )

    if area_hectares > MAX_AOI_HECTARES:
        raise ValueError(
            f"AOI too large: maximum is {MAX_AOI_HECTARES:.0f} ha, got {area_hectares:.2f} ha."
        )

    if abs(width_m) < MIN_AOI_SIDE_METERS or abs(height_m) < MIN_AOI_SIDE_METERS:
        raise ValueError(
            f"AOI too narrow: minimum side is {MIN_AOI_SIDE_METERS:.0f} m, "
            f"got width={abs(width_m):.1f} m height={abs(height_m):.1f} m."
        )

    if area_hectares < MIN_AOI_HECTARES:
        raise ValueError(
            f"AOI too small: minimum is {MIN_AOI_HECTARES:.2f} ha, got {area_hectares:.4f} ha."
        )


def _fetch_cloud(
    *,
    processor: SolarDataProcessor,
    bbox_fetch_4326: Tuple[float, float, float, float],
    start_date: str,
    end_date: str,
    is_cancelled,
):
    if PROVIDER_S2 == "cdse":
        return processor.get_cloud_coverage_grid(
            bbox_fetch_4326,
            start_date,
            end_date,
            cancel_checker=is_cancelled,
        )
    if PROVIDER_S2 == "earthsearch":
        return fetch_cloud_coverage_grid_earthsearch(
            bbox=bbox_fetch_4326,
            start_date=start_date,
            end_date=end_date,
            cancel_checker=is_cancelled,
        )
    if PROVIDER_S2 == "cdse_stac":
        return fetch_cloud_coverage_grid_cdse_stac(
            bbox=bbox_fetch_4326,
            start_date=start_date,
            end_date=end_date,
            cancel_checker=is_cancelled,
        )


def _fetch_terrain(
    *,
    processor: SolarDataProcessor,
    bbox_fetch_4326: Tuple[float, float, float, float],
    is_cancelled,
):
    if PROVIDER_DEM == "cdse":
        return processor.get_terrain_factor_raw(
            bbox_fetch_4326,
            cancel_checker=is_cancelled,
        )
    if PROVIDER_DEM == "earthsearch":
        return fetch_terrain_factor_raw_earthsearch(
            processor=processor,
            bbox=bbox_fetch_4326,
        )        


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
    is_cancelled = _build_cancel_checker(job_id)

    _validate_aoi_geometry(
        bbox_display_4326=bbox_display_4326,
        polygon=polygon,
    )

    logger.info(
        "Provider selection job_id=%s s2=%s dem=%s rad=%s",
        job_id, PROVIDER_S2, PROVIDER_DEM, PROVIDER_RAD
    )

    tr = options.get("time_range") or {}
    if tr.get("start_date") and tr.get("end_date"):
        start_date = str(tr["start_date"])
        end_date = str(tr["end_date"])
    else:
        start_date, end_date = _default_time_range()

    artifacts_dir = job_dir / "artifacts"
    artifacts_dir.mkdir(parents=True, exist_ok=True)

    bbox_fetch_4326 = bbox_fetch_from_basemap_tiles(bbox_display_4326, zoom=basemap_zoom)

    needs_cdse = (PROVIDER_S2 == "cdse") or (PROVIDER_DEM == "cdse")
    s2_conn = connect_cdse() if needs_cdse else None
    era5_conn = connect_eo4eu()

    if not needs_cdse:
        logger.info(
            "Skipping CDSE connection for job_id=%s (s2=%s dem=%s)",
            job_id,
            PROVIDER_S2,
            PROVIDER_DEM,
        )
    processor = SolarDataProcessor(s2_conn, era5_conn, verbose=verbose, logger=logger)

    def fetch_cloud():
        return _fetch_cloud(
            processor=processor,
            bbox_fetch_4326=bbox_fetch_4326,
            start_date=start_date,
            end_date=end_date,
            is_cancelled=is_cancelled,
        )


    def fetch_radiation():
        return processor.get_solar_radiation_grid(
            bbox_fetch_4326,
            start_date,
            end_date,
            cancel_checker=is_cancelled,
        )


    def fetch_terrain():
        if provider_delay_seconds > 0 and PROVIDER_S2 in {"cdse", "cdse_stac"} and PROVIDER_DEM == "cdse":
            time.sleep(provider_delay_seconds)
        return _fetch_terrain(
            processor=processor,
            bbox_fetch_4326=bbox_fetch_4326,
            is_cancelled=is_cancelled,
        )


    with concurrent.futures.ThreadPoolExecutor(max_workers=fetch_concurrency) as ex:
        futs = {
            ex.submit(fetch_cloud): "cloud",
            ex.submit(fetch_radiation): "radiation",
            ex.submit(fetch_terrain): "terrain",
        }
        results: Dict[str, Any] = {}
        for fut in concurrent.futures.as_completed(futs):
            results[futs[fut]] = fut.result()

    clear_sky, quality1, s2_transform, s2_crs = results["cloud"]
    radiation_raw, quality2, rad_transform, rad_crs = results["radiation"]
    terrain_raw, quality_terrain, terrain_transform, terrain_crs = results["terrain"]
    _log_array_dims("cloud_clear_sky", clear_sky, job_id=job_id)
    _log_array_dims("radiation_raw", radiation_raw, job_id=job_id)
    logger.info(
        "Provider metadata job_id=%s cloud_crs=%s radiation_crs=%s cloud_transform=%s radiation_transform=%s",
        job_id,
        s2_crs,
        rad_crs,
        s2_transform,
        rad_transform,
    )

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
        logger.error(
            f"AOI too small for data resolution: bbox={bbox_display_4326} => {bbox_w:.2f} x {bbox_h:.2f} (map units), pixel={pixel_w:.2f} x {pixel_h:.2f}. "
        )
        raise ValueError(
            "Insufficient data for selected area."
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

    _log_array_dims("terrain_raw", terrain_raw, job_id=job_id)
    logger.info(
        "Provider metadata job_id=%s terrain_crs=%s terrain_transform=%s",
        job_id,
        terrain_crs,
        terrain_transform,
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
    # radiation_grid is already kWh/m2/day from get_solar_radiation_grid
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
        clear_sky = np.where(mask, clear_sky, np.nan)

        valid_mask = np.isfinite(solar_potential)
        valid_pixels = int(np.count_nonzero(valid_mask))
        total_pixels = int(solar_potential.size)
  
        min_valid_pixels = int(os.getenv("MIN_VALID_HEATMAP_PIXELS", "9"))
  
        logger.info(
            "Final masked solar potential job_id=%s valid_pixels=%d total_pixels=%d",
            job_id,
            valid_pixels,
            total_pixels,
        )
        if valid_pixels < min_valid_pixels:
            logger.error(
                f"AOI too small or contains no usable raster data at source resolution (valid_pixels={valid_pixels}, required>={min_valid_pixels}). "
            ) 
            raise ValueError(
                "Insufficient data for selected area."
            )


    def _polygon_area_m2_from_mask(mask_arr: np.ndarray, transform) -> float:
        # pixel area from affine (projected CoordRefSystem: meters -> m2)
        px_area = abs(float(transform.a) * float(transform.e))
        return float(np.count_nonzero(mask_arr) * px_area)


    def _bbox_area_m2_approx(b: Tuple[float, float, float, float]) -> float:
        # fallback if polygon not present (approximate geodesic scaling)
        mean_lat = (b[1] + b[3]) / 2.0
        height_m = (b[3] - b[1]) * 111_320.0
        width_m = (b[2] - b[0]) * 111_320.0 * np.cos(np.radians(mean_lat))
        return float(max(width_m, 0.0) * max(height_m, 0.0))

    if polygon:
        area_m2 = _polygon_area_m2_from_mask(mask, s2_transform)
    else:
        area_m2 = _bbox_area_m2_approx(bbox_display_4326)


    # Log crop window stats for display bbox to explain empty heatmaps.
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

    # Absolute scale (0-8kWh)
    heatmap_abs_bytes = processor.generate_heatmap_png(
        solar_potential, radiation_kwh,
        bbox_display_4326=bbox_display_4326,
        clip_geometry_4326=polygon,
        data_transform=s2_transform,
        data_crs=s2_crs,
        include_basemap=False,
        use_local_scale=False,
        basemap_zoom=basemap_zoom,
    )
    heatmap_abs_bytes = _ensure_nonempty_png(
        heatmap_abs_bytes,
        width=solar_potential.shape[1],
        height=solar_potential.shape[0],
    )
    heatmap_abs_path = artifacts_dir / "heatmap_absolute.png"
    heatmap_abs_path.write_bytes(heatmap_abs_bytes)

    # Overlay is used in the map: no title/legend/grid, transparent background.
    overlay_abs_bytes = processor.generate_heatmap_png(
        solar_potential, radiation_kwh,
        bbox_display_4326=bbox_display_4326,
        clip_geometry_4326=polygon,
        data_transform=s2_transform,
        data_crs=s2_crs,
        include_basemap=False, # overlay at requested bounds
        draw_basemap=False,
        use_local_scale=False,
        basemap_zoom=basemap_zoom,
        include_colorbar=False,
        include_title=False,
        include_grid=False,
        transparent=True,
    )
    overlay_abs_bytes = _ensure_nonempty_png(
        overlay_abs_bytes,
        width=solar_potential.shape[1],
        height=solar_potential.shape[0],
    )
    overlay_abs_path = artifacts_dir / "overlay_absolute.png"
    overlay_abs_path.write_bytes(overlay_abs_bytes)

    # Local scale (contrast-enhanced)
    heatmap_local_bytes = processor.generate_heatmap_png(
        solar_potential, radiation_kwh,
        bbox_display_4326=bbox_display_4326,
        clip_geometry_4326=polygon,
        data_transform=s2_transform,
        data_crs=s2_crs,
        include_basemap=False,
        use_local_scale=True,
        basemap_zoom=basemap_zoom,
    )
    heatmap_local_bytes = _ensure_nonempty_png(
        heatmap_local_bytes,
        width=solar_potential.shape[1],
        height=solar_potential.shape[0],
    )
    heatmap_local_path = artifacts_dir / "heatmap_local.png"
    heatmap_local_path.write_bytes(heatmap_local_bytes)

    # Overlay is used in the map: no title/legend/grid, transparent background.
    overlay_local_bytes = processor.generate_heatmap_png(
        solar_potential, radiation_kwh,
        bbox_display_4326=bbox_display_4326,
        clip_geometry_4326=polygon,
        data_transform=s2_transform,
        data_crs=s2_crs,
        include_basemap=False, # overlay at requested bounds
        draw_basemap=False,
        use_local_scale=True,
        basemap_zoom=basemap_zoom,
        include_colorbar=False,
        include_title=False,
        include_grid=False,
        transparent=True,
    )
    overlay_local_bytes = _ensure_nonempty_png(
        overlay_local_bytes,
        width=solar_potential.shape[1],
        height=solar_potential.shape[0],
    )
    overlay_local_path = artifacts_dir / "overlay_local.png"
    overlay_local_path.write_bytes(overlay_local_bytes)

    geotiff_path = None
    if write_geotiff:
        geotiff_path = artifacts_dir / "solar_potential.tif"
        processor.generate_geotiff(solar_potential, bbox_fetch_4326, geotiff_path)

    # Existing raster stats
    stats = processor.get_statistics(solar_potential)
    clr_norm = np.clip(clear_sky / 100.0, 0.0, 1.0)
    cloud_factor = np.power(clr_norm, 0.30)
    stats["provider_diagnostics"] = {
        "mean_radiation_raw_kwh_m2_day": float(np.nanmean(radiation_kwh)) if np.isfinite(radiation_kwh).any() else None,
        "mean_clear_sky_pct": float(np.nanmean(clear_sky)) if np.isfinite(clear_sky).any() else None,
        "effective_cloud_factor": float(np.nanmean(cloud_factor)) if np.isfinite(cloud_factor).any() else None,
    }

    # Economic/energy assumptions
    gcr = float(options.get("gcr", 0.6))
    m2_per_kwp = float(options.get("m2_per_kwp", 8.0))
    pr = float(options.get("performance_ratio", 0.82))
    capex_eur_per_kwp = float(options.get("capex_eur_per_kwp", 800.0))
    electricity_rate_eur_per_kwh = float(options.get("electricity_rate_eur_per_kwh", 0.065))
    emission_factor_kg_per_kwh = float(options.get("emission_factor_kg_per_kwh", 0.4))

    # system size (kWp)
    system_size_kwp = (area_m2 * gcr / m2_per_kwp) if m2_per_kwp > 0 else 0.0
    system_size_kwp = max(system_size_kwp, 0.0)

    # Monthly H (kWh/m2) from processor helper
    monthly_h = processor.get_monthly_irradiation_kwh_m2_range(
        bbox_fetch_4326=bbox_fetch_4326,
        start_date=start_date,
        end_date=end_date,
        cancel_checker=is_cancelled,
    )  # expected: List[{"month":"YYYY-MM","h_kwh_m2":...}]

    monthly_rows: List[Dict[str, Any]] = []
    annual_h_kwh_m2 = 0.0
    annual_energy_kwh = 0.0

    for m in monthly_h:
        h = float(m["h_kwh_m2"])
        e = system_size_kwp * h * pr
        monthly_rows.append({
            "month": m["month"],
            "h_kwh_m2": h,
            "e_kwh": e,
        })
        annual_h_kwh_m2 += h
        annual_energy_kwh += e

    # Determine expected month chunks from requested date range.
    start_d = date.fromisoformat(start_date)
    end_d = date.fromisoformat(end_date)
    months_expected = 0
    cur = date(start_d.year, start_d.month, 1)
    while cur < end_d:
        months_expected += 1
        if cur.month == 12:
            cur = date(cur.year + 1, 1, 1)
        else:
            cur = date(cur.year, cur.month + 1, 1)

    months_success = len(monthly_rows)
    months_failed = max(0, months_expected - months_success)
    completeness_ratio = (months_success / months_expected) if months_expected > 0 else 0.0

    # Observed = only months for which a successful job output was obtained.
    annual_observed_h_kwh_m2 = annual_h_kwh_m2
    annual_observed_energy_kwh = annual_energy_kwh

    # Estimated full-year = scale observed totals by month coverage.
    if months_success > 0 and months_success < months_expected:
        scale = months_expected / months_success
    else:
        scale = 1.0

    annual_estimated_h_kwh_m2 = annual_observed_h_kwh_m2 * scale
    annual_estimated_energy_kwh = annual_observed_energy_kwh * scale

    total_cost_eur = system_size_kwp * capex_eur_per_kwp
    annual_revenue_eur = annual_estimated_energy_kwh * electricity_rate_eur_per_kwh
    payback_years = (total_cost_eur / annual_revenue_eur) if annual_revenue_eur > 0 else None
    co2_savings_kg = annual_estimated_energy_kwh * emission_factor_kg_per_kwh
    roi_percent = ((annual_revenue_eur / total_cost_eur) * 100.0) if total_cost_eur > 0 else None

    stats["business"] = {
        "assumptions": {
            "gcr": gcr,
            "m2_per_kwp": m2_per_kwp,
            "pr": pr,
            "capex_eur_per_kwp": capex_eur_per_kwp,
            "electricity_rate_eur_per_kwh": electricity_rate_eur_per_kwh,
            "emission_factor_kg_per_kwh": emission_factor_kg_per_kwh,
            "time_range": {"start_date": start_date, "end_date": end_date},
        },
        "system": {
            "area_m2": area_m2,
            "system_size_kwp": system_size_kwp,
        },
        "completeness": {
            "months_expected": months_expected,
            "months_success": months_success,
            "months_failed": months_failed,
            "ratio": completeness_ratio,
            "is_partial": months_success < months_expected,
        },
        "monthly": monthly_rows,
        "annual_observed": {
            "h_kwh_m2": annual_observed_h_kwh_m2,
            "energy_kwh": annual_observed_energy_kwh,
        },
        "annual_estimated_full_year": {
            "h_kwh_m2": annual_estimated_h_kwh_m2,
            "energy_kwh": annual_estimated_energy_kwh,
            "method": "scaled_by_month_coverage",
            "scale_factor": scale,
        },
        "annual": {
            "h_kwh_m2": annual_estimated_h_kwh_m2,
            "energy_kwh": annual_estimated_energy_kwh,
            "cost_eur": total_cost_eur,
            "revenue_eur": annual_revenue_eur,
            "payback_years": payback_years,
            "co2_savings_kg": co2_savings_kg,
            "roi_percent": roi_percent,
        },
    }
      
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
        "providers": {
            "cloud": PROVIDER_S2,
            "dem": PROVIDER_DEM,
            "radiation": PROVIDER_RAD,
        },

        # Tile-aligned bounds used to render overlays (for placement).
        "overlay_bbox_4326": {
            "west": overlay_extent[0],
            "south": overlay_extent[1],
            "east": overlay_extent[2],
            "north": overlay_extent[3],
        },
        "legend": {
              "colormap": "solar_potential_kwh_m2_day",
              "units": "kwh_m2_day",
              "absolute": {"vmin": 0.0, "vmax": 8.0},
              "local": {"vmin": local_vmin, "vmax": local_vmax},
              "labels": ["Low", "Medium", "High"],
        }
    }

    return {"artifacts": artifacts, "stats": stats, "metadata": metadata}


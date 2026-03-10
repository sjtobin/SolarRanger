from __future__ import annotations

import os
import time
import tempfile
import requests
import numpy as np
import rasterio

from typing import Any, Dict, Tuple, Callable
from rasterio.warp import reproject, Resampling


EARTHSEARCH_STAC_URL = os.getenv("EARTHSEARCH_STAC_URL", "https://earth-search.aws.element84.com/v1")
S2_COLLECTION = os.getenv("EARTHSEARCH_S2_COLLECTION", "sentinel-2-l2a")
DEM_COLLECTION = os.getenv("EARTHSEARCH_DEM_COLLECTION", "cop-dem-glo-30")
S2_MAX_ITEMS = int(os.getenv("EARTHSEARCH_S2_MAX_ITEMS", "8"))
S2_CLOUD_COVER_MAX = float(os.getenv("EARTHSEARCH_S2_CLOUD_COVER_MAX", "85"))


def _quality(arr: np.ndarray, data_type: str) -> Dict[str, Any]:
    total = int(arr.size)
    valid = int(np.count_nonzero(np.isfinite(arr)))
    nan = total - valid
    out: Dict[str, Any] = {
        "total_pixels": total,
        "valid_pixels": valid,
        "nan_pixels": nan,
        "coverage_percent": float((valid / total) * 100.0) if total else 0.0,
        "data_type": data_type,
    }
    if valid > 0:
        v = arr[np.isfinite(arr)]
        out.update({
            "min": float(np.min(v)),
            "max": float(np.max(v)),
            "mean": float(np.mean(v)),
            "median": float(np.median(v)),
            "std": float(np.std(v)),
        })
    else:
        out.update({"min": None, "max": None, "mean": None, "median": None, "std": None})
    return out


def _stac_search(payload: Dict[str, Any]) -> Dict[str, Any]:
    r = requests.post(
        f"{EARTHSEARCH_STAC_URL}/search",
        json=payload,
        timeout=60,
    )
    r.raise_for_status()
    return r.json()


def _asset_href(item: Dict[str, Any], candidates: list[str]) -> str | None:
    assets = item.get("assets", {}) or {}
    for key in candidates:
        if key in assets and assets[key].get("href"):
            return assets[key]["href"]
    return None

def _normalize_href(url: str) -> str:
    if url.startswith("s3://"):
        # s3://bucket/key -> https://bucket.s3.amazonaws.com/key
        rest = url[len("s3://"):]
        bucket, _, key = rest.partition("/")
        return f"https://{bucket}.s3.amazonaws.com/{key}"
    return url

def _download_to_temp(url: str) -> str:
    url = _normalize_href(url)
    with tempfile.NamedTemporaryFile(suffix=".tif", delete=False) as tmp:
        with requests.get(url, stream=True, timeout=300) as r:
            r.raise_for_status()
            for chunk in r.iter_content(chunk_size=1024 * 64):
                if chunk:
                    tmp.write(chunk)
        return tmp.name


def fetch_cloud_coverage_grid_earthsearch(
    *,
    bbox: Tuple[float, float, float, float],
    start_date: str,
    end_date: str,
    cancel_checker: Callable[[], bool] | None = None,
) -> Tuple[np.ndarray, Dict[str, Any], Any, Any]:
    payload = {
        "collections": [S2_COLLECTION],
        "bbox": [bbox[0], bbox[1], bbox[2], bbox[3]],
        "datetime": f"{start_date}T00:00:00Z/{end_date}T23:59:59Z",
        "limit": S2_MAX_ITEMS,
        "query": {"eo:cloud_cover": {"lte": S2_CLOUD_COVER_MAX}},
    }
    data = _stac_search(payload)
    features = data.get("features", []) or []
    if not features:
        raise RuntimeError("Earth Search returned no Sentinel-2 items for requested bbox/time range")

    # Sort least cloudy first.
    features.sort(key=lambda f: (f.get("properties", {}) or {}).get("eo:cloud_cover", 999.0))

    # SCL candidates across catalogs.
    scl_keys = ["SCL", "scl", "classification", "scene_classification"]

    base_clear = None
    base_transform = None
    base_crs = None
    used = 0

    for item in features:
        if cancel_checker and cancel_checker():
            raise RuntimeError("Job cancelled by user")

        href = _asset_href(item, scl_keys)
        if not href:
            continue

        tif_path = _download_to_temp(href)
        try:
            with rasterio.open(tif_path) as src:
                scl = src.read(1).astype(np.float32)
                nodata = src.nodata
                if nodata is not None:
                    scl[scl == nodata] = np.nan

                # clear classes: vegetation(4), bare(5), water(6), unclassified(7)
                clear = np.where(np.isin(scl, [4, 5, 6, 7]), 1.0, 0.0).astype(np.float32)
                clear[np.isnan(scl)] = np.nan

                if base_clear is None:
                    base_clear = clear
                    base_transform = src.transform
                    base_crs = src.crs
                else:
                    reproj = np.full(base_clear.shape, np.nan, dtype=np.float32)
                    reproject(
                        source=clear,
                        destination=reproj,
                        src_transform=src.transform,
                        src_crs=src.crs,
                        dst_transform=base_transform,
                        dst_crs=base_crs,
                        resampling=Resampling.nearest,
                    )
                    stack = np.stack([base_clear, reproj], axis=0)
                    base_clear = np.nanmean(stack, axis=0)

                used += 1
                if used >= S2_MAX_ITEMS:
                    break
        finally:
            try:
                os.unlink(tif_path)
            except Exception:
                pass

    if base_clear is None:
        raise RuntimeError("No usable SCL assets found in Earth Search items")

    clear_pct = np.clip(base_clear * 100.0, 0.0, 100.0).astype(np.float32)
    return clear_pct, _quality(clear_pct, "Clear Sky Percentage (EarthSearch S2)"), base_transform, base_crs


def fetch_terrain_factor_raw_earthsearch(
    *,
    processor,
    bbox: Tuple[float, float, float, float],
) -> Tuple[np.ndarray, Dict[str, Any], Any, Any]:
    payload = {
        "collections": [DEM_COLLECTION],
        "bbox": [bbox[0], bbox[1], bbox[2], bbox[3]],
        "limit": 1,
    }
    data = _stac_search(payload)
    features = data.get("features", []) or []
    if not features:
        raise RuntimeError("Earth Search returned no Copernicus DEM items for requested bbox")

    item = features[0]
    dem_href = _asset_href(item, ["data", "elevation", "dem"])
    if not dem_href:
        raise RuntimeError("No DEM asset href found in Earth Search item")

    tif_path = _download_to_temp(dem_href)
    try:
        with rasterio.open(tif_path) as src:
            dem = src.read(1).astype(np.float32)
            nodata = src.nodata
            if nodata is not None:
                dem[dem == nodata] = np.nan
            dem_transform = src.transform
            dem_crs = src.crs
    finally:
        try:
            os.unlink(tif_path)
        except Exception:
            pass

    slope, aspect = processor._calculate_slope_aspect(dem, dem_transform)
    lat_center = (bbox[1] + bbox[3]) / 2.0
    terrain_factor = processor._calculate_terrain_factor(slope, aspect, lat_center)
    quality = processor._analyze_data_quality(terrain_factor, "Terrain Factor (EarthSearch DEM raw)")
    return terrain_factor, quality, dem_transform, dem_crs


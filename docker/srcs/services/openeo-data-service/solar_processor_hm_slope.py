"""
Solar data processing using only Sentinel-2 L2A
With proper boolean logic and energy production estimates
"""

import numpy as np
import matplotlib.pyplot as plt
import rasterio
import io
import os
import uuid
import json
import openeo
import tempfile
import logging
import time
import calendar
import random
import requests
import contextily as ctx
import heapq
import concurrent.futures

from PIL import Image
from pathlib import Path
from datetime import date, datetime
from requests.exceptions import RequestException
from openeo.rest import OpenEoApiError
from rasterio.transform import from_bounds
from contextily import add_basemap, providers
from typing import Tuple, Optional, Dict, Any, Callable
from rasterio.warp import reproject, Resampling
from matplotlib.colors import LinearSegmentedColormap

class SolarDataProcessor:
    """Process solar potential using Sentinel-2 data only"""

    # Solar panel efficiency assumptions
    PANEL_EFFICIENCY = 0.20  # 20% efficient panels (typical modern panels)
    SYSTEM_LOSSES = 0.85     # 85% system efficiency (inverter, wiring, temperature losses)
    PANEL_AREA_M2 = 1.0      # 1 square meter reference

    SOLAR_POTENTIAL_SCALE = {
        'excellent': (75, 100),
        'good': (60, 75),
        'moderate': (45, 60),
        'limited': (0, 45)
    }

    def __init__(self, s2_conn: openeo.Connection, era5_conn: openeo.Connection, *, verbose: bool = False, logger: logging.Logger | None = None):
        self.s2_conn = s2_conn
        self.era5_conn = era5_conn
        self.verbose = verbose
        self.logger = logger or logging.getLogger(__name__)

        # Keep initialization quiet unless explicitly requested.
        if self.verbose:
            self.logger.debug("SolarDataProcessor initialized.")

    @staticmethod
    def _utm_epsg_for_bbox_4326(bbox: Tuple[float, float, float, float]) -> str:
        """
        Pick a stable UTM CRS from bbox center to avoid backend auto-grid mis-detection.
        """
        west, south, east, north = bbox
        lon = (west + east) / 2.0
        lat = (south + north) / 2.0
        zone = int((lon + 180.0) / 6.0) + 1
        zone = max(1, min(60, zone))
        epsg = (32600 + zone) if lat >= 0 else (32700 + zone)
        return f"EPSG:{epsg}"

    def _resample_spatial_compat(self, cube, *, target_crs: str, target_resolution_m: float):
        """
        Apply resample_spatial across openeo client signature variants.
        """
        if not hasattr(cube, "resample_spatial"):
            self.logger.warning("Cube has no resample_spatial; skipping grid override")
            return cube

        attempts = [
            lambda c: c.resample_spatial(
                resolution=target_resolution_m,
                projection=target_crs,
                method="near",
            ),
            lambda c: c.resample_spatial(
                resolution=[target_resolution_m, target_resolution_m],
                projection=target_crs,
                method="near",
            ),
            lambda c: c.resample_spatial(
                resolution=target_resolution_m,
                crs=target_crs,
                method="near",
            ),
            lambda c: c.resample_spatial(
                target_resolution_m,
                target_crs,
                method="near",
            ),
        ]

        last_err = None
        for fn in attempts:
            try:
                return fn(cube)
            except TypeError as e:
                last_err = e
                continue

        self.logger.warning(
            "Could not apply resample_spatial compatibility override: %s",
            last_err,
        )
        return cube



    def _analyze_data_quality(self, arr: np.ndarray, data_type: str) -> Dict:
        """Analyze data quality and return statistics"""
        total_pixels = arr.size
        valid_pixels = np.sum(~np.isnan(arr))
        nan_pixels = np.sum(np.isnan(arr))
        coverage_pct = (valid_pixels / total_pixels) * 100

        quality = {
            "total_pixels": int(total_pixels),
            "valid_pixels": int(valid_pixels),
            "nan_pixels": int(nan_pixels),
            "coverage_percent": float(coverage_pct),
            "data_type": data_type
        }

        if valid_pixels > 0:
            valid_data = arr[~np.isnan(arr)]
            quality.update({
                "min": float(np.min(valid_data)),
                "max": float(np.max(valid_data)),
                "mean": float(np.mean(valid_data)),
                "median": float(np.median(valid_data)),
                "std": float(np.std(valid_data))
            })
        else:
            quality.update({
                "min": None,
                "max": None,
                "mean": None,
                "median": None,
                "std": None
            })

        return quality

    def _download_with_retry(self, result_cube, target_path: str, *, retries: int = 3, base_delay: float = 2.0, cancel_checker=None) -> None:
        """
        Download with retry for transient openEO backend errors.
        """
        for attempt in range(1, retries + 1):
            if cancel_checker and cancel_checker():
                raise RuntimeError("Job cancelled by user")
            try:
                result_cube.download(target_path)
                return
            except OpenEoApiError as e:
                msg = str(e)
                if "SparkContext was shut down" in msg or "[500]" in msg:
                    if attempt < retries:
                        if cancel_checker and cancel_checker():
                            raise RuntimeError("Job cancelled by user")
                        self._sleep_backoff(attempt, base_delay, cancel_checker=cancel_checker)
                        continue
                raise

    def _sleep_backoff(self, attempt: int, base_delay: float, cancel_checker=None) -> None:
        if cancel_checker and cancel_checker():
            raise RuntimeError("Job cancelled by user")
        time.sleep(base_delay * attempt + random.random())
        if cancel_checker and cancel_checker():
            raise RuntimeError("Job cancelled by user")

    def _openeo_call_with_retry(self, label: str, fn, *args, retries: int = 11, base_delay: float = 2.0, cancel_checker=None, **kwargs):
        """
        Retry wrapper for openEO calls (connect/load/post/get).
        Retries on transient server/network errors only.
        """
        for attempt in range(1, retries + 1):
            if cancel_checker and cancel_checker():
                raise RuntimeError("Job cancelled by user")
            try:
                return fn(*args, **kwargs)
            except OpenEoApiError as e:
                msg = str(e)
                if ("SparkContext was shut down" in msg or "LoadStacFailure" in msg or "[500]" in msg or "[502]" in msg or
                    "[503]" in msg or "[504]" in msg):
                    if attempt < retries:
                        self._sleep_backoff(attempt, base_delay, cancel_checker=cancel_checker)
                        continue
                raise
            except RequestException as e:
                # network timeouts / DNS / connection resets
                if attempt < retries:
                    self._sleep_backoff(attempt, base_delay, cancel_checker=cancel_checker)
                    continue
                raise

    def _http_get_with_retry(self, url: str, *, retries: int = 11, base_delay: float = 2.0, cancel_checker=None, **kwargs):
        """
        Retry wrapper for raw HTTP downloads (STAC links, assets).
        """
        for attempt in range(1, retries + 1):
            if cancel_checker and cancel_checker():
                raise RuntimeError("Job cancelled by user")
            try:
                r = requests.get(url, **kwargs)
                r.raise_for_status()
                return r
            except RequestException:
                if attempt < retries:
                    self._sleep_backoff(attempt, base_delay, cancel_checker=cancel_checker)
                    continue
                raise

    def get_terrain_factor_raw(
        self,
        bbox: Tuple[float, float, float, float],
        cancel_checker: Callable[[], bool] | None = None,
    ) -> Tuple[np.ndarray, Dict, Any, Any]:
        """
        Fetch raw DEM data (to be reprojected later)
        Returns DEM, quality, transform, crs
        """
        import tempfile
        from pathlib import Path
        
        print("  Fetching Copernicus DEM...")
        
        try:
            dem_cube = self._openeo_call_with_retry(
                "load_collection:COPERNICUS_30",
                self.s2_conn.load_collection,
                "COPERNICUS_30",
                spatial_extent={
                    "west": bbox[0],
                    "south": bbox[1],
                    "east": bbox[2],
                    "north": bbox[3],
                    "crs": "EPSG:4326"
                },
                cancel_checker=cancel_checker
            )
            print(f"  ✓ Found DEM collection: COPERNICUS_30")
        except Exception as e:
            print(f"  ⚠ DEM collection error: {e}")
            print("  Using flat terrain assumption")
            # Return dummy data
            dummy = np.ones((100, 100), dtype=np.float32)
            return dummy, {"data_type": "Terrain (unavailable)"}, None, None
        
        result_cube = dem_cube.save_result(format="GTiff")
        
        with tempfile.NamedTemporaryFile(suffix='.tif', delete=False) as tmp:
            try:
                self._download_with_retry(result_cube, tmp.name, retries=11, base_delay=2.0, cancel_checker=cancel_checker)
            except Exception as e:
                print(f"  ⚠ DEM download failed after retries: {e}")
                print("  Using flat terrain assumption")
                dummy = np.ones((100, 100), dtype=np.float32)
                return dummy, {"data_type": "Terrain (unavailable)"}, None, None

            with rasterio.open(tmp.name) as src:
                dem_arr = src.read(1).astype(np.float32)
                dem_transform = src.transform
                dem_crs = src.crs
                
                if src.nodata is not None:
                    dem_arr[dem_arr == src.nodata] = np.nan
        
        Path(tmp.name).unlink()
        
        print("  Calculating slope and aspect...")
        slope, aspect = self._calculate_slope_aspect(dem_arr, dem_transform)
        
        lat_center = (bbox[1] + bbox[3]) / 2
        terrain_factor = self._calculate_terrain_factor(slope, aspect, lat_center)
        
        quality = self._analyze_data_quality(terrain_factor, "Terrain Factor (raw)")
        
        return terrain_factor, quality, dem_transform, dem_crs


    def get_terrain_factor(
        self,
        bbox: Tuple[float, float, float, float],
        target_shape: Tuple[int, int],
        target_transform,
        target_crs,
        cancel_checker: Callable[[], bool] | None = None,
    ) -> Tuple[np.ndarray, Dict]:
        """
        Calculate terrain factor (slope/aspect bonus) from Copernicus DEM
        
        Returns:
            Terrain factor grid (0.7 to 1.2, where 1.0 is flat)
            Higher values = better solar potential (south-facing slopes)
        """
        import numpy as np
        from rasterio.warp import reproject, Resampling
        import tempfile
        from pathlib import Path
        
        print("  Fetching Copernicus DEM...")
        
        # Try different collection names (depends on backend)
        dem_collections = ["COPERNICUS_30", "COP-DEM_GLO-30-DGED__2021_1", "COPERNICUS-DEM-30M"]
        
        dem_cube = None
        for collection_name in dem_collections:
            try:
                dem_cube = self._openeo_call_with_retry(
                      f"load_collection:{collection_name}",
                      self.s2_conn.load_collection,
                      collection_name,
                    spatial_extent={
                        "west": bbox[0],
                        "south": bbox[1],
                        "east": bbox[2],
                        "north": bbox[3],
                        "crs": "EPSG:4326"
                    },
                    bands=["DEM"],  # or ["elevation"] depending on collection
                    cancel_checker=cancel_checker
                )
                print(f"  ✓ Found DEM collection: {collection_name}")
                break
            except Exception as e:
                continue
        
        if dem_cube is None:
            print("  ⚠ No DEM collection found. Using flat terrain (factor=1.0)")
            return np.ones(target_shape, dtype=np.float32), {
                "data_type": "Terrain Factor (DEM unavailable)",
                "message": "Using flat terrain assumption"
            }
        
        # Calculate slope and aspect using openEO processes
        # Note: OpenEO may not have built-in slope/aspect, so we'll download DEM and calculate locally
        
        result_cube = dem_cube.save_result(format="GTiff")
        
        with tempfile.NamedTemporaryFile(suffix='.tif', delete=False) as tmp:
            try:
                self._download_with_retry(result_cube, tmp.name, retries=11, base_delay=2.0, cancel_checker=cancel_checker)
            except Exception as e:
                print(f"  ⚠ DEM download failed after retries: {e}")
                print("  Using flat terrain assumption")
                return np.ones(target_shape, dtype=np.float32), {
                    "data_type": "Terrain Factor (DEM unavailable)",
                    "message": "Using flat terrain assumption"
                }
            
            with rasterio.open(tmp.name) as src:
                dem_arr = src.read(1).astype(np.float32)
                dem_transform = src.transform
                dem_crs = src.crs
                
                if src.nodata is not None:
                    dem_arr[dem_arr == src.nodata] = np.nan
        
        Path(tmp.name).unlink()
        
        print("  Calculating slope and aspect...")
        
        # Calculate slope and aspect from DEM
        slope, aspect = self._calculate_slope_aspect(dem_arr, dem_transform)
        
        # Calculate terrain factor based on latitude
        lat_center = (bbox[1] + bbox[3]) / 2
        terrain_factor = self._calculate_terrain_factor(slope, aspect, lat_center)
        
        # Reproject to target grid
        print("  Reprojecting terrain to target grid...")
        terrain_target = np.full(target_shape, np.nan, dtype=np.float32)
        
        reproject(
            source=terrain_factor,
            destination=terrain_target,
            src_transform=dem_transform,
            src_crs=dem_crs,
            dst_transform=target_transform,
            dst_crs=target_crs,
            resampling=Resampling.bilinear
        )
        
        # Light blur to reduce DEM pixelation
        terrain_target = self._nan_gaussian_blur(terrain_target, sigma=2.0)
        
        quality = self._analyze_data_quality(terrain_target, "Terrain Factor")
        
        return terrain_target, quality


    def _calculate_slope_aspect(
        self,
        dem: np.ndarray,
        transform
    ) -> Tuple[np.ndarray, np.ndarray]:
        """
        Calculate slope (degrees) and aspect (degrees from north) from DEM
        
        Returns:
            slope: 0-90 degrees
            aspect: 0-360 degrees (0=North, 90=East, 180=South, 270=West)
        """
        from rasterio.transform import Affine
        
        # Get pixel size in meters
        if isinstance(transform, Affine):
            pixel_size_x = abs(transform.a)
            pixel_size_y = abs(transform.e)
        else:
            pixel_size_x = abs(transform[0])
            pixel_size_y = abs(transform[4])
        
        # Convert degrees to meters at this latitude (approximate)
        lat_center = 52.5  # Berlin
        meters_per_degree = 111320  # at equator
        pixel_size_x_m = pixel_size_x * meters_per_degree * np.cos(np.radians(lat_center))
        pixel_size_y_m = pixel_size_y * meters_per_degree
        
        # Gradient in x and y directions (rise over run)
        dy, dx = np.gradient(dem, pixel_size_y_m, pixel_size_x_m)
        
        # Slope (in degrees)
        slope = np.degrees(np.arctan(np.sqrt(dx**2 + dy**2)))
        
        # Aspect (in degrees from north, clockwise)
        aspect = np.degrees(np.arctan2(dy, dx))
        aspect = (90 - aspect) % 360  # Convert from math convention to compass bearing
        
        return slope, aspect


    def _calculate_terrain_factor(
        self,
        slope: np.ndarray,
        aspect: np.ndarray,
        latitude: float
    ) -> np.ndarray:
        """
        Calculate terrain bonus factor for solar potential
        
        For northern hemisphere (latitude > 0):
        - South-facing slopes (aspect ~180°) get bonus
        - North-facing slopes (aspect ~0° or 360°) get penalty
        - Optimal tilt angle ≈ latitude (for annual production)
        
        Returns:
            Factor from 0.7 (worst: steep north-facing) to 1.2 (best: optimal south-facing)
        """
        
        # Optimal tilt angle for this latitude (annual production)
        optimal_tilt = latitude
        
        # Base factor = 1.0 (flat ground)
        factor = np.ones_like(slope, dtype=np.float32)
        
        # Slope bonus/penalty
        # Slopes near optimal tilt get bonus, very steep slopes get penalty
        slope_factor = 1.0 - 0.3 * np.abs(slope - optimal_tilt) / 90.0
        slope_factor = np.clip(slope_factor, 0.7, 1.1)
        
        # Aspect bonus/penalty (only matters if slope > 5°)
        # aspect: 0°=North, 90°=East, 180°=South, 270°=West
        # For northern hemisphere, south (180°) is best
        
        aspect_deviation = np.abs(aspect - 180)  # Degrees from south
        aspect_deviation = np.minimum(aspect_deviation, 360 - aspect_deviation)  # Handle wrap-around
        
        # Convert to factor: 0° from south = 1.2x, 180° from south (north) = 0.8x
        aspect_factor = 1.2 - 0.4 * (aspect_deviation / 180.0)
        
        # Only apply aspect factor to slopes > 5° (flat areas don't have meaningful aspect)
        aspect_weight = np.clip(slope / 15.0, 0, 1)  # Ramp from 0 at flat to 1 at 15° slope
        aspect_factor = 1.0 + aspect_weight * (aspect_factor - 1.0)
        
        # Combined factor
        factor = slope_factor * aspect_factor
        
        # Clip to reasonable range
        factor = np.clip(factor, 0.7, 1.2)
        
        # Handle NaN in input
        factor[np.isnan(slope) | np.isnan(aspect)] = np.nan
        
        return factor

    def _recover_job_id_by_title(
        self,
        title: str,
        timeout_s: int = 120,
        poll_s: int = 2,
        max_scan: int = 250,
        cancel_checker=None,
    ) -> Optional[str]:
        """
        Workaround for broken POST /jobs responses (201 without Location/OpenEO-Identifier).
        Looks up the job in list_jobs() by exact title.
        """
        t0 = time.time()
        attempt = 0

        # Fallback matching key: deterministic part of title before UUID suffix.
        # Example: "ERA5-Land SSRD 2023-07-01 to 2025-06-30 [uuid]"
        title_prefix = title.rsplit(" [", 1)[0]

        def _parse_created_ts(v: Any) -> float | None:
            if not v:
                return None
            if isinstance(v, (int, float)):
                return float(v)
            if isinstance(v, str):
                try:
                    # Handle "2026-02-16T20:17:08Z"
                    return datetime.fromisoformat(v.replace("Z", "+00:00")).timestamp()
                except Exception:
                    return None
            return None

        while time.time() - t0 < timeout_s:
            attempt += 1
            elapsed = time.time() - t0
            cancelled_now = bool(cancel_checker and cancel_checker())
            self.logger.info(
                "recover-by-title cancel-check attempt=%d cancelled=%s title=%r",
                attempt,
                cancelled_now,
                title,
            )
            if cancel_checker and cancel_checker():
                raise RuntimeError("Job cancelled by user")

            try:
                jobs = self.era5_conn.list_jobs()
                if isinstance(jobs, dict):
                    jobs_iter = jobs.get("jobs", []) or []
                else:
                    jobs_iter = jobs or []
            except Exception as e:
                jobs_iter = []
                self.logger.warning(
                    "list_jobs poll failed attempt=%d elapsed=%.1fs err=%s",
                    attempt,
                    elapsed,
                    repr(e),
                )

            total = len(jobs_iter)
            sampled = min(total, max_scan)
            jobs_sample = jobs_iter[:sampled]
            jobs_exact_scan = jobs_iter
  
            self.logger.info(
                "list_jobs poll attempt=%d elapsed=%.1fs total_jobs=%d sample=%d exact_scan=%d title=%r",
                attempt,
                elapsed,
                total,
                sampled,
                len(jobs_exact_scan),
                title,
            )
          
            # Keep noisy sampling at DEBUG level only.
            if self.logger.isEnabledFor(logging.DEBUG):
                for idx, j in enumerate(jobs_sample[:3]):
                    if cancel_checker and cancel_checker():
                        raise RuntimeError("Job cancelled by user")
                    self.logger.debug(
                        "list_jobs sample attempt=%d idx=%d id=%r title=%r created=%r status=%r",
                        attempt,
                        idx,
                        j.get("id"),
                        j.get("title"),
                        j.get("created"),
                        j.get("status"),
                    )
          
            # Pass 1: exact-title match over full scan
            for idx, j in enumerate(jobs_exact_scan):
                if cancel_checker and cancel_checker():
                    raise RuntimeError("Job cancelled by user")
                jid = j.get("id")
                jtitle = j.get("title")
                if jtitle == title and jid:
                    self.logger.info(
                        "Recovered job id by exact title attempt=%d elapsed=%.1fs id=%s idx=%d total_jobs=%d",
                        attempt,
                        elapsed,
                        jid,
                        idx,
                        total,
                    )
                    print("  Recovered job id from list_jobs():", jid)
                    return jid
          
            # Optional fallback prefix match (disabled by default because it can pick stale jobs).
            allow_prefix_fallback = os.getenv("OPENEO_LIST_JOBS_PREFIX_FALLBACK", "0").strip().lower() in {"1", "true", "yes"}
            if allow_prefix_fallback:
                fallback_candidates: list[tuple[float, str, str]] = []  # (created_ts, id, title)
                for j in jobs_sample:
                    if cancel_checker and cancel_checker():
                        raise RuntimeError("Job cancelled by user")
                    jid = j.get("id")
                    jtitle = j.get("title")
                    if isinstance(jtitle, str) and isinstance(jid, str) and jtitle.startswith(title_prefix):
                        created_ts = _parse_created_ts(
                            j.get("created") or j.get("submitted") or j.get("updated")
                        )
                        if created_ts is not None and created_ts >= (t0 - 120):
                            fallback_candidates.append((created_ts, jid, jtitle))

                if fallback_candidates:
                    fallback_candidates.sort(key=lambda x: x[0], reverse=True)
                    created_ts, jid, jtitle = fallback_candidates[0]
                    self.logger.warning(
                        "Recovered job id by fallback prefix match attempt=%d elapsed=%.1fs id=%s created_ts=%.3f title=%r",
                        attempt,
                        elapsed,
                        jid,
                        created_ts,
                        jtitle,
                    )
                    print("  Recovered job id from list_jobs() fallback:", jid)
                    return jid

            # Backoff polling cadence: 2s,2s,4s,4s,8s... capped at 10s
            sleep_s = min(10.0, float(poll_s) * (2 ** ((attempt - 1) // 2)))
            if cancel_checker and cancel_checker():
                raise RuntimeError("Job cancelled by user")
            time.sleep(sleep_s)
            if cancel_checker and cancel_checker():
                raise RuntimeError("Job cancelled by user")

        self.logger.warning(
            "list_jobs recovery timeout after %.1fs polls=%d title=%r; doing final one-shot list_jobs()",
            time.time() - t0,
            attempt,
            title,
        )

        if cancel_checker and cancel_checker():
            raise RuntimeError("Job cancelled by user")

        # Final one-shot poll before giving up
        try:
            jobs = self.era5_conn.list_jobs()
            jobs_iter = jobs.get("jobs", []) if isinstance(jobs, dict) else (jobs or [])
        except Exception as e:
            self.logger.warning("final list_jobs poll failed err=%s", repr(e))
            return None

        for idx, j in enumerate(jobs_iter):
            if j.get("title") == title and j.get("id"):
                jid = j["id"]
                self.logger.warning(
                    "Recovered job id on final poll id=%s idx=%d total_jobs=%d",
                    jid,
                    idx,
                    len(jobs_iter),
                )
                return jid

        return None

    def _nan_box_blur(self, arr: np.ndarray, k: int = 11) -> np.ndarray:
        """
        NaN-aware box blur using summed-area tables.
        Returns array with SAME shape as input.
        """
        if np.all(np.isnan(arr)):
            return arr.astype(np.float32)
        if k % 2 == 0:
            raise ValueError("k must be odd")

        H, W = arr.shape  # Store original dimensions
        a = arr.astype(np.float32)
        valid = ~np.isnan(a)

        v = np.where(valid, a, 0.0).astype(np.float32)   # values
        w = valid.astype(np.float32)                      # weights (0/1)

        pad = k // 2
        v = np.pad(v, pad, mode="edge")
        w = np.pad(w, pad, mode="edge")

        # --- integral image with extra 0 row/col ---
        sv = np.pad(v, ((1, 0), (1, 0)), mode="constant").cumsum(0).cumsum(1)
        sw = np.pad(w, ((1, 0), (1, 0)), mode="constant").cumsum(0).cumsum(1)

        # window sum for every top-left corner (i,j) with window size k
        v_sum = sv[k:, k:] - sv[:-k, k:] - sv[k:, :-k] + sv[:-k, :-k]
        w_sum = sw[k:, k:] - sw[:-k, k:] - sw[k:, :-k] + sw[:-k, :-k]

        # FIX: Ensure we crop to exactly the original dimensions
        # v_sum and w_sum are currently (H+2*pad, W+2*pad) after the integral image calc
        # We need to extract the center (H, W) region
        v_sum = v_sum[:H, :W]
        w_sum = w_sum[:H, :W]

        out = np.full((H, W), np.nan, dtype=np.float32)
        good = w_sum > 0
        out[good] = v_sum[good] / w_sum[good]
        return out

    def get_solar_radiation_grid(
        self,
        bbox: Tuple[float, float, float, float],
        start_date: str,
        end_date: str,
        resolution: int = 1000,
        target_shape=None,
        target_transform=None,
        target_crs=None,
        cancel_checker: Callable[[], bool] | None = None,
    ) -> Tuple[np.ndarray, Dict]:
        """
        Fetch solar irradiation from ERA5-Land and return average daily irradiation (kWh/m2/day).
        """

        import os
        import tempfile
        from pathlib import Path
        import rasterio
        import numpy as np

        collection_id = "ECMWF/ERA5_LAND/HOURLY"
        band = "surface_solar_radiation_downwards_hourly"

        cube = self._openeo_call_with_retry(
            "load_collection:ERA5_LAND",
            self.era5_conn.load_collection,
            collection_id,
            spatial_extent={
                "west": bbox[0],
                "south": bbox[1],
                "east": bbox[2],
                "north": bbox[3]
            },
            temporal_extent=[start_date, end_date],
            bands=[band],
            fetch_metadata=False,
            cancel_checker=cancel_checker
        )

        ssrd = cube.band(band)
        mean_hourly = ssrd.mean_time()

        def to_kwh_per_m2_day(x):
            from openeo.processes import multiply, divide
            daily_j = multiply(x, 24.0)
            return divide(daily_j, 3_600_000.0)

        daily_kwh = mean_hourly.apply(to_kwh_per_m2_day)

        with tempfile.NamedTemporaryFile(suffix=".tif", delete=False) as tmp:
            tmp_path = tmp.name

        try:
            print("  Creating ERA5 batch job...")
            
            # IMPORTANT: batch jobs must define an output (save_result)
            result_cube = daily_kwh.save_result(format="GTiff")
            # Get the process graph
            process_graph = result_cube.flat_graph() 

            unique_title = f"ERA5-Land SSRD {start_date} to {end_date} [{uuid.uuid4()}]"
            
            ## Manually create job via REST API (EO4EU returns non-standard response)
            def _create_and_recover_job_id(title_value: str) -> str | None:
                # Create job
                response_local = self.era5_conn.post(
                    "/jobs",
                    json={
                        "process": {"process_graph": process_graph},
                        "title": title_value,
                        "description": "Solar radiation data",
                    },
                    expected_status=[201, 202, 204, 500],
                )

                print(f"  Response status: {response_local.status_code}")
                print(f"  Response headers: {dict(response_local.headers)}")
                print(f"  Response body: {(response_local.text or '')[:500]}")

                # Try standard extraction points
                jid = response_local.headers.get("OpenEO-Identifier")
                if not jid:
                    location = response_local.headers.get("Location", "")
                    if "/jobs/" in location:
                        jid = location.split("/jobs/")[-1].split("/")[0].split("?")[0]

                if not jid:
                    try:
                        resp_json = response_local.json()
                        jid = resp_json.get("id") or resp_json.get("job_id")
                    except Exception:
                        pass

                # Fallback by title via list_jobs
                if not jid:
                    print("  No job id in create response. Recovering via list_jobs()...")
                    jid = self._recover_job_id_by_title(title_value, timeout_s=120, poll_s=2, cancel_checker=cancel_checker)

                return jid

            # EO4EU returns 500 on job creation success! Therefore, no retries in this case. 
            # Attempt 1
            job_id = _create_and_recover_job_id(unique_title)

            # Attempt 2 (single retry with new unique title)
            retry_title = None
            if not job_id:
                retry_title = f"ERA5-Land SSRD {start_date} to {end_date} [{uuid.uuid4()}]"
                print("  First create/recover attempt failed. Retrying create once...")
                job_id = _create_and_recover_job_id(retry_title)

            if not job_id:
                raise RuntimeError(
                    "Could not extract job ID and could not recover via list_jobs() after two create attempts.\n"
                    f"Title1: {unique_title}\n"
                    f"Title2: {retry_title}\n"
                )

            print(f"  Job created: {job_id}")

            # Start the job
            try:
                # eo4eu returns 500 on job success! Thus, retries not advisable here.
                self.era5_conn.post(f"/jobs/{job_id}/results", json={}, expected_status=[201, 202, 204, 500])
                print(f"  Job {job_id} start request sent")
            except Exception as e:
                print(f"  Warning: Job start returned unusual status: {e}")
                print(f"  Continuing anyway - job may have started...")

            # Poll for completion
            max_wait = 3600  # 1 hour max
            poll_interval = 10  # Check every 10 seconds
            waited = 0
            
            while waited < max_wait:
                if cancel_checker and cancel_checker():
                    try:
                        self.era5_conn.delete(
                            f"/jobs/{job_id}",
                            expected_status=[200, 202, 204, 404],
                        )
                        print(f"  Cancelled remote openEO job: {job_id}")
                    except Exception as e:
                        print(f"  Warning: remote cancel for {job_id} failed: {e}")
                    raise RuntimeError("Job cancelled by user")

                status_resp = self._openeo_call_with_retry(
                    f"get:/jobs/{job_id}",
                    self.era5_conn.get,
                    f"/jobs/{job_id}",
                    cancel_checker=cancel_checker,
                )
                status_data = status_resp.json()
                status = status_data.get('status')
                
                if status == 'finished':
                    print("  Job finished! Downloading results...")
                    break
                elif status in ['error', 'canceled']:
                    error_logs = status_data.get('logs', [])
                    raise RuntimeError(f"Job {status}. Logs: {error_logs}")
                elif status in ['queued', 'running']:
                    print(f"  Status: {status} (waited {waited}s)")
                else:
                    print(f"  Unknown status: {status} (waited {waited}s)")
                
                time.sleep(poll_interval)
                # sleep_s = min(10.0, float(poll_s) * (2 ** ((attempt - 1) // 2)))
                # time.sleep(sleep_s)
                waited += poll_interval
            
            if waited >= max_wait:
                raise RuntimeError(f"Job timed out after {max_wait}s")
            
            # Get results and download
            results_resp = self._openeo_call_with_retry(
                f"get:/jobs/{job_id}/results",
                self.era5_conn.get,
                f"/jobs/{job_id}/results",
                cancel_checker=cancel_checker,
            )
            results = results_resp.json()

            # Find download URL
            assets = results.get("assets", {}) or {}
            download_url = None

            # 1) Normal STAC assets path (what you already do)
            for asset_name, asset_info in assets.items():
                href = asset_info.get("href")
                asset_type = (asset_info.get("type") or "").lower()
                if href and ("tiff" in asset_type or asset_name.lower().endswith((".tif", ".tiff"))):
                    download_url = href
                    break

            # 2) EO4EU fallback: use STAC links if assets are empty
            if not download_url:
                links = results.get("links", []) or []

                # Heuristics: prefer links that look like downloadable results
                preferred_rels = {"data", "enclosure", "item", "results", "self"}  # try these first
                for rel in list(preferred_rels) + [None]:
                    for l in links:
                        href = l.get("href")
                        lrel = l.get("rel")
                        ltype = (l.get("type") or "").lower()
                        if not href:
                            continue

                        # Skip monitor/log links
                        if lrel == "monitor" or "logs" in href:
                            continue

                        # If link declares tiff-ish type or ends with tif, take it
                        if "tiff" in ltype or href.lower().endswith((".tif", ".tiff")):
                            download_url = href
                            break

                        # Otherwise, if it looks like a results endpoint, also accept (often redirects)
                        if "results" in href and (rel is None or lrel == rel):
                            download_url = href
                            break
                    if download_url:
                        break

            print("  Candidate download_url:", download_url)

            if not download_url:
                raise RuntimeError(
                    "No downloadable result found. "
                    f"assets keys={list(assets.keys())}, links={links}"
                )
            
            print("  Results keys:", list(results.keys()))
            print("  Results preview:", str(results)[:800])
            print("  Downloading from:", download_url)
            
            # Download the file
            print(f"  Downloading from: {download_url}")
            r = self._http_get_with_retry(
                download_url,
                retries=11,
                base_delay=2.0,
                stream=True,
                allow_redirects=True,
                timeout=300,
                cancel_checker=cancel_checker
            )


            with open(tmp_path, "wb") as f:
                for chunk in r.iter_content(chunk_size=8192):
                    if chunk:
                        f.write(chunk)
                        
            # If we got JSON instead of GeoTIFF, it might be a STAC item. Follow its assets.
            with open(tmp_path, "rb") as f:
                first = f.read(1)

            if first == b"{":
                import json
                with open(tmp_path, "r", encoding="utf-8", errors="replace") as f:
                    j = json.load(f)

                assets2 = j.get("assets") or {}
                href2 = None
                for name, info in assets2.items():
                    h = info.get("href")
                    typ = (info.get("type") or "").lower()
                    if h and ("tiff" in typ or name.lower().endswith((".tif", ".tiff"))):
                        href2 = h
                        break
                if not href2 and assets2:
                    href2 = next(iter(assets2.values())).get("href")

                if href2:
                    print("  JSON STAC detected; downloading asset:", href2)
                    r = self._http_get_with_retry(
                        href2,
                        retries=11,
                        base_delay=2.0,
                        stream=True,
                        allow_redirects=True,
                        timeout=300,
                        cancel_checker=cancel_checker
                    )
                    with open(tmp_path, "wb") as f:
                        for chunk in r.iter_content(chunk_size=8192):
                            if chunk:
                                f.write(chunk)


            # Verify it's a GeoTIFF
            file_size = os.path.getsize(tmp_path)
            with open(tmp_path, "rb") as f:
                header = f.read(32)
            
            is_tiff = header[:4] in (b"II*\x00", b"MM\x00*")
            
            if not is_tiff:
                with open(tmp_path, "rb") as f:
                    content = f.read(500)
                print(f"\n[ERROR] Downloaded file is not a GeoTIFF.")
                print(f"File size: {file_size} bytes")
                print(f"First 200 bytes: {content[:200].decode('utf-8', errors='replace')}")
                raise RuntimeError("EO4EU job did not produce a valid GeoTIFF")
            
            print(f"  Downloaded valid GeoTIFF ({file_size} bytes)")
            
            with rasterio.open(tmp_path) as src:
                src_arr = src.read(1).astype(np.float32)
                src_transform = src.transform
                src_crs = src.crs
                src_nodata = src.nodata

                # If we have a target grid, resample onto it
                if target_shape is not None and target_transform is not None and target_crs is not None:
                    dst_arr = np.full(target_shape, np.nan, dtype=np.float32)
                    reproject(
                        source=src_arr,
                        destination=dst_arr,
                        src_transform=src_transform,
                        src_crs=src_crs,
                        dst_transform=target_transform,
                        dst_crs=target_crs,
                        resampling=Resampling.bilinear,
                        src_nodata=src_nodata,
                        dst_nodata=np.nan,
                    )
                    arr = dst_arr
                    arr = self._nan_box_blur(arr, k=31)
                    arr = self._nan_box_blur(arr, k=31)
                else:
                    arr = src_arr

                # no need for arr[arr == src.nodata] here if we used src_nodata;
                # but safe if you want:
                if src_nodata is not None:
                    arr[arr == src_nodata] = np.nan
                    
        finally:
            if tmp_path:
                try:
                    os.remove(tmp_path)
                except OSError:
                    pass

        # Optional sanity clip (kWh/m2/day)
        if np.any(~np.isnan(arr)):
            arr = np.clip(arr, 0, 10)

        quality = self._analyze_data_quality(arr, "ERA5-Land SSRD (kWh/m2/day)")
        return arr, quality, src_transform, src_crs

    def _nan_gaussian_blur(self, arr: np.ndarray, sigma: float) -> np.ndarray:
        """
        NaN-aware Gaussian blur using separable 1D convolution with weights.
        Pure numpy. Preserves NaNs.
        sigma is in pixels.
        """
        if np.all(np.isnan(arr)):
            return arr.astype(np.float32)

        a = arr.astype(np.float32)
        valid = ~np.isnan(a)

        # Gaussian kernel radius ~ 3*sigma
        radius = int(max(1, round(3 * sigma)))
        x = np.arange(-radius, radius + 1, dtype=np.float32)
        k = np.exp(-(x * x) / (2 * sigma * sigma)).astype(np.float32)
        k /= k.sum()

        # values + weights
        v = np.where(valid, a, 0.0).astype(np.float32)
        w = valid.astype(np.float32)

        def conv1d_axis(m: np.ndarray, axis: int) -> np.ndarray:
            # apply 1D conv along an axis
            return np.apply_along_axis(lambda row: np.convolve(row, k, mode="same"), axis, m)

        v_blur = conv1d_axis(conv1d_axis(v, axis=0), axis=1)
        w_blur = conv1d_axis(conv1d_axis(w, axis=0), axis=1)

        out = np.full_like(a, np.nan, dtype=np.float32)
        good = w_blur > 1e-6
        out[good] = v_blur[good] / w_blur[good]
        return out

    def get_cloud_coverage_grid(
        self,
        bbox: Tuple[float, float, float, float],
        start_date: str,
        end_date: str,
        resolution: int = 1000,
        cancel_checker: Callable[[], bool] | None = None,
    ) -> Tuple[np.ndarray, Dict]:
        """
        Fetch cloud coverage data from Sentinel-2

        Returns:
            tuple: (clear sky percentage array 0-100, quality metrics dict)
        """
        force_target_grid = os.getenv("CDSE_FORCE_TARGET_GRID", "1").strip().lower() not in {"0", "false", "no"}
        target_resolution_m = float(os.getenv("CDSE_SCL_TARGET_RES_M", "20"))
        target_crs = None
        if force_target_grid:
            target_crs = self._utm_epsg_for_bbox_4326(bbox)
            self.logger.info(
                "CDSE S2 grid override target_crs=%s target_resolution=%sm bbox=%s",
                target_crs,
                target_resolution_m,
                bbox,
            )

        s2_cube = self._openeo_call_with_retry(
            "load_collection:SENTINEL2_L2A",
            self.s2_conn.load_collection,
            "SENTINEL2_L2A",
            spatial_extent={
                "west": bbox[0],
                "south": bbox[1],
                "east": bbox[2],
                "north": bbox[3],
                "crs": "EPSG:4326"
            },
            temporal_extent=[start_date, end_date],
            bands=["SCL"],
            cancel_checker=cancel_checker,
        )
        if force_target_grid and target_crs:
            s2_cube = self._resample_spatial_compat(
                s2_cube,
                target_crs=target_crs,
                target_resolution_m=target_resolution_m,
            )

        # Define CLEAR pixel function (not cloud)
        # Clear pixels: 4 (vegetation), 5 (not vegetated), 6 (water), 7 (unclassified)
        # Cloud pixels: 3 (shadow), 8 (medium), 9 (high), 10 (cirrus)
        def is_clear_pixel(x):
            from openeo.processes import eq, or_
            veg = eq(x, 4)
            bare = eq(x, 5)
            water = eq(x, 6)
            unclass = eq(x, 7)
            return or_(or_(or_(veg, bare), water), unclass)

        # Apply clear pixel detection
        is_clear = s2_cube.apply(is_clear_pixel)

        # Calculate percentage of clear observations
        clear_percentage = is_clear.mean_time()

        # Multiply by 100 to get percentage
        def multiply_100(x):
            from openeo.processes import multiply
            return multiply(x, 100)

        result_pct = clear_percentage.apply(multiply_100)

        # Build explicit batch job to track remote job id and support cancellation.
        result_cube = result_pct.save_result(format="GTiff")
        process_graph = result_cube.flat_graph()
        unique_title = f"S2 cloud coverage {start_date} to {end_date} [{uuid.uuid4()}]"

        def _create_and_recover_job_id(title_value: str) -> str | None:
            response_local = self.s2_conn.post(
                "/jobs",
                json={
                    "process": {"process_graph": process_graph},
                    "title": title_value,
                    "description": "Sentinel-2 cloud coverage",
                },
                expected_status=[201, 202, 204],
            )

            jid = response_local.headers.get("OpenEO-Identifier")
            if not jid:
                location = response_local.headers.get("Location", "")
                if "/jobs/" in location:
                    jid = location.split("/jobs/")[-1].split("/")[0].split("?")[0]

            if not jid:
                try:
                    resp_json = response_local.json()
                    jid = resp_json.get("id") or resp_json.get("job_id")
                except Exception:
                    pass

            if not jid:
                # CDSE usually returns proper id/location, but keep a defensive fallback.
                jobs = self._openeo_call_with_retry("list_jobs", self.s2_conn.list_jobs, cancel_checker=cancel_checker)
                jobs_iter = jobs.get("jobs", []) if isinstance(jobs, dict) else (jobs or [])
                for j in jobs_iter:
                    if j.get("title") == title_value and j.get("id"):
                        jid = j["id"]
                        break

            return jid

        def _fetch_cdse_job_logs(job_id: str, status_data: Dict[str, Any]) -> list[Dict[str, Any]]:
            # Prefer logs already embedded in status payload, else query /logs endpoint.
            logs = status_data.get("logs", [])
            if logs:
                return logs
            try:
                logs_resp = self._openeo_call_with_retry(
                    f"get:/jobs/{job_id}/logs",
                    self.s2_conn.get,
                    f"/jobs/{job_id}/logs",
                    cancel_checker=cancel_checker
                )
                payload = logs_resp.json()
                if isinstance(payload, list):
                    return payload
                if isinstance(payload, dict):
                    return payload.get("logs", []) or []
            except Exception as e:
                self.logger.warning("CDSE logs fetch failed job_id=%s err=%s", job_id, e)
            return []

        max_cloud_attempts = max(1, min(int(os.getenv("CDSE_CLOUD_JOB_ATTEMPTS", "3")), 11))
        cloud_attempt = 0
        results = None
        last_error = None

        while cloud_attempt < max_cloud_attempts:
            cloud_attempt += 1
            attempt_title = unique_title if cloud_attempt == 1 else f"{unique_title} [retry-{cloud_attempt}]"

            job_id = _create_and_recover_job_id(attempt_title)
            if not job_id:
                last_error = RuntimeError("Could not recover CDSE job id for cloud coverage batch job")
                if cloud_attempt < max_cloud_attempts:
                    self._sleep_backoff(cloud_attempt, 2.0, cancel_checker=cancel_checker)
                    continue
                raise last_error

            self._openeo_call_with_retry(
                f"post:/jobs/{job_id}/results",
                self.s2_conn.post,
                f"/jobs/{job_id}/results",
                json={},
                expected_status=[201, 202, 204],
                cancel_checker=cancel_checker
            )

            max_wait = 3600
            poll_interval = 10
            waited = 0

            while waited < max_wait:
                if cancel_checker and cancel_checker():
                    try:
                        self.s2_conn.delete(
                            f"/jobs/{job_id}",
                            expected_status=[200, 202, 204, 404],
                        )
                        print(f"  Cancelled remote CDSE job: {job_id}")
                    except Exception as e:
                        print(f"  Warning: remote CDSE cancel for {job_id} failed: {e}")
                    raise RuntimeError("Job cancelled by user")

                status_resp = self._openeo_call_with_retry(
                    f"get:/jobs/{job_id}",
                    self.s2_conn.get,
                    f"/jobs/{job_id}",
                    cancel_checker=cancel_checker
                )
                status_data = status_resp.json()
                status = status_data.get("status")

                if status == "finished":
                    break

                if status in ["error", "canceled"]:
                    error_logs = _fetch_cdse_job_logs(job_id, status_data)
                    msg = f"CDSE cloud job {status} (attempt {cloud_attempt}/{max_cloud_attempts}). Logs: {error_logs}"
                    last_error = RuntimeError(msg)
                    # retry only on error (not canceled), if attempts remain
                    if status == "error" and cloud_attempt < max_cloud_attempts:
                        self.logger.warning("%s. Retrying cloud batch...", msg)
                        self._sleep_backoff(cloud_attempt, 3.0, cancel_checker=cancel_checker)
                        break
                  
                    raise last_error

                time.sleep(poll_interval)
                waited += poll_interval

            if waited >= max_wait:
                last_error = RuntimeError(
                    f"CDSE cloud job timed out after {max_wait}s (attempt {cloud_attempt}/{max_cloud_attempts})"
                )
                if cloud_attempt < max_cloud_attempts:
                    self.logger.warning("%s. Retrying cloud batch...", last_error)
                    self._sleep_backoff(cloud_attempt, 3.0, cancel_checker=cancel_checker)
                    continue

            if status != "finished":
                continue

            results_resp = self._openeo_call_with_retry(
                f"get:/jobs/{job_id}/results",
                self.s2_conn.get,
                f"/jobs/{job_id}/results",
            )
            results = results_resp.json()
            break

        if results is None:
            raise last_error or RuntimeError("CDSE cloud batch failed without result payload")

        assets = results.get("assets", {}) or {}
        download_url = None
        for asset_name, asset_info in assets.items():
            href = asset_info.get("href")
            asset_type = (asset_info.get("type") or "").lower()
            if href and ("tiff" in asset_type or asset_name.lower().endswith((".tif", ".tiff"))):
                download_url = href
                break
        if not download_url:
            links = results.get("links", []) or []
            for l in links:
                href = l.get("href")
                ltype = (l.get("type") or "").lower()
                if not href:
                    continue
                if "tiff" in ltype or href.lower().endswith((".tif", ".tiff")):
                    download_url = href
                    break
                if "results" in href:
                    download_url = href
                    break
        if not download_url:
            raise RuntimeError("CDSE cloud job finished but no downloadable result URL found")

        with tempfile.NamedTemporaryFile(suffix=".tif", delete=False) as tmp:
            r = self._http_get_with_retry(
                download_url,
                retries=11,
                base_delay=2.0,
                stream=True,
                allow_redirects=True,
                timeout=300,
                cancel_checker=cancel_checker
            )
            with open(tmp.name, "wb") as f:
                for chunk in r.iter_content(chunk_size=8192):
                    if chunk:
                        f.write(chunk)

            # Read with rasterio
            with rasterio.open(tmp.name) as src:
                arr = src.read(1).astype(float)
                s2_transform = src.transform
                s2_crs = src.crs
                if src.nodata is not None:
                    arr[arr == src.nodata] = np.nan

        Path(tmp.name).unlink()

        # Clip to valid percentage range (0-100)
        arr = np.clip(arr, 0, 100)

        # Analyze quality
        quality = self._analyze_data_quality(arr, "Clear Sky Percentage")

        return arr, quality, s2_transform, s2_crs

    def get_monthly_irradiation_kwh_m2_range(
        self,
        bbox_fetch_4326: Tuple[float, float, float, float],
        start_date: str,
        end_date: str,
        cancel_checker: Callable[[], bool] | None = None,
    ) -> list[Dict[str, Any]]:
        """
        Return monthly irradiation H_month for the given range in kWh/m2.
        Uses EO4EU radiation monthly chunks with retry waves to reduce transient failures.
  
        Output rows:
          {"month": "YYYY-MM", "h_kwh_m2": float}
        """
        from datetime import date
  
        start = date.fromisoformat(start_date)
        end = date.fromisoformat(end_date)
        if end <= start:
            raise ValueError(f"Invalid time range: {start_date} -> {end_date}")
  
        def _next_month(d: date) -> date:
            if d.month == 12:
                return date(d.year + 1, 1, 1)
            return date(d.year, d.month + 1, 1)
  
        def _is_retriable(exc: Exception) -> bool:
            msg = str(exc).lower()
            transient_markers = (
                "temporary failure in name resolution",
                "timed out",
                "timeout",
                "connectionerror",
                "proxyerror",
                "max retries exceeded",
                "could not extract job id",
                "[500]",
                "[502]",
                "[503]",
                "[504]",
                "service unavailable",
                "bad gateway",
            )
            return any(m in msg for m in transient_markers)
  
        # Build deterministic month chunks first
        chunks: list[Dict[str, Any]] = []
        cur = start
        while cur < end:
            month_start = cur
            next_month_boundary = _next_month(date(cur.year, cur.month, 1))
            month_end = min(next_month_boundary, end)
            days_in_chunk = (month_end - month_start).days
            if days_in_chunk > 0:
                chunks.append(
                    {
                        "month_key": f"{month_start.year:04d}-{month_start.month:02d}",
                        "chunk_start": month_start.isoformat(),
                        "chunk_end": month_end.isoformat(),
                        "days_in_chunk": days_in_chunk,
                    }
                )
            cur = month_end
  
        if not chunks:
            raise RuntimeError("Could not derive monthly chunks for requested range")
  
        max_attempts = 3
        base_retry_delay_s = 8.0
        max_parallel_months = max(1, int(os.getenv("OPENEO_MONTHLY_MAX_PARALLEL", "3")))
        launch_lag_s = max(0.0, float(os.getenv("OPENEO_MONTHLY_LAUNCH_LAG_S", "2")))

        results_by_month: Dict[str, float] = {}
        last_errors: Dict[str, str] = {}
 
        def _raise_if_cancelled() -> None:
            if cancel_checker and cancel_checker():
                raise RuntimeError("Job cancelled by user")

        def _process_month_once(item: Dict[str, Any], attempt: int) -> tuple[str, float]:
            _raise_if_cancelled()

            month_key = item["month_key"]
            chunk_start = item["chunk_start"]
            chunk_end = item["chunk_end"]
            days_in_chunk = int(item["days_in_chunk"])

            self.logger.info(
                "Monthly irradiation start month=%s attempt=%d range=%s..%s",
                month_key,
                attempt,
                chunk_start,
                chunk_end,
            )

            radiation_grid_kwh_day, _quality, _src_transform, _src_crs = self.get_solar_radiation_grid(
                bbox=bbox_fetch_4326,
                start_date=chunk_start,
                end_date=chunk_end,
                cancel_checker=cancel_checker,
            )

            _raise_if_cancelled()

            valid = radiation_grid_kwh_day[~np.isnan(radiation_grid_kwh_day)]
            mean_daily_kwh_m2 = float(np.mean(valid)) if valid.size else 0.0
            h_month_kwh_m2 = max(mean_daily_kwh_m2, 0.0) * float(days_in_chunk)
            return month_key, h_month_kwh_m2

        pending_heap: list[tuple[float, int, int, Dict[str, Any]]] = []
        base_ready_at = time.monotonic()
        for index, item in enumerate(chunks):
            ready_at = base_ready_at + (index * launch_lag_s)
            heapq.heappush(pending_heap, (ready_at, index, 1, item))

        self.logger.info(
            "Monthly irradiation scheduler configured chunks=%d max_parallel=%d launch_lag_s=%.1f max_attempts=%d",
            len(chunks),
            max_parallel_months,
            launch_lag_s,
            max_attempts,
        )

        running: dict[concurrent.futures.Future, tuple[int, int, Dict[str, Any]]] = {}

        with concurrent.futures.ThreadPoolExecutor(max_workers=max_parallel_months) as executor:
            while pending_heap or running:
                _raise_if_cancelled()
                now_monotonic = time.monotonic()

                while (
                    pending_heap
                    and len(running) < max_parallel_months
                    and pending_heap[0][0] <= now_monotonic
                ):
                    _, order_index, attempt, item = heapq.heappop(pending_heap)
                    future = executor.submit(_process_month_once, item, attempt)
                    running[future] = (order_index, attempt, item)

                if not running:
                    if pending_heap:
                        wait_s = max(0.0, pending_heap[0][0] - time.monotonic())
                        if wait_s > 0:
                            _raise_if_cancelled()
                            time.sleep(min(wait_s, 1.0))
                            _raise_if_cancelled()

                    continue

                wait_timeout = None
                if pending_heap and len(running) < max_parallel_months:
                    wait_timeout = max(0.0, pending_heap[0][0] - time.monotonic())

                done, _ = concurrent.futures.wait(
                    running.keys(),
                    timeout=wait_timeout,
                    return_when=concurrent.futures.FIRST_COMPLETED,
                )
                if not done:
                    continue

                for future in done:
                    order_index, attempt, item = running.pop(future)
                    month_key = item["month_key"]

                    try:
                        result_month_key, h_month_kwh_m2 = future.result()
                        results_by_month[result_month_key] = h_month_kwh_m2
                        last_errors.pop(result_month_key, None)
                        self.logger.info(
                            "Monthly chunk finished month=%s attempt=%d h_kwh_m2=%.3f",
                            result_month_key,
                            attempt,
                            h_month_kwh_m2,
                        )
                    except RuntimeError as e:
                        if str(e) == "Job cancelled by user":
                            raise
                        last_errors[month_key] = f"{type(e).__name__}: {e}"
                        if attempt < max_attempts and _is_retriable(e):
                            retry_delay_s = min(60.0, base_retry_delay_s * (2 ** (attempt - 1))) + random.random() * 2.0
                            ready_at = time.monotonic() + retry_delay_s
                            heapq.heappush(pending_heap, (ready_at, order_index, attempt + 1, item))
                            self.logger.warning(
                                "Monthly chunk failed (retriable) month=%s attempt=%d next_attempt=%d retry_in=%.1fs err=%s",
                                month_key,
                                attempt,
                                attempt + 1,
                                retry_delay_s,
                                last_errors[month_key],
                            )
                        else:
                            self.logger.error(
                                "Monthly chunk failed (final) month=%s attempt=%d err=%s",
                                month_key,
                                attempt,
                                last_errors[month_key],
                            )
                    except Exception as e:
                        last_errors[month_key] = f"{type(e).__name__}: {e}"
                        if attempt < max_attempts and _is_retriable(e):
                            retry_delay_s = min(60.0, base_retry_delay_s * (2 ** (attempt - 1))) + random.random() * 2.0
                            ready_at = time.monotonic() + retry_delay_s
                            heapq.heappush(pending_heap, (ready_at, order_index, attempt + 1, item))
                            self.logger.warning(
                                "Monthly chunk failed (retriable) month=%s attempt=%d next_attempt=%d retry_in=%.1fs err=%s",
                                month_key,
                                attempt,
                                attempt + 1,
                                retry_delay_s,
                                last_errors[month_key],
                            )
                        else:
                            self.logger.error(
                                "Monthly chunk failed (final) month=%s attempt=%d err=%s",
                                month_key,
                                attempt,
                                last_errors[month_key],
                            )


        failed_months = [m["month_key"] for m in chunks if m["month_key"] not in results_by_month]
        success_count = len(results_by_month)
        failed_count = len(failed_months)
        min_success_months = 6
        max_failed_months = 6

        # Partial mode: allow up to 6 failed months (and require at least 6 successful months).
        if failed_months and (failed_count > max_failed_months or success_count < min_success_months):
            details = "; ".join(f"{m}: {last_errors.get(m, 'unknown error')}" for m in failed_months)
            raise RuntimeError(
                "Monthly irradiation incomplete after retry waves. "
                f"success_count={success_count}, failed_count={failed_count}, "
                f"failed_months={failed_months}. details={details}"
            )
        if failed_months:
            self.logger.warning(
                "Monthly irradiation partial result: success_count=%d failed_count=%d failed_months=%s",
                success_count,
                failed_count,
                failed_months,
            )
  
        out: list[Dict[str, Any]] = []
        for c in chunks:
            month_key = c["month_key"]
            if month_key not in results_by_month:
                continue
            out.append(
                {
                    "month": month_key,
                    "h_kwh_m2": float(results_by_month[month_key]),
                }
            )
  
        return out

    def calculate_solar_potential_index(
        self,
        radiation_proxy: np.ndarray,   # kWh/m2/day from ERA5-Land
        clear_sky_grid: np.ndarray,    # 0-100 % clear from S2
        terrain_factor: np.ndarray     # 0.7-1.2 terrain bonus
    ) -> Tuple[np.ndarray, Dict]:
        """
        Calculate solar potential index using 3-layer approach:
        - Layer 1: ERA5 radiation (smooth, physics-based) - 50%
        - Layer 2: S2 cloud patterns (medium detail) - 30%
        - Layer 3: Terrain (sharp detail) - 20%
        """
        
        if radiation_proxy.shape != clear_sky_grid.shape != terrain_factor.shape:
            raise RuntimeError(
                f"Shape mismatch: radiation {radiation_proxy.shape}, "
                f"clear_sky {clear_sky_grid.shape}, terrain {terrain_factor.shape}"
            )
        
        valid_mask = (
            ~np.isnan(radiation_proxy) & 
            ~np.isnan(clear_sky_grid) & 
            ~np.isnan(terrain_factor)
        )
        
        solar_potential = np.full_like(radiation_proxy, np.nan, dtype=np.float32)
        
        if not np.any(valid_mask):
            quality = self._analyze_data_quality(solar_potential, "Solar Potential kWh/m2/day")
            return solar_potential, quality
        
        print("  Applying multi-scale blurring...")
        
        # ========================================
        # ANTI-CHECKERBOARD: Multi-scale blur
        # ========================================
        
        # Layer 1: ERA5 - HEAVY blur (eliminate blockiness)
        rad_smooth = self._nan_gaussian_blur(radiation_proxy, sigma=100.0)
        print(f"    ERA5 blur: sigma=100 (1km)")
        
        # Layer 2: S2 clouds - LIGHT blur (reduce noise)
        clr_smooth = self._nan_gaussian_blur(clear_sky_grid, sigma=5.0)
        print(f"    S2 blur: sigma=5 (50m)")
        
        # Layer 3: Terrain - MINIMAL blur (keep features)
        terrain_smooth = self._nan_gaussian_blur(terrain_factor, sigma=2.0)
        print(f"    Terrain blur: sigma=2 (20m)")
        
        # ========================================
        # Combine layers in kWh/m2/day space
        # ========================================

        # Normalize clear sky to 0–1
        clr_norm = np.clip(clr_smooth / 100.0, 0, 1)

        # Terrain factor already ~0.7–1.2
        terrain_norm = terrain_smooth

        # Use ERA5 radiation as magnitude, and apply S2 + terrain as modifiers.
        # Exponents preserve the same weight intuition (50/30/20).
        solar_potential[valid_mask] = (
            rad_smooth[valid_mask] *
            (clr_norm[valid_mask] ** 0.30) *
            (terrain_norm[valid_mask] ** 0.20)
        )

        # ========================================
        # Final polish blur
        # ========================================
        
        solar_potential = self._nan_gaussian_blur(solar_potential, sigma=2.0)
        
        quality = self._analyze_data_quality(solar_potential, "Solar Potential kWh/m2/day (3-layer)")
        
        return solar_potential, quality


    def estimate_energy_production(
        self,
        solar_potential_index: float,
        panel_area_m2: float = 1.0,
        location_latitude: float = 52.0
    ) -> Dict:
        """
        Estimate annual energy production

        Args:
            solar_potential_index: 0-100 scale
            panel_area_m2: Panel area in square meters
            location_latitude: Latitude for daylight adjustment

        Returns:
            dict with energy estimates
        """
        # Input is already kWh/m2/day
        avg_daily_radiation_kwh_m2 = max(float(solar_potential_index), 0.0)

        # Annual radiation (kWh/m2/year)
        annual_radiation_kwh_m2 = avg_daily_radiation_kwh_m2 * 365.0

        # Energy production with panel efficiency and system losses
        annual_production_kwh = (
            annual_radiation_kwh_m2 *
            panel_area_m2 *
            0.20 *  # panel efficiency
            0.85    # system losses
        )

        electricity_price_eur_kwh = 0.30  # €0.30/kWh (EU average)
        annual_value_eur = annual_production_kwh * electricity_price_eur_kwh

        co2_savings_kg = annual_production_kwh * 0.3

        return {
            "mean_daily_radiation_kwh_m2": round(avg_daily_radiation_kwh_m2, 2),
            "annual_radiation_kwh_m2": round(annual_radiation_kwh_m2, 1),
            "annual_production_kwh": round(annual_production_kwh, 1),
            "daily_production_kwh": round(annual_production_kwh / 365, 2),
            "monthly_production_kwh": round(annual_production_kwh / 12, 1),
            "annual_value_eur": round(annual_value_eur, 0),
            "co2_savings_kg": round(co2_savings_kg, 1),
            "assumptions": {
                "panel_efficiency": 0.20,
                "system_losses": 0.15,
                "electricity_price_eur_kwh": electricity_price_eur_kwh
            }
        }

    def create_colormap(self):
        """Fixed colormap for solar potential"""
        colors = [
            '#2166ac',  # 0-25: Dark blue
            '#4393c3',  # 25-40: Light blue
            '#92c5de',  # 40-50: Very light blue
            '#d1e5f0',  # 50-55: Almost white
            '#fddbc7',  # 55-60: Light orange
            '#f4a582',  # 60-70: Orange
            '#d6604d',  # 70-80: Dark orange
            '#b2182b',  # 80-90: Red
            '#67001f'   # 90-100: Dark red
        ]

        cmap = LinearSegmentedColormap.from_list('solar_potential', colors, N=100)
        return cmap

    def generate_heatmap_png(
        self,
        solar_potential_grid: np.ndarray,
        radiation_grid_kwh_m2_day: np.ndarray,
        bbox_display_4326: Tuple[float, float, float, float],  # user's requested view
        data_transform,
        data_crs,
        clip_geometry_4326: dict | None = None,
        include_basemap: bool = True,
        draw_basemap: bool = True,
        use_local_scale: bool = False,
        basemap_zoom: int = 12,   # <= 19 for OSM
        include_colorbar: bool = True,
        include_title: bool = True,
        include_grid: bool = True,
        transparent: bool = False,
    ) -> bytes:
        import io
        import numpy as np
        import matplotlib.pyplot as plt
        import rasterio
        from rasterio.windows import from_bounds
        from rasterio.warp import reproject, Resampling, transform_bounds, transform_geom
        from rasterio.transform import from_bounds as transform_from_bounds
        from rasterio.features import geometry_mask
        import contextily as ctx
        from contextily import providers

        cmap = self.create_colormap()
        cmap.set_bad(color="gray", alpha=0.0)

        ABS_KWH_MIN = 0.0
        ABS_KWH_MAX = 8.0  # kWh/m2/day upper bound (very high, clear-sky)

        dst_crs = "EPSG:3857"

        # ------------------------------------------------------------
        # (A) Decide the *FINAL* plot extent:
        #     tile-aligned extent if basemap, else just bbox_display
        # ------------------------------------------------------------
        x0, y0, x1, y1 = transform_bounds(
            "EPSG:4326", dst_crs,
            bbox_display_4326[0], bbox_display_4326[1],
            bbox_display_4326[2], bbox_display_4326[3],
            densify_pts=21
        )

        basemap_img = None
        if include_basemap:
            basemap_img, ext = ctx.bounds2img(
                x0, y0, x1, y1,
                zoom=min(int(basemap_zoom), 19),
                source=providers.OpenStreetMap.Mapnik,
                ll=False
            )
            # ext is (west, east, south, north)
            bx0, bx1, by0, by1 = ext[0], ext[1], ext[2], ext[3]
            out_h, out_w = basemap_img.shape[0], basemap_img.shape[1]
        else:
            # no basemap -> plot exactly requested bbox
            bx0, bx1, by0, by1 = x0, x1, y0, y1
            # output resolution: use source crop size
            out_h, out_w = solar_potential_grid.shape

        # ------------------------------------------------------------
        # (B) Convert final plot extent back to EPSG:4326
        #     so the data crop matches the plot extent EXACTLY
        # ------------------------------------------------------------
        lon_w, lat_s, lon_e, lat_n = transform_bounds(
            dst_crs, "EPSG:4326",
            bx0, by0, bx1, by1,
            densify_pts=21
        )
        bbox_plot_4326 = (lon_w, lat_s, lon_e, lat_n)

        # ------------------------------------------------------------
        # (C) Crop source raster (UTM) to bbox_plot_4326
        # ------------------------------------------------------------
        west_m, south_m, east_m, north_m = transform_bounds(
            "EPSG:4326", data_crs,
            bbox_plot_4326[0], bbox_plot_4326[1],
            bbox_plot_4326[2], bbox_plot_4326[3],
            densify_pts=21
        )

        win = from_bounds(west_m, south_m, east_m, north_m, transform=data_transform)
        win = win.round_offsets().round_lengths()

        arr_utm = solar_potential_grid[
            int(win.row_off):int(win.row_off + win.height),
            int(win.col_off):int(win.col_off + win.width),
        ]
        utm_transform = rasterio.windows.transform(win, data_transform)

        valid_src = arr_utm[~np.isnan(arr_utm)]
        if valid_src.size == 0:
            # Return a valid transparent PNG (not empty bytes) so frontend decoders
            # and map image sources do not fail on no-data requests.
            h = max(1, int(arr_utm.shape[0])) if arr_utm.ndim == 2 else 1
            w = max(1, int(arr_utm.shape[1])) if arr_utm.ndim == 2 else 1
            img = Image.new("RGBA", (w, h), (0, 0, 0, 0))
            buf = io.BytesIO()
            img.save(buf, format="PNG")
            return buf.getvalue()

        # Otherwise the cropped data gets stretched to the full grid size.
        if not include_basemap:
            out_h, out_w = arr_utm.shape
        # ------------------------------------------------------------
        # (D) Color scale
        # ------------------------------------------------------------
        if use_local_scale:
            vmin = float(np.percentile(valid_src, 2))
            vmax = float(np.percentile(valid_src, 98))
            if (vmax - vmin) < 5:
                vmin, vmax = float(valid_src.min()), float(valid_src.max())
            scale_type = f"Local Scale: {vmin:.1f}-{vmax:.1f}"
        else:
            vmin, vmax = ABS_KWH_MIN, ABS_KWH_MAX
            scale_type = f"Absolute Scale: {vmin}-{vmax} kWh/m2/day"

        # ------------------------------------------------------------
        # (E) Warp heatmap into EXACT basemap pixel grid + extent
        # ------------------------------------------------------------
        dst_transform = transform_from_bounds(bx0, by0, bx1, by1, out_w, out_h)
        arr_3857 = np.full((out_h, out_w), np.nan, dtype=np.float32)

        reproject(
            source=arr_utm.astype(np.float32),
            destination=arr_3857,
            src_transform=utm_transform,
            src_crs=data_crs,
            dst_transform=dst_transform,
            dst_crs=dst_crs,
            resampling=Resampling.bilinear,
            src_nodata=np.nan,
            dst_nodata=np.nan,
        )

        # Keep transparent overlay dimensions within browser/GPU texture limits.
        if transparent:
            max_dim = int(os.getenv("OVERLAY_MAX_DIM", "2048"))
            max_dim = max(256, max_dim)
            current_max = max(out_h, out_w)
            if current_max > max_dim:
                scale = max_dim / float(current_max)
                out_h = max(1, int(round(out_h * scale)))
                out_w = max(1, int(round(out_w * scale)))
                arr_3857 = np.array(
                    Image.fromarray(arr_3857, mode="F").resize((out_w, out_h), resample=Image.BILINEAR),
                    dtype=np.float32,
                )

        # Final clip in destination grid to prevent interpolation bleed across polygon edges.
        if clip_geometry_4326:
            mask_transform = transform_from_bounds(bx0, by0, bx1, by1, out_w, out_h)
            geom_3857 = transform_geom("EPSG:4326", dst_crs, clip_geometry_4326, precision=6)
            keep = geometry_mask(
                [geom_3857],
                out_shape=(out_h, out_w),
                transform=mask_transform,
                invert=True,
            )
            arr_3857 = np.where(keep, arr_3857, np.nan)

        # ------------------------------------------------------------
        # (F) Plot
        # ------------------------------------------------------------
        save_dpi = 150
        if transparent:
            # For overlays, make the figure pixel size match the raster size exactly
            # to avoid any letterboxing/padding shifts.
            fig, ax = plt.subplots(
                figsize=(out_w / save_dpi, out_h / save_dpi),
                dpi=save_dpi,
            )
        else:
            fig, ax = plt.subplots(figsize=(14, 12), dpi=save_dpi)

        # Draw the basemap only if explicitly requested. We still use its extent
        # for alignment even when we skip drawing (for clean overlays).
        if include_basemap and draw_basemap:
            ax.imshow(
                basemap_img,
                extent=[bx0, bx1, by0, by1],
                origin="upper",
                zorder=1
            )

        im = ax.imshow(
            arr_3857,
            extent=[bx0, bx1, by0, by1],
            origin="upper",
            cmap=cmap,
            vmin=vmin,
            vmax=vmax,
            alpha=0.65,
            interpolation="nearest" if transparent else "bilinear",
            zorder=2,
        )

        ax.set_xlim(bx0, bx1)
        ax.set_ylim(by0, by1)
        # For overlays, avoid aspect-driven padding that shifts content
        ax.set_aspect("auto" if transparent else "equal")

        if include_colorbar:
            cbar = plt.colorbar(im, ax=ax, fraction=0.046, pad=0.04, shrink=0.8)
            cbar.set_label("Solar Potential kWh/m2/day", rotation=270, labelpad=25, fontsize=13, weight="bold")

        mean_potential = float(np.nanmean(valid_src))
        energy = self.estimate_energy_production(mean_potential)
        if include_title:
            title_text = (
                f"Solar Energy Production Potential Heat Map\n"
                f'Estimated Annual Output: {energy["annual_production_kwh"]:.0f} kWh per m2 of solar panels '
                f'(≈ €{energy["annual_value_eur"]:.0f}/year)\n'
                f"{scale_type} | Sentinel-2"
            )
            ax.set_title(title_text, fontsize=13, weight="bold", pad=20)

        if include_grid:
            ax.grid(True, alpha=0.25, linestyle="--", linewidth=0.5, zorder=3)

        # For overlays, remove axes/margins and keep transparent background to avoid
        # any padding around the bbox.
        if transparent:
            ax.set_axis_off()
            for spine in ax.spines.values():
                spine.set_visible(False)
            ax.set_position([0, 0, 1, 1])
        else:
            plt.tight_layout()
        buf = io.BytesIO()
        plt.savefig(
            buf,
            format="png",
            bbox_inches="tight" if not transparent else None,
            dpi=save_dpi,
            facecolor="none" if transparent else "white",
            transparent=transparent,
            pad_inches=0 if transparent else 0.1,
        )

        # Regression check: overlay PNG size should match raster size exactly.
        if transparent:
            import logging

            buf.seek(0)
            with Image.open(buf) as img:
                w, h = img.size
            if (w, h) != (out_w, out_h):
                logging.getLogger(__name__).warning(
                    "Overlay PNG size mismatch: got %sx%s, expected %sx%s",
                    w, h, out_w, out_h
                )
            buf.seek(0)
        plt.close(fig)
        buf.seek(0)
        return buf.read()

    def get_basemap_extent_4326(
        self,
        bbox_display_4326: Tuple[float, float, float, float],
        basemap_zoom: int = 12,
    ) -> Tuple[float, float, float, float]:
        """
        Compute the actual tile-aligned extent (in EPSG:4326) used by the basemap.
        This is needed so image overlays are placed at the exact same bounds as the
        raster we render.
        """
        from rasterio.warp import transform_bounds
        import contextily as ctx
        from contextily import providers

        dst_crs = "EPSG:3857"
        x0, y0, x1, y1 = transform_bounds(
            "EPSG:4326",
            dst_crs,
            bbox_display_4326[0], bbox_display_4326[1],
            bbox_display_4326[2], bbox_display_4326[3],
            densify_pts=21,
        )
        _img, ext = ctx.bounds2img(
            x0, y0, x1, y1,
            zoom=min(int(basemap_zoom), 19),
            source=providers.OpenStreetMap.Mapnik,
            ll=False,
        )
        bx0, bx1, by0, by1 = ext[0], ext[1], ext[2], ext[3]
        lon_w, lat_s, lon_e, lat_n = transform_bounds(
            dst_crs, "EPSG:4326",
            bx0, by0, bx1, by1,
            densify_pts=21,
        )
        return (lon_w, lat_s, lon_e, lat_n)

    def generate_geotiff(
        self,
        solar_potential_grid: np.ndarray,
        bbox: Tuple[float, float, float, float],
        output_path: Path
    ) -> Path:
        """Generate GeoTIFF file (preserves NaN as nodata)"""
        height, width = solar_potential_grid.shape

        transform = from_bounds(
            bbox[0], bbox[1], bbox[2], bbox[3],
            width, height
        )

        with rasterio.open(
            output_path,
            'w',
            driver='GTiff',
            height=height,
            width=width,
            count=1,
            dtype=rasterio.float32,
            crs='EPSG:4326',
            transform=transform,
            compress='lzw',
            nodata=np.nan
        ) as dst:
            dst.write(solar_potential_grid.astype(rasterio.float32), 1)
            dst.update_tags(
                description='Solar Potential (kWh/m2/day) - Sentinel-2 + ERA5',
                units='kwh_m2_day',
                data_source='ERA5 + Sentinel-2 + DEM'
            )

        return output_path

    def get_statistics(self, solar_potential_grid: np.ndarray) -> dict:
        """Calculate statistics (excluding NaN values)"""
        # Get valid data only
        valid_data = solar_potential_grid[~np.isnan(solar_potential_grid)]

        if len(valid_data) == 0:
            return {
                "mean": None,
                "max": None,
                "min": None,
                "std": None,
                "valid_pixels": 0,
                "total_pixels": int(solar_potential_grid.size),
                "coverage_percent": 0.0,
                "area_distribution": {
                    "excellent_percent": 0.0,
                    "good_percent": 0.0,
                    "moderate_percent": 0.0,
                    "limited_percent": 0.0
                }
            }

        total_valid = len(valid_data)

        return {
            "units": "kwh_m2_day",
            "mean": float(np.mean(valid_data)),
            "max": float(np.max(valid_data)),
            "min": float(np.min(valid_data)),
            "std": float(np.std(valid_data)),
            "median": float(np.median(valid_data)),
            "valid_pixels": int(total_valid),
            "total_pixels": int(solar_potential_grid.size),
            "coverage_percent": float((total_valid / solar_potential_grid.size) * 100),
            "area_distribution": {
                # kWh/m2/day bands aligned with the absolute legend range (0..8)
                "excellent_percent": float(np.sum(valid_data >= 6.0) / total_valid * 100),
                "good_percent": float(np.sum((valid_data >= 4.0) & (valid_data < 6.0)) / total_valid * 100),
                "moderate_percent": float(np.sum((valid_data >= 2.0) & (valid_data < 4.0)) / total_valid * 100),
                "limited_percent": float(np.sum(valid_data < 2.0) / total_valid * 100)
            }
        }


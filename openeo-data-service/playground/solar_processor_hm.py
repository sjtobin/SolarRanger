"""
Solar data processing using only Sentinel-2 L2A
With proper boolean logic and energy production estimates
"""

import numpy as np
import matplotlib.pyplot as plt
from matplotlib.colors import LinearSegmentedColormap
import rasterio
from rasterio.transform import from_bounds
# import contextily as ctx
from contextily import add_basemap, providers
import io
from pathlib import Path
from typing import Tuple, Optional, Dict
import openeo
import tempfile
import logging
logging.basicConfig(level=logging.INFO)
logging.getLogger("openeo").setLevel(logging.DEBUG)
logging.getLogger("urllib3").setLevel(logging.WARNING)
import time
import requests
from rasterio.warp import reproject, Resampling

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

    def __init__(self, s2_conn: openeo.Connection, era5_conn: openeo.Connection):
        self.s2_conn = s2_conn
        self.era5_conn = era5_conn
        print("s2_conn job list")
        print("era52_conn job list")
        print(s2_conn.list_jobs()[:5])
        print(era5_conn.list_jobs()[:5])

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

    # def _recover_job_id_by_title(self, title: str, timeout_s: int = 60, poll_s: int = 2) -> Optional[str]:
    #     import time
    #     t0 = time.time()
    #     while time.time() - t0 < timeout_s:
    #         try:
    #             jobs = self.era5_conn.list_jobs()
    #         except Exception:
    #             jobs = []

    #         for j in jobs[:200]:
    #             if j.get("title") == title and j.get("id"):
    #                 return j["id"]

    #         time.sleep(poll_s)
    #     return None

    def _recover_job_id_by_title(
        self,
        title: str,
        timeout_s: int = 60,
        poll_s: int = 2,
        max_scan: int = 200
    ) -> Optional[str]:
        """
        Workaround for broken POST /jobs responses (201 without Location/OpenEO-Identifier).
        Looks up the job in list_jobs() by exact title.
        """
        t0 = time.time()
        while time.time() - t0 < timeout_s:
            try:
                jobs = self.era5_conn.list_jobs()
            except Exception:
                jobs = []

            # list_jobs() usually returns newest first, but don't assume; scan a chunk.
            for j in jobs[:max_scan]:
                if j.get("title") == title and j.get("id"):
                    print("  Recovered job id from list_jobs():", j["id"])
                    return j["id"]

            time.sleep(poll_s)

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
        target_crs=None
    ) -> Tuple[np.ndarray, Dict]:
        """
        Fetch solar irradiation from ERA5-Land and return average daily irradiation (kWh/m²/day).
        """

        import os
        import tempfile
        from pathlib import Path
        import rasterio
        import numpy as np

        collection_id = "ECMWF/ERA5_LAND/HOURLY"
        band = "surface_solar_radiation_downwards_hourly"

        cube = self.era5_conn.load_collection(
            collection_id,
            spatial_extent={
                "west": bbox[0],
                "south": bbox[1],
                "east": bbox[2],
                "north": bbox[3]
            },
            temporal_extent=[start_date, end_date],
            bands=[band]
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

            import uuid
            unique_title = f"ERA5-Land SSRD {start_date} to {end_date} [{uuid.uuid4()}]"
            
            # Manually create job via REST API (EO4EU returns non-standard response)
            job_data = {
                "process": {
                    "process_graph": process_graph
                },
                "title": unique_title,
                "description": "Solar radiation data"
            }
            
            response = self.era5_conn.post("/jobs", json=job_data, expected_status=201)
                        
            print(f"  Response status: {response.status_code}")
            print(f"  Response headers: {dict(response.headers)}")
            print(f"  Response body: {(response.text or '')[:500]}")

            # Try to extract job id (EO4EU currently returns 201 with empty body/headers)
            job_id = None

            # Standard places some backends use:
            job_id = response.headers.get("OpenEO-Identifier") or job_id

            if not job_id:
                location = response.headers.get("Location", "")
                if "/jobs/" in location:
                    job_id = location.split("/jobs/")[-1].split("/")[0].split("?")[0]

            # Some backends return JSON body with id (not your case, but harmless to try)
            if not job_id:
                try:
                    resp_json = response.json()
                    job_id = resp_json.get("id") or resp_json.get("job_id")
                except Exception:
                    pass

            # Workaround: recover from list_jobs() by *unique* title
            if not job_id:
                print("  No job id in create response. Recovering via list_jobs()...")
                job_id = self._recover_job_id_by_title(unique_title, timeout_s=60, poll_s=2)

            if not job_id:
                raise RuntimeError(
                    "Could not extract job ID and could not recover via list_jobs().\n"
                    f"Title used: {unique_title}\n"
                    f"Headers: {dict(response.headers)}\n"
                    f"Body: {(response.text or '')[:200]}"
                )

            print(f"  Job created: {job_id}")

            # Start the job
            try:
                self.era5_conn.post(f"/jobs/{job_id}/results", json={}, expected_status=[202, 201, 204])
                print(f"  Job {job_id} start request sent")
            except Exception as e:
                print(f"  Warning: Job start returned unusual status: {e}")
                print(f"  Continuing anyway - job may have started...")

            # Poll for completion
            max_wait = 3600  # 1 hour max
            poll_interval = 10  # Check every 10 seconds
            waited = 0
            
            while waited < max_wait:
                status_resp = self.era5_conn.get(f"/jobs/{job_id}")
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
                waited += poll_interval
            
            if waited >= max_wait:
                raise RuntimeError(f"Job timed out after {max_wait}s")
            
            # Get results and download
            results_resp = self.era5_conn.get(f"/jobs/{job_id}/results")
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
            r = requests.get(download_url, stream=True, allow_redirects=True, timeout=300)
            r.raise_for_status()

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
                    r = requests.get(href2, stream=True, allow_redirects=True, timeout=300)
                    r.raise_for_status()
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
                    # --- NaN-safe blur to hide ERA5 blockiness ---
                    # nanmask = np.isnan(arr)
                    # arr_filled = arr.copy()
                    # arr_filled[nanmask] = np.nanmean(arr)  # or 0.0 if you prefer
                    # arr_blur = self._box_blur(arr_filled, k=11)
                    # arr_blur[nanmask] = np.nan
                    # arr = arr_blur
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

        # Optional sanity clip (kWh/m²/day)
        if np.any(~np.isnan(arr)):
            arr = np.clip(arr, 0, 10)

        quality = self._analyze_data_quality(arr, "ERA5-Land SSRD (kWh/m²/day)")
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
        resolution: int = 1000
    ) -> Tuple[np.ndarray, Dict]:
        """
        Fetch cloud coverage data from Sentinel-2

        Returns:
            tuple: (clear sky percentage array 0-100, quality metrics dict)
        """
        s2_cube = self.s2_conn.load_collection(
            "SENTINEL2_L2A",
            spatial_extent={
                "west": bbox[0],
                "south": bbox[1],
                "east": bbox[2],
                "north": bbox[3],
                "crs": "EPSG:4326"
            },
            temporal_extent=[start_date, end_date],
            bands=["SCL"]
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

        # Save and download
        result_cube = result_pct.save_result(format="GTiff")

        with tempfile.NamedTemporaryFile(suffix='.tif', delete=False) as tmp:
            result_cube.download(tmp.name)

            # Read with rasterio
            with rasterio.open(tmp.name) as src:
                arr = src.read(1).astype(float)
                s2_transform = src.transform
                s2_crs = src.crs
                if src.nodata is not None:
                    arr[arr == src.nodata] = np.nan

        # Clean up
        Path(tmp.name).unlink()

        # Clip to valid percentage range (0-100)
        arr = np.clip(arr, 0, 100)

        # Analyze quality
        quality = self._analyze_data_quality(arr, "Clear Sky Percentage")

        return arr, quality, s2_transform, s2_crs

    def calculate_solar_potential_index(
        self,
        radiation_proxy: np.ndarray,   # now: kWh/m²/day from ERA5-Land SSRD
        clear_sky_grid: np.ndarray     # 0–100 (% clear observations from S2 SCL)
    ) -> Tuple[np.ndarray, Dict]:
        """
        Calculate solar potential index (0-100 scale)

        Assumes radiation_proxy is mean daily irradiation in kWh/m²/day.
        clear_sky_grid is % clear-sky observations (0-100).

        Returns:
            tuple: (solar potential array, quality metrics dict)
        """
        # If grids don't match, resample radiation to clear_sky grid
        if radiation_proxy.shape != clear_sky_grid.shape:
            # radiation_proxy currently is just a numpy array, we also need its transform.
            # So we must re-open the tif in get_solar_radiation_grid and return transform+crs,
            # OR do the resample while still inside get_solar_radiation_grid where you have rasterio src.
            raise RuntimeError(
                f"Grid mismatch: radiation {radiation_proxy.shape} vs clear_sky {clear_sky_grid.shape}. "
                "You need to resample one grid to the other."
            )
        # Create combined valid mask
        valid_mask = ~np.isnan(radiation_proxy) & ~np.isnan(clear_sky_grid)

        # Initialize output with NaN
        solar_potential = np.full_like(radiation_proxy, np.nan, dtype=np.float32)

        if np.any(valid_mask):
            # --- (A) OPTIONAL: smooth inputs before normalization ---
            rad_sm = self._nan_gaussian_blur(radiation_proxy, sigma=25.0)   # big smooth (SSRD blockiness)
            #clr_sm = self._nan_gaussian_blur(clear_sky_grid, sigma=6.0)     # medium smooth (S2 noise)
            clr_sm = clear_sky_grid
            # --- (B) percentile normalize radiation to 0..1 ---
            valid = rad_sm[valid_mask]
            lo, hi = np.percentile(valid, [2, 98])
            rad_norm = (rad_sm - lo) / (hi - lo + 1e-9)
            rad_norm = np.clip(rad_norm, 0, 1)   # clip ON NORMALIZED SCALE

            # --- (C) normalize clear-sky to 0..1 (also clip) ---
            clr_norm = np.clip(clr_sm / 100.0, 0, 1)

            # --- (D) combine: massively downweight SSRD ---
            w_rad = 0.05   # try 0.02 .. 0.15
            w_clr = 1.0 - w_rad
            solar_potential[valid_mask] = (w_rad * rad_norm[valid_mask] + w_clr * clr_norm[valid_mask]) * 100.0

            # --- (E) OPTIONAL: final smooth of the output itself ---
            solar_potential = self._nan_gaussian_blur(solar_potential, sigma=4.0)

        quality = self._analyze_data_quality(solar_potential, "Solar Potential Index")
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
        # Estimate average daily solar radiation based on index
        # Index of 100 ≈ 5.5 kWh/m²/day (excellent location)
        # Index of 0 ≈ 2.0 kWh/m²/day (poor location)
        avg_daily_radiation_kwh_m2 = 2.0 + (solar_potential_index / 100) * 3.5

        # Annual radiation (kWh/m²/year)
        annual_radiation_kwh_m2 = avg_daily_radiation_kwh_m2 * 365

        # Energy production with panel efficiency and system losses
        annual_production_kwh = (
            annual_radiation_kwh_m2 *
            panel_area_m2 *
            self.PANEL_EFFICIENCY *
            self.SYSTEM_LOSSES
        )

        # Cost estimates (typical residential electricity)
        electricity_price_eur_kwh = 0.30  # €0.30/kWh (EU average)
        annual_value_eur = annual_production_kwh * electricity_price_eur_kwh

        # CO2 savings (EU grid average: 0.3 kg CO2/kWh)
        co2_savings_kg = annual_production_kwh * 0.3

        return {
            "panel_area_m2": panel_area_m2,
            "solar_potential_index": solar_potential_index,
            "avg_daily_radiation_kwh_m2": round(avg_daily_radiation_kwh_m2, 2),
            "annual_radiation_kwh_m2": round(annual_radiation_kwh_m2, 1),
            "annual_production_kwh": round(annual_production_kwh, 1),
            "daily_production_kwh": round(annual_production_kwh / 365, 2),
            "monthly_production_kwh": round(annual_production_kwh / 12, 1),
            "annual_value_eur": round(annual_value_eur, 2),
            "monthly_value_eur": round(annual_value_eur / 12, 2),
            "co2_savings_kg_year": round(co2_savings_kg, 1),
            "assumptions": {
                "panel_efficiency": f"{self.PANEL_EFFICIENCY*100:.0f}%",
                "system_efficiency": f"{self.SYSTEM_LOSSES*100:.0f}%",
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
        bbox: Tuple[float, float, float, float],
        include_basemap: bool = True,
        use_local_scale: bool = False
    ) -> bytes:
        """Generate heat map as PNG"""

        fig, ax = plt.subplots(figsize=(14, 12), dpi=150)

        cmap = self.create_colormap()
        cmap.set_bad(color='lightgray', alpha=0.3)

        extent = [bbox[0], bbox[2], bbox[1], bbox[3]]

        # Add basemap FIRST (if requested)
        if include_basemap:
            try:
                print("  Adding OpenStreetMap basemap...")
                from contextily import add_basemap, providers
                add_basemap(
                    ax,
                    crs='EPSG:4326',
                    source=providers.OpenStreetMap.Mapnik,
                    attribution=False,
                    zoom='auto'
                )
            except Exception as e:
                print(f"  Warning: Could not add basemap: {e}")

        # Determine color scale
        valid_data = solar_potential_grid[~np.isnan(solar_potential_grid)]

        if use_local_scale and len(valid_data) > 0:
            vmin = float(np.percentile(valid_data, 2))
            vmax = float(np.percentile(valid_data, 98))
            scale_type = f"Local Scale: {vmin:.1f}-{vmax:.1f}"
            print(f"  Using local scale: {vmin:.1f} - {vmax:.1f}")
        else:
            vmin, vmax = 0, 100
            scale_type = "Absolute Scale: 0-100"

        # Plot heat map
        im = ax.imshow(
            solar_potential_grid,
            extent=extent,
            origin='upper',
            cmap=cmap,
            vmin=vmin,
            vmax=vmax,
            alpha=0.65,
            interpolation='bilinear',
            zorder=2
        )

        # 🔧 FIX: Force axis limits to geographic coordinates
        ax.set_xlim(bbox[0], bbox[2])
        ax.set_ylim(bbox[1], bbox[3])

        # Add colorbar
        cbar = plt.colorbar(im, ax=ax, fraction=0.046, pad=0.04, shrink=0.8)
        cbar.set_label('Solar Potential Index', rotation=270, labelpad=25, fontsize=13, weight='bold')

        # Add reference lines (only for absolute scale)
        if not use_local_scale:
            reference_lines = [(75, 'Excellent'), (60, 'Good'), (45, 'Moderate'), (25, 'Limited')]

            for y_val, label in reference_lines:
                cbar.ax.axhline(y=y_val, color='white', linestyle='--', linewidth=1, alpha=0.8)

            cbar.ax.text(1.8, 87.5, 'Excellent\n~180 kWh/m²/yr',
                        fontsize=9, color='white', weight='bold', va='center')
            cbar.ax.text(1.8, 67.5, 'Good\n~160 kWh/m²/yr',
                        fontsize=9, color='white', weight='bold', va='center')
            cbar.ax.text(1.8, 52.5, 'Moderate\n~140 kWh/m²/yr',
                        fontsize=9, color='white', va='center')
            cbar.ax.text(1.8, 32.5, 'Limited\n~110 kWh/m²/yr',
                        fontsize=9, color='white', va='center')
        else:
            # For local scale, add quartile markers
            q1 = np.percentile(valid_data, 25)
            q2 = np.percentile(valid_data, 50)
            q3 = np.percentile(valid_data, 75)

            for q_val in [q1, q2, q3]:
                cbar.ax.axhline(y=q_val, color='white', linestyle='--', linewidth=1, alpha=0.8)

            cbar.ax.text(1.8, q3, 'Top 25%', fontsize=9, color='white', weight='bold', va='center')
            cbar.ax.text(1.8, q2, 'Median', fontsize=9, color='white', weight='bold', va='center')
            cbar.ax.text(1.8, q1, 'Bottom 25%', fontsize=9, color='white', va='center')

        # Set axis labels
        ax.set_xlabel('Longitude', fontsize=12, weight='bold')
        ax.set_ylabel('Latitude', fontsize=12, weight='bold')

        # Calculate data coverage
        valid_pct = (np.sum(~np.isnan(solar_potential_grid)) / solar_potential_grid.size) * 100

        # Get mean value for title
        mean_potential = np.mean(valid_data) if len(valid_data) > 0 else 0

        # Estimate energy for title
        energy = self.estimate_energy_production(mean_potential)

        # Create informative title
        title_text = (
            f'Solar Energy Production Potential Heat Map\n'
            f'Estimated Annual Output: {energy["annual_production_kwh"]:.0f} kWh per m² of solar panels '
            f'(≈ €{energy["annual_value_eur"]:.0f}/year)\n'
            f'{scale_type} | Data Coverage: {valid_pct:.1f}% | Sentinel-2'
        )

        ax.set_title(title_text, fontsize=13, weight='bold', pad=20)

        # Add grid for reference
        ax.grid(True, alpha=0.4, linestyle='--', linewidth=0.5, color='white', zorder=3)

        # Format axis tick labels
        ax.tick_params(labelsize=10)

        # Add scale bar
        from math import cos, radians
        lat_center = (bbox[1] + bbox[3]) / 2
        lon_diff = bbox[2] - bbox[0]
        lat_diff = bbox[3] - bbox[1]

        km_per_deg_lon = 111.32 * cos(radians(lat_center))
        km_per_deg_lat = 111.32

        width_km = lon_diff * km_per_deg_lon
        height_km = lat_diff * km_per_deg_lat

        scale_text = f"Area: ~{width_km:.1f} × {height_km:.1f} km"
        ax.text(0.02, 0.02, scale_text,
                transform=ax.transAxes,
                fontsize=10,
                bbox=dict(boxstyle='round', facecolor='white', alpha=0.8),
                verticalalignment='bottom')

        # Add attribution
        if include_basemap:
            attribution_text = "Map: © OpenStreetMap | Data: Copernicus Sentinel-2"
        else:
            attribution_text = "Data: Copernicus Sentinel-2"

        ax.text(0.98, 0.02, attribution_text,
                transform=ax.transAxes,
                fontsize=8,
                ha='right',
                bbox=dict(boxstyle='round', facecolor='white', alpha=0.7),
                verticalalignment='bottom')

        plt.tight_layout()

        buf = io.BytesIO()
        plt.savefig(buf, format='png', bbox_inches='tight', dpi=150, facecolor='white')
        plt.close(fig)
        buf.seek(0)

        return buf.read()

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
                description='Solar Potential Index (0-100) - Sentinel-2 Based',
                units='index',
                data_source='Sentinel-2 L2A (SCL + NIR bands)'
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
            "mean": float(np.mean(valid_data)),
            "max": float(np.max(valid_data)),
            "min": float(np.min(valid_data)),
            "std": float(np.std(valid_data)),
            "median": float(np.median(valid_data)),
            "valid_pixels": int(total_valid),
            "total_pixels": int(solar_potential_grid.size),
            "coverage_percent": float((total_valid / solar_potential_grid.size) * 100),
            "area_distribution": {
                "excellent_percent": float(np.sum(valid_data >= 75) / total_valid * 100),
                "good_percent": float(np.sum((valid_data >= 60) & (valid_data < 75)) / total_valid * 100),
                "moderate_percent": float(np.sum((valid_data >= 45) & (valid_data < 60)) / total_valid * 100),
                "limited_percent": float(np.sum(valid_data < 45) / total_valid * 100)
            }
        }

    def generate_recommendation(self, stats: dict, mean_daily_kwh_m2: float) -> str:
        """Generate recommendation based on stats + physical irradiation."""
        if stats["mean"] is None:
            return "Insufficient data - no valid observations in this area/time period"

        mean_index = stats["mean"]
        coverage = stats["coverage_percent"]

        # Energy estimate from real irradiation
        energy = self.estimate_energy_production(mean_daily_kwh_m2, panel_area_m2=1.0)

        recommendation = (
            f"Mean irradiation: {mean_daily_kwh_m2:.2f} kWh/m²/day. "
            f"Estimated annual production: {energy['annual_production_kwh']:.1f} kWh per m² of solar panels "
            f"(~€{energy['annual_value_eur']:.0f}/year at €0.30/kWh). "
        )

        # Keep your index-based qualitative label
        if mean_index >= 75:
            recommendation += "Excellent location for solar installation."
        elif mean_index >= 60:
            recommendation += "Good location for solar installation."
        elif mean_index >= 45:
            recommendation += "Moderate location - feasible with proper planning."
        else:
            recommendation += "Below-average location - consider other factors before installing."

        # Confidence note
        if coverage < 30:
            recommendation += f" (Low confidence: only {coverage:.0f}% data coverage)"
        elif coverage < 60:
            recommendation += f" (Moderate confidence: {coverage:.0f}% data coverage)"

        return recommendation


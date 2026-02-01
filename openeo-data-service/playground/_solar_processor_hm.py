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

    def __init__(self, connection: openeo.Connection):
        """Initialize processor with existing connection"""
        self.connection = connection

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

    def get_solar_radiation_grid(
        self,
        bbox: Tuple[float, float, float, float],
        start_date: str,
        end_date: str,
        resolution: int = 1000
    ) -> Tuple[np.ndarray, Dict]:
        """
        Estimate solar radiation using Sentinel-2 reflectance

        Returns:
            tuple: (data array, quality metrics dict)
        """
        datacube = self.connection.load_collection(
            "SENTINEL2_L2A",
            spatial_extent={
                "west": bbox[0],
                "south": bbox[1],
                "east": bbox[2],
                "north": bbox[3],
                "crs": "EPSG:4326"
            },
            temporal_extent=[start_date, end_date],
            bands=["B08", "SCL"]
        )

        # Get NIR band
        nir = datacube.band("B08")
        scl = datacube.band("SCL")

        # Create cloud-free mask (SCL values 4, 5, 6 are clear)
        # 4 = vegetation, 5 = not vegetated, 6 = water
        def is_clear_pixel(x):
            from openeo.processes import eq, or_
            veg = eq(x, 4)
            bare = eq(x, 5)
            water = eq(x, 6)
            return or_(or_(veg, bare), water)

        clear_mask = scl.apply(is_clear_pixel)

        # Apply mask and calculate mean
        nir_clear = nir.mask(clear_mask)
        temporal_mean = nir_clear.mean_time()

        # Save result format
        result_cube = temporal_mean.save_result(format="GTiff")

        # Download to temporary file
        with tempfile.NamedTemporaryFile(suffix='.tif', delete=False) as tmp:
            result_cube.download(tmp.name)

            # Read with rasterio
            with rasterio.open(tmp.name) as src:
                arr = src.read(1).astype(float)
                # Replace nodata values with NaN
                if src.nodata is not None:
                    arr[arr == src.nodata] = np.nan

        # Clean up temp file
        Path(tmp.name).unlink()

        # Analyze quality
        quality = self._analyze_data_quality(arr, "NIR Reflectance")

        if arr is not None and quality["valid_pixels"] > 0:
            # Convert reflectance to W/m² proxy (only for valid pixels)
            # Typical NIR reflectance: 0.2-0.5 for vegetation
            # Scale to approximate solar radiation: 200-800 W/m²
            arr_normalized = arr * 1200  # Scale reflectance to radiation range
            arr_normalized = np.clip(arr_normalized, 100, 900)
            return arr_normalized, quality

        return arr, quality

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
        s2_cube = self.connection.load_collection(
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
                # Replace nodata values with NaN
                if src.nodata is not None:
                    arr[arr == src.nodata] = np.nan

        # Clean up
        Path(tmp.name).unlink()

        # Clip to valid percentage range (0-100)
        arr = np.clip(arr, 0, 100)

        # Analyze quality
        quality = self._analyze_data_quality(arr, "Clear Sky Percentage")

        return arr, quality

    def calculate_solar_potential_index(
        self,
        radiation_proxy: np.ndarray,
        clear_sky_grid: np.ndarray
    ) -> Tuple[np.ndarray, Dict]:
        """
        Calculate solar potential index (0-100 scale)

        Returns:
            tuple: (solar potential array, quality metrics dict)
        """
        # Create combined valid mask
        valid_mask = ~np.isnan(radiation_proxy) & ~np.isnan(clear_sky_grid)

        # Initialize output with NaN
        solar_potential = np.full_like(radiation_proxy, np.nan)

        if np.sum(valid_mask) > 0:
            # Normalize radiation proxy to 0-1 (100-900 W/m² range)
            radiation_norm = np.zeros_like(radiation_proxy)
            radiation_norm[valid_mask] = np.clip(
                (radiation_proxy[valid_mask] - 100) / 800, 0, 1
            )

            # Normalize clear sky (0-100% -> 0-1)
            clear_sky_norm = np.zeros_like(clear_sky_grid)
            clear_sky_norm[valid_mask] = np.clip(
                clear_sky_grid[valid_mask] / 100.0, 0, 1
            )

            # Weighted combination (favor clear sky as it's more reliable)
            solar_potential[valid_mask] = (
                radiation_norm[valid_mask] * 0.4 +
                clear_sky_norm[valid_mask] * 0.6
            ) * 100

        # Analyze quality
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

    def generate_recommendation(self, stats: dict) -> str:
        """Generate recommendation based on stats"""
        if stats["mean"] is None:
            return "Insufficient data - no valid observations in this area/time period"

        mean_index = stats["mean"]
        coverage = stats["coverage_percent"]

        # Get energy estimate
        energy = self.estimate_energy_production(mean_index, panel_area_m2=1.0)

        # Build recommendation
        recommendation = (
            f"Estimated annual production: {energy['annual_production_kwh']:.1f} kWh per m² of solar panels "
            f"(~€{energy['annual_value_eur']:.0f}/year at €0.30/kWh). "
        )

        if mean_index >= 75:
            recommendation += "Excellent location for solar installation."
        elif mean_index >= 60:
            recommendation += "Good location for solar installation."
        elif mean_index >= 45:
            recommendation += "Moderate location - feasible with proper planning."
        else:
            recommendation += "Below-average location - consider other factors before installing."

        # Add confidence note
        if coverage < 30:
            recommendation += f" (Low confidence: only {coverage:.0f}% data coverage)"
        elif coverage < 60:
            recommendation += f" (Moderate confidence: {coverage:.0f}% data coverage)"

        return recommendation

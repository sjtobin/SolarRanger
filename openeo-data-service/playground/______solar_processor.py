"""
Solar data processing using only Sentinel-2 L2A
With proper NaN handling and data quality reporting
"""

import numpy as np
import matplotlib.pyplot as plt
from matplotlib.colors import LinearSegmentedColormap
import rasterio
from rasterio.transform import from_bounds
import contextily as ctx
import io
from pathlib import Path
from typing import Tuple, Optional, Dict
import openeo
import tempfile


class SolarDataProcessor:
    """Process solar potential using Sentinel-2 data only"""
    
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
        """
        Analyze data quality and return statistics
        
        Returns:
            dict with quality metrics
        """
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
        def is_clear_pixel(x):
            from openeo.processes import eq, or_
            return or_(or_(eq(x, 4), eq(x, 5)), eq(x, 6))
        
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
            arr_normalized = arr * 1000
            arr_normalized = np.clip(arr_normalized, 200, 900)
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
            tuple: (clear sky percentage array, quality metrics dict)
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
        
        # Define cloud detection function
        def is_cloud_pixel(x):
            from openeo.processes import eq, or_
            c1 = eq(x, 3)   # shadow
            c2 = eq(x, 8)   # medium
            c3 = eq(x, 9)   # high
            c4 = eq(x, 10)  # cirrus
            return or_(or_(or_(c1, c2), c3), c4)
        
        is_cloud = s2_cube.apply(is_cloud_pixel)
        
        # Invert to get clear pixels
        def invert(x):
            from openeo.processes import not_
            return not_(x)
        
        is_clear = is_cloud.apply(invert)
        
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
            # Normalize radiation proxy to 0-1 (only valid pixels)
            radiation_norm = np.zeros_like(radiation_proxy)
            radiation_norm[valid_mask] = np.clip(
                (radiation_proxy[valid_mask] - 200) / 700, 0, 1
            )
            
            # Normalize clear sky (0-100% -> 0-1)
            clear_sky_norm = np.zeros_like(clear_sky_grid)
            clear_sky_norm[valid_mask] = np.clip(
                clear_sky_grid[valid_mask] / 100.0, 0, 1
            )
            
            # Weighted combination (only for valid pixels)
            solar_potential[valid_mask] = (
                radiation_norm[valid_mask] * 0.4 + 
                clear_sky_norm[valid_mask] * 0.6
            ) * 100
        
        # Analyze quality
        quality = self._analyze_data_quality(solar_potential, "Solar Potential Index")
        
        return solar_potential, quality
    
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
        include_basemap: bool = True
    ) -> bytes:
        """Generate heat map as PNG (NaN values shown as transparent)"""
        fig, ax = plt.subplots(figsize=(12, 10), dpi=150)
        
        cmap = self.create_colormap()
        cmap.set_bad(color='white', alpha=0)  # NaN = transparent
        
        extent = [bbox[0], bbox[2], bbox[1], bbox[3]]
        
        im = ax.imshow(
            solar_potential_grid,
            extent=extent,
            origin='upper',
            cmap=cmap,
            vmin=0,
            vmax=100,
            alpha=0.7 if include_basemap else 1.0,
            interpolation='bilinear'
        )
        
        if include_basemap:
            try:
                ctx.add_basemap(
                    ax,
                    crs='EPSG:4326',
                    source=ctx.providers.OpenStreetMap.Mapnik,
                    attribution=False
                )
            except Exception as e:
                print(f"Warning: Could not add basemap: {e}")
        
        # Colorbar
        cbar = plt.colorbar(im, ax=ax, fraction=0.046, pad=0.04)
        cbar.set_label('Solar Potential Index', rotation=270, labelpad=20, fontsize=12)
        
        # Reference lines
        for y_val in [75, 60, 45]:
            cbar.ax.axhline(y=y_val, color='white', linestyle='--', linewidth=0.8, alpha=0.7)
        
        # Labels
        cbar.ax.text(1.5, 87.5, 'Excellent', fontsize=9, color='white', weight='bold')
        cbar.ax.text(1.5, 67.5, 'Good', fontsize=9, color='white', weight='bold')
        cbar.ax.text(1.5, 52.5, 'Moderate', fontsize=9, color='white')
        cbar.ax.text(1.5, 22.5, 'Limited', fontsize=9, color='white')
        
        ax.set_xlabel('Longitude', fontsize=10)
        ax.set_ylabel('Latitude', fontsize=10)
        
        # Add data coverage info
        valid_pct = (np.sum(~np.isnan(solar_potential_grid)) / solar_potential_grid.size) * 100
        ax.set_title(
            f'Solar Power Potential Heat Map\n'
            f'(Based on Sentinel-2 | Data Coverage: {valid_pct:.1f}%)', 
            fontsize=14, weight='bold', pad=15
        )
        ax.grid(True, alpha=0.3, linestyle='--', linewidth=0.5)
        
        plt.tight_layout()
        
        buf = io.BytesIO()
        plt.savefig(buf, format='png', bbox_inches='tight', dpi=150)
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
        
        # Adjust confidence based on coverage
        if coverage < 10:
            confidence = "very low confidence due to limited data coverage"
        elif coverage < 30:
            confidence = "low confidence due to limited data coverage"
        elif coverage < 60:
            confidence = "moderate confidence"
        else:
            confidence = "high confidence"
        
        if mean_index >= 75:
            base = "Excellent solar potential - highly suitable for solar installation"
        elif mean_index >= 60:
            base = "Good solar potential - suitable for solar installation"
        elif mean_index >= 45:
            base = "Moderate solar potential - feasible with careful planning"
        else:
            base = "Limited solar potential - additional analysis recommended"
        
        return f"{base} ({confidence}, {coverage:.1f}% data coverage)"

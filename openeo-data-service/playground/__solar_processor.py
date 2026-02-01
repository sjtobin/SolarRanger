"""
Solar data processing using only Sentinel-2 L2A
Most reliable collection on Copernicus Dataspace
"""

import numpy as np
import matplotlib.pyplot as plt
from matplotlib.colors import LinearSegmentedColormap
import rasterio
from rasterio.transform import from_bounds
import contextily as ctx
import io
from pathlib import Path
from typing import Tuple, Optional
import openeo


class SolarDataProcessor:
    """
    Process solar potential using Sentinel-2 data only:
    - Cloud coverage (primary metric)
    - Surface reflectance in visible/NIR bands (secondary metric)
    """
    
    SOLAR_POTENTIAL_SCALE = {
        'excellent': (75, 100),
        'good': (60, 75),
        'moderate': (45, 60),
        'limited': (0, 45)
    }
    
    def __init__(self, connection: openeo.Connection):
        """Initialize processor with existing connection"""
        self.connection = connection
    
    def get_solar_radiation_grid(
        self, 
        bbox: Tuple[float, float, float, float],
        start_date: str, 
        end_date: str,
        resolution: int = 1000
    ) -> np.ndarray:
        """
        Estimate solar radiation using Sentinel-2 reflectance
        
        Uses NIR band (B08) as proxy - clear skies have higher reflectance
        
        Args:
            bbox: (west, south, east, north) in WGS84
            start_date: ISO format date (YYYY-MM-DD)
            end_date: ISO format date (YYYY-MM-DD)
            resolution: Spatial resolution in meters (ignored, S2 is 10m)
            
        Returns:
            2D numpy array normalized to 0-1000 W/m² equivalent scale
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
            bands=["B08", "SCL"]  # NIR + Scene Classification
        )
        
        # Get NIR band
        nir = datacube.band("B08")
        
        # Get cloud-free observations only
        scl = datacube.band("SCL")
        # Keep only clear pixels (SCL = 4: vegetation, 5: not-vegetated, 6: water)
        clear_mask = scl.apply(lambda x: (x == 4) | (x == 5) | (x == 6))
        
        # Apply mask and calculate mean
        nir_clear = nir.mask(clear_mask)
        temporal_mean = nir_clear.mean_time()
        
        result = temporal_mean.execute()
        arr = np.array(result) if result is not None else None
        
        if arr is not None:
            # Convert reflectance (0-1 typically, but can exceed) to W/m² proxy
            # Higher reflectance in clear conditions indicates more incident radiation
            # Scale: typical clear-sky reflectance 0.3-0.5 -> 400-700 W/m²
            arr_normalized = arr * 1000  # Simple scaling
            arr_normalized = np.clip(arr_normalized, 200, 900)  # Reasonable solar range
            
            return arr_normalized
        
        return None
    
    def get_cloud_coverage_grid(
        self,
        bbox: Tuple[float, float, float, float],
        start_date: str,
        end_date: str,
        resolution: int = 1000
    ) -> np.ndarray:
        """
        Fetch cloud coverage data from Sentinel-2
        
        Args:
            bbox: (west, south, east, north) in WGS84
            start_date: ISO format date (YYYY-MM-DD)
            end_date: ISO format date (YYYY-MM-DD)
            resolution: Spatial resolution in meters
            
        Returns:
            2D numpy array of clear sky percentages (0-100)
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
            bands=["SCL"]  # Scene Classification Layer
        )
        
        # Cloud and cloud shadow pixels:
        # 3 = cloud shadows, 8 = cloud medium prob, 9 = cloud high prob, 10 = thin cirrus
        is_clear = s2_cube.apply(lambda x: (x != 3) & (x != 8) & (x != 9) & (x != 10))
        clear_percentage = is_clear.mean_time() * 100
        
        result = clear_percentage.execute()
        arr = np.array(result) if result is not None else None
        
        return arr
    
    def calculate_solar_potential_index(
        self,
        radiation_proxy: np.ndarray,
        clear_sky_grid: np.ndarray
    ) -> np.ndarray:
        """
        Calculate solar potential index (0-100 scale)
        
        Formula: 40% radiation proxy + 60% clear sky (clear sky more reliable)
        
        Args:
            radiation_proxy: Reflectance-derived radiation proxy (200-900 W/m² scale)
            clear_sky_grid: Clear sky percentages (0-100)
            
        Returns:
            Solar potential index (0-100)
        """
        # Normalize radiation proxy to 0-1
        # Assume range 200-900 W/m²
        radiation_norm = np.clip((radiation_proxy - 200) / 700, 0, 1)
        
        # Normalize clear sky (0-100% -> 0-1)
        clear_sky_norm = np.clip(clear_sky_grid / 100.0, 0, 1)
        
        # Weighted combination (favor clear sky as it's more reliable)
        solar_potential = (radiation_norm * 0.4 + clear_sky_norm * 0.6) * 100
        
        return solar_potential
    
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
        """Generate heat map as PNG"""
        fig, ax = plt.subplots(figsize=(12, 10), dpi=150)
        
        cmap = self.create_colormap()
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
        ax.set_title('Solar Power Potential Heat Map\n(Based on Sentinel-2 Cloud Coverage & Reflectance)', 
                     fontsize=14, weight='bold', pad=15)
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
        """Generate GeoTIFF file"""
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
            dtype=solar_potential_grid.dtype,
            crs='EPSG:4326',
            transform=transform,
            compress='lzw'
        ) as dst:
            dst.write(solar_potential_grid, 1)
            dst.update_tags(
                description='Solar Potential Index (0-100) - Sentinel-2 Based',
                units='index',
                data_source='Sentinel-2 L2A (SCL + NIR bands)'
            )
        
        return output_path
    
    def get_statistics(self, solar_potential_grid: np.ndarray) -> dict:
        """Calculate statistics"""
        total_pixels = solar_potential_grid.size
        
        return {
            "mean": float(np.mean(solar_potential_grid)),
            "max": float(np.max(solar_potential_grid)),
            "min": float(np.min(solar_potential_grid)),
            "std": float(np.std(solar_potential_grid)),
            "area_distribution": {
                "excellent_percent": float(np.sum(solar_potential_grid >= 75) / total_pixels * 100),
                "good_percent": float(np.sum((solar_potential_grid >= 60) & (solar_potential_grid < 75)) / total_pixels * 100),
                "moderate_percent": float(np.sum((solar_potential_grid >= 45) & (solar_potential_grid < 60)) / total_pixels * 100),
                "limited_percent": float(np.sum(solar_potential_grid < 45) / total_pixels * 100)
            }
        }
    
    def generate_recommendation(self, mean_index: float) -> str:
        """Generate recommendation"""
        if mean_index >= 75:
            return "Excellent solar potential - highly suitable for solar installation"
        elif mean_index >= 60:
            return "Good solar potential - suitable for solar installation"
        elif mean_index >= 45:
            return "Moderate solar potential - feasible with careful planning"
        else:
            return "Limited solar potential - additional analysis recommended"

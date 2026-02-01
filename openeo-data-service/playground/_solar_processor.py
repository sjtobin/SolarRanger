"""
Solar data processing logic using available Copernicus collections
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
    Process solar potential using available Copernicus data:
    - Land Surface Temperature (Sentinel-3 SLSTR) as solar radiation proxy
    - Cloud coverage (Sentinel-2 L2A) for clear sky analysis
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
        Fetch land surface temperature as proxy for solar radiation
        
        Uses SENTINEL3_SLSTR_L2_LST - higher LST correlates with solar exposure
        
        Args:
            bbox: (west, south, east, north) in WGS84
            start_date: ISO format date (YYYY-MM-DD)
            end_date: ISO format date (YYYY-MM-DD)
            resolution: Spatial resolution in meters
            
        Returns:
            2D numpy array normalized to 0-1000 W/m² equivalent scale
        """
        datacube = self.connection.load_collection(
            "SENTINEL3_SLSTR_L2_LST",
            spatial_extent={
                "west": bbox[0],
                "south": bbox[1],
                "east": bbox[2],
                "north": bbox[3],
                "crs": "EPSG:4326"
            },
            temporal_extent=[start_date, end_date],
            bands=["LST"]  # Land Surface Temperature
        )
        
        # Calculate temporal mean
        temporal_mean = datacube.mean_time()
        result = temporal_mean.execute()
        
        arr = np.array(result) if result is not None else None
        
        if arr is not None:
            # Convert LST (Kelvin, typically 280-320K) to solar radiation proxy
            # Higher temperature = more solar exposure
            # Normalize to 0-1000 W/m² equivalent scale
            
            # Typical LST range: 280K (cold) to 320K (hot)
            # Map to solar radiation: 280K -> 200 W/m², 320K -> 800 W/m²
            arr_normalized = ((arr - 280) / 40) * 600 + 200
            arr_normalized = np.clip(arr_normalized, 0, 1000)
            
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
        
        # Cloud pixels: SCL values 8 (cloud medium probability), 
        # 9 (cloud high probability), 10 (thin cirrus)
        is_cloud = s2_cube.apply(lambda x: (x == 8) | (x == 9) | (x == 10))
        cloud_percentage = is_cloud.mean_time() * 100
        
        result = cloud_percentage.execute()
        
        # Return clear sky percentage (inverse of cloud coverage)
        arr = np.array(result) if result is not None else None
        return 100 - arr if arr is not None else None
    
    def calculate_solar_potential_index(
        self,
        radiation_proxy: np.ndarray,
        clear_sky_grid: np.ndarray
    ) -> np.ndarray:
        """
        Calculate solar potential index (0-100 scale)
        
        Formula: 60% radiation proxy weight + 40% clear sky weight
        
        Args:
            radiation_proxy: LST-derived solar radiation proxy (0-1000 W/m² scale)
            clear_sky_grid: Clear sky percentages (0-100)
            
        Returns:
            Solar potential index (0-100)
        """
        # Normalize radiation proxy (0-1000 W/m² -> 0-1)
        radiation_norm = np.clip(radiation_proxy / 1000.0, 0, 1)
        
        # Normalize clear sky (0-100% -> 0-1)
        clear_sky_norm = np.clip(clear_sky_grid / 100.0, 0, 1)
        
        # Weighted combination
        solar_potential = (radiation_norm * 0.6 + clear_sky_norm * 0.4) * 100
        
        return solar_potential
    
    def create_colormap(self):
        """
        Create fixed colormap for solar potential
        Blue (poor) -> Green -> Yellow -> Orange -> Red (excellent)
        """
        colors = [
            '#2166ac',  # 0-25: Dark blue (very poor)
            '#4393c3',  # 25-40: Light blue (poor)
            '#92c5de',  # 40-50: Very light blue (below moderate)
            '#d1e5f0',  # 50-55: Almost white (moderate low)
            '#fddbc7',  # 55-60: Light orange (moderate high)
            '#f4a582',  # 60-70: Orange (good)
            '#d6604d',  # 70-80: Dark orange (very good)
            '#b2182b',  # 80-90: Red (excellent)
            '#67001f'   # 90-100: Dark red (outstanding)
        ]
        
        cmap = LinearSegmentedColormap.from_list('solar_potential', colors, N=100)
        return cmap
    
    def generate_heatmap_png(
        self,
        solar_potential_grid: np.ndarray,
        bbox: Tuple[float, float, float, float],
        include_basemap: bool = True
    ) -> bytes:
        """Generate heat map as PNG with optional OpenStreetMap basemap"""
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
        cbar.ax.axhline(y=75, color='white', linestyle='--', linewidth=0.8, alpha=0.7)
        cbar.ax.axhline(y=60, color='white', linestyle='--', linewidth=0.8, alpha=0.7)
        cbar.ax.axhline(y=45, color='white', linestyle='--', linewidth=0.8, alpha=0.7)
        
        # Labels
        cbar.ax.text(1.5, 87.5, 'Excellent', fontsize=9, color='white', weight='bold')
        cbar.ax.text(1.5, 67.5, 'Good', fontsize=9, color='white', weight='bold')
        cbar.ax.text(1.5, 52.5, 'Moderate', fontsize=9, color='white')
        cbar.ax.text(1.5, 22.5, 'Limited', fontsize=9, color='white')
        
        ax.set_xlabel('Longitude', fontsize=10)
        ax.set_ylabel('Latitude', fontsize=10)
        ax.set_title('Solar Power Potential Heat Map\n(Based on Land Surface Temperature & Cloud Coverage)', 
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
        """Generate GeoTIFF file for GIS applications"""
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
                description='Solar Potential Index (0-100) - Based on LST and Cloud Coverage',
                units='index',
                data_source='Sentinel-3 SLSTR LST + Sentinel-2 L2A SCL'
            )
        
        return output_path
    
    def get_statistics(self, solar_potential_grid: np.ndarray) -> dict:
        """Calculate statistics for solar potential grid"""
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
        """Generate human-readable recommendation"""
        if mean_index >= 75:
            return "Excellent solar potential - highly suitable for solar installation"
        elif mean_index >= 60:
            return "Good solar potential - suitable for solar installation"
        elif mean_index >= 45:
            return "Moderate solar potential - feasible with careful planning"
        else:
            return "Limited solar potential - additional analysis recommended"

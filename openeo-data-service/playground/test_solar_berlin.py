"""
Test solar analysis with real Copernicus data
"""

from openeo_connect import connect
from solar_processor import SolarDataProcessor
import numpy as np

def main():
    # SE Berlin
    bbox = (13.30, 52.38, 13.60, 52.55)
    
    # Use summer months for best LST data
    start_date = "2023-06-01"
    end_date = "2023-08-31"
    
    print("Connecting to OpenEO...")
    con = connect()
    print(f"✓ Connected to: {con.root_url}")
    
    # Initialize processor
    processor = SolarDataProcessor(con)
    print("✓ Processor initialized\n")
    
    # Fetch LST data (solar radiation proxy)
    print(f"Fetching Land Surface Temperature for {bbox}...")
    print(f"  Date range: {start_date} to {end_date}")
    try:
        radiation_proxy = processor.get_solar_radiation_grid(bbox, start_date, end_date)
        if radiation_proxy is not None:
            print(f"✓ LST grid shape: {radiation_proxy.shape}")
            print(f"  Solar radiation proxy (W/m² equivalent):")
            print(f"    Min:  {radiation_proxy.min():.2f}")
            print(f"    Mean: {radiation_proxy.mean():.2f}")
            print(f"    Max:  {radiation_proxy.max():.2f}")
        else:
            print("✗ Failed to fetch LST data")
            return
    except Exception as e:
        print(f"✗ Error fetching LST: {e}")
        return
    
    # Fetch cloud coverage
    print(f"\nFetching cloud coverage for {bbox}...")
    try:
        clear_sky = processor.get_cloud_coverage_grid(bbox, start_date, end_date)
        if clear_sky is not None:
            print(f"✓ Cloud grid shape: {clear_sky.shape}")
            print(f"  Clear sky percentage:")
            print(f"    Min:  {clear_sky.min():.2f}%")
            print(f"    Mean: {clear_sky.mean():.2f}%")
            print(f"    Max:  {clear_sky.max():.2f}%")
        else:
            print("✗ Failed to fetch cloud data")
            return
    except Exception as e:
        print(f"✗ Error fetching cloud data: {e}")
        return
    
    # Calculate solar potential
    print(f"\nCalculating solar potential index...")
    potential = processor.calculate_solar_potential_index(radiation_proxy, clear_sky)
    
    stats = processor.get_statistics(potential)
    
    print(f"✓ Solar Potential Index:")
    print(f"    Mean: {stats['mean']:.2f}")
    print(f"    Max:  {stats['max']:.2f}")
    print(f"    Min:  {stats['min']:.2f}")
    print(f"    Std:  {stats['std']:.2f}")
    
    print(f"\n  Area Distribution:")
    print(f"    Excellent (75-100): {stats['area_distribution']['excellent_percent']:.2f}%")
    print(f"    Good (60-75):       {stats['area_distribution']['good_percent']:.2f}%")
    print(f"    Moderate (45-60):   {stats['area_distribution']['moderate_percent']:.2f}%")
    print(f"    Limited (0-45):     {stats['area_distribution']['limited_percent']:.2f}%")
    
    print(f"\n📊 Recommendation: {processor.generate_recommendation(stats['mean'])}")

if __name__ == "__main__":
    main()

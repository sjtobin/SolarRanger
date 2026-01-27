"""
Simplified test using only Sentinel-2 cloud coverage
"""

from openeo_connect import connect
from solar_processor import SolarDataProcessor

def main():
    # SE Berlin
    bbox = (13.30, 52.38, 13.60, 52.55)
    
    # Shorter time range for faster testing
    start_date = "2023-07-01"
    end_date = "2023-07-31"
    
    print("Connecting to OpenEO...")
    con = connect()
    print(f"✓ Connected to: {con.root_url}\n")
    
    processor = SolarDataProcessor(con)
    
    # Test 1: Just cloud coverage (most reliable)
    print("="*60)
    print("TEST 1: Cloud Coverage Analysis")
    print("="*60)
    try:
        print(f"Fetching cloud coverage for {bbox}...")
        print(f"  Date: {start_date} to {end_date}")
        
        clear_sky = processor.get_cloud_coverage_grid(bbox, start_date, end_date)
        
        if clear_sky is not None:
            print(f"✓ Success!")
            print(f"  Grid shape: {clear_sky.shape}")
            print(f"  Clear sky %: min={clear_sky.min():.1f}, mean={clear_sky.mean():.1f}, max={clear_sky.max():.1f}")
        else:
            print("✗ No data returned")
            return
            
    except Exception as e:
        print(f"✗ Error: {e}")
        return
    
    # Test 2: Reflectance proxy
    print("\n" + "="*60)
    print("TEST 2: Surface Reflectance (Solar Proxy)")
    print("="*60)
    try:
        print(f"Fetching NIR reflectance...")
        
        radiation_proxy = processor.get_solar_radiation_grid(bbox, start_date, end_date)
        
        if radiation_proxy is not None:
            print(f"✓ Success!")
            print(f"  Grid shape: {radiation_proxy.shape}")
            print(f"  Radiation proxy (W/m²): min={radiation_proxy.min():.1f}, mean={radiation_proxy.mean():.1f}, max={radiation_proxy.max():.1f}")
        else:
            print("✗ No data returned")
            return
            
    except Exception as e:
        print(f"✗ Error: {e}")
        return
    
    # Test 3: Combined solar potential
    print("\n" + "="*60)
    print("TEST 3: Combined Solar Potential Index")
    print("="*60)
    
    potential = processor.calculate_solar_potential_index(radiation_proxy, clear_sky)
    stats = processor.get_statistics(potential)
    
    print(f"✓ Solar Potential Index calculated")
    print(f"  Mean: {stats['mean']:.2f}")
    print(f"  Range: {stats['min']:.2f} - {stats['max']:.2f}")
    print(f"  Std dev: {stats['std']:.2f}")
    
    print(f"\n  Area Distribution:")
    print(f"    Excellent (75-100): {stats['area_distribution']['excellent_percent']:.1f}%")
    print(f"    Good (60-75):       {stats['area_distribution']['good_percent']:.1f}%")
    print(f"    Moderate (45-60):   {stats['area_distribution']['moderate_percent']:.1f}%")
    print(f"    Limited (0-45):     {stats['area_distribution']['limited_percent']:.1f}%")
    
    print(f"\n📊 {processor.generate_recommendation(stats['mean'])}")
    
    print("\n" + "="*60)
    print("✅ All tests passed!")
    print("="*60)

if __name__ == "__main__":
    main()

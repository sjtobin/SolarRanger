"""
Simplified test with data quality reporting
"""

from openeo_connect import connect
from solar_processor import SolarDataProcessor

def main():
    bbox = (13.30, 52.38, 13.60, 52.55)
    start_date = "2023-07-01"
    end_date = "2023-07-31"
    
    print("Connecting to OpenEO...")
    con = connect()
    print(f"✓ Connected to: {con.root_url}\n")
    
    processor = SolarDataProcessor(con)
    
    # Test 1: Cloud coverage
    print("="*60)
    print("TEST 1: Cloud Coverage Analysis")
    print("="*60)
    try:
        print(f"Fetching cloud coverage for {bbox}...")
        clear_sky, quality = processor.get_cloud_coverage_grid(bbox, start_date, end_date)
        
        print(f"✓ Success!")
        print(f"  Grid shape: {clear_sky.shape}")
        print(f"  Data coverage: {quality['coverage_percent']:.1f}%")
        if quality['mean'] is not None:
            print(f"  Clear sky %: min={quality['min']:.1f}, mean={quality['mean']:.1f}, max={quality['max']:.1f}")
        else:
            print(f"  ⚠ No valid data in this region/time")
            return
            
    except Exception as e:
        print(f"✗ Error: {e}")
        return
    
    # Test 2: Reflectance
    print("\n" + "="*60)
    print("TEST 2: Surface Reflectance (Solar Proxy)")
    print("="*60)
    try:
        print(f"Fetching NIR reflectance...")
        radiation_proxy, quality = processor.get_solar_radiation_grid(bbox, start_date, end_date)
        
        print(f"✓ Success!")
        print(f"  Grid shape: {radiation_proxy.shape}")
        print(f"  Data coverage: {quality['coverage_percent']:.1f}%")
        if quality['mean'] is not None:
            print(f"  Radiation proxy (W/m²): min={quality['min']:.1f}, mean={quality['mean']:.1f}, max={quality['max']:.1f}")
        else:
            print(f"  ⚠ No valid data")
            return
            
    except Exception as e:
        print(f"✗ Error: {e}")
        return
    
    # Test 3: Combined
    print("\n" + "="*60)
    print("TEST 3: Combined Solar Potential Index")
    print("="*60)
    
    potential, quality = processor.calculate_solar_potential_index(radiation_proxy, clear_sky)
    stats = processor.get_statistics(potential)
    
    if stats['mean'] is not None:
        print(f"✓ Solar Potential Index calculated")
        print(f"  Data coverage: {stats['coverage_percent']:.1f}%")
        print(f"  Mean: {stats['mean']:.2f}")
        print(f"  Range: {stats['min']:.2f} - {stats['max']:.2f}")
        print(f"  Median: {stats['median']:.2f}")
        
        print(f"\n  Area Distribution (of valid pixels):")
        print(f"    Excellent (75-100): {stats['area_distribution']['excellent_percent']:.1f}%")
        print(f"    Good (60-75):       {stats['area_distribution']['good_percent']:.1f}%")
        print(f"    Moderate (45-60):   {stats['area_distribution']['moderate_percent']:.1f}%")
        print(f"    Limited (0-45):     {stats['area_distribution']['limited_percent']:.1f}%")
        
        print(f"\n📊 {processor.generate_recommendation(stats)}")
    else:
        print(f"✗ No valid data to calculate solar potential")
    
    print("\n" + "="*60)
    print("✅ All tests completed!")
    print("="*60)

if __name__ == "__main__":
    main()

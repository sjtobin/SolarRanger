"""
Generate and save heat map visualization
"""

from openeo_connect import connect
from solar_processor_hm import SolarDataProcessor
from pathlib import Path

def main():
    # SE Berlin
    bbox = (13.30, 52.38, 13.60, 52.55)
    start_date = "2023-07-01"
    end_date = "2023-07-31"
    
    print("Connecting to OpenEO...")
    con = connect()
    processor = SolarDataProcessor(con)
    
    print("\n" + "="*60)
    print("FETCHING DATA")
    print("="*60)
    
    # Fetch data
    print("\nFetching cloud coverage...")
    clear_sky, quality1 = processor.get_cloud_coverage_grid(bbox, start_date, end_date)
    
    print("\nFetching surface reflectance...")
    radiation, quality2 = processor.get_solar_radiation_grid(bbox, start_date, end_date)
    
    # Calculate solar potential
    print("\nCalculating solar potential...")
    potential, quality3 = processor.calculate_solar_potential_index(radiation, clear_sky)
    
    stats = processor.get_statistics(potential)
    
    print(f"\n✓ Solar Potential Analysis Complete")
    print(f"  Coverage: {stats['coverage_percent']:.1f}%")
    print(f"  Mean index: {stats['mean']:.2f}")
    
    # Get energy estimate
    energy = processor.estimate_energy_production(stats['mean'])
    print(f"  Annual production: {energy['annual_production_kwh']:.1f} kWh/m²")
    
    print("\n" + "="*60)
    print("GENERATING HEAT MAP")
    print("="*60)
    
    # Generate heat map WITH basemap
    print("\nGenerating heat map with OpenStreetMap basemap...")
    heatmap_bytes = processor.generate_heatmap_png(
        potential,
        bbox,
        include_basemap=True
    )
    
    # Save to file
    output_dir = Path("output")
    output_dir.mkdir(exist_ok=True)
    
    output_file = output_dir / f"solar_heatmap_{start_date}_{end_date}.png"
    with open(output_file, 'wb') as f:
        f.write(heatmap_bytes)
    
    print(f"✓ Heat map saved to: {output_file}")
    print(f"  File size: {len(heatmap_bytes) / 1024:.1f} KB")
    
    # Also generate version WITHOUT basemap (cleaner)
    print("\nGenerating clean heat map (no basemap)...")
    heatmap_clean = processor.generate_heatmap_png(
        potential,
        bbox,
        include_basemap=False
    )
    
    output_file_clean = output_dir / f"solar_heatmap_clean_{start_date}_{end_date}.png"
    with open(output_file_clean, 'wb') as f:
        f.write(heatmap_clean)
    
    print(f"✓ Clean heat map saved to: {output_file_clean}")
    
    # Generate GeoTIFF for GIS software
    print("\nGenerating GeoTIFF for GIS...")
    geotiff_file = output_dir / f"solar_potential_{start_date}_{end_date}.tif"
    processor.generate_geotiff(potential, bbox, geotiff_file)
    
    print(f"✓ GeoTIFF saved to: {geotiff_file}")
    
    print("\n" + "="*60)
    print("SUMMARY")
    print("="*60)
    print(f"\n📍 Location: Berlin, Germany")
    print(f"📅 Period: {start_date} to {end_date}")
    print(f"📊 {processor.generate_recommendation(stats)}")
    print(f"\n📁 Output files in: {output_dir.absolute()}")
    print(f"   - {output_file.name} (with map)")
    print(f"   - {output_file_clean.name} (clean)")
    print(f"   - {geotiff_file.name} (GIS)")

if __name__ == "__main__":
    main()

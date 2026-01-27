"""
Generate and save heat map visualization
Now generates both absolute and local scale versions
"""

from openeo_connect import connect_cdse, connect_eo4eu
from solar_processor_hm import SolarDataProcessor
from pathlib import Path
import numpy as np

def main():
    # SE Berlin
    bbox = (13.30, 52.38, 13.60, 52.55)
    start_date = "2023-07-01"
    end_date = "2024-06-30"

    print("Connecting to OpenEO...")
    cdse = connect_cdse()
    eo4eu = connect_eo4eu()
    print("CDSE:", cdse.capabilities().url)
    print("EO4EU:", eo4eu.capabilities().url)
    print("CDSE has SENTINEL2_L2A:", "SENTINEL2_L2A" in cdse.list_collection_ids())
    print("EO4EU has ERA5-Land hourly:", "ECMWF/ERA5_LAND/HOURLY" in eo4eu.list_collection_ids())

    processor = SolarDataProcessor(s2_conn=cdse, era5_conn=eo4eu)

    print("\n" + "="*60)
    print("FETCHING DATA")
    print("="*60)

    # Fetch data
    print("\nFetching cloud coverage...")
    clear_sky, quality1, s2_transform, s2_crs = processor.get_cloud_coverage_grid(bbox, start_date, end_date)

    print("\nFetching irradiation (ERA5-Land SSRD)...")
    radiation, quality2, _, _ = processor.get_solar_radiation_grid(
        bbox, start_date, end_date,
        target_shape=clear_sky.shape,
        target_transform=s2_transform,
        target_crs=s2_crs
    )
    # Calculate solar potential
    print("\nCalculating solar potential...")
    potential, quality3 = processor.calculate_solar_potential_index(radiation, clear_sky)

    stats = processor.get_statistics(potential)

    print(f"\n✓ Solar Potential Analysis Complete")
    print(f"  Coverage: {stats['coverage_percent']:.1f}%")
    print(f"  Mean index: {stats['mean']:.2f}")

    # Get energy estimate
    valid_rad = radiation[~np.isnan(radiation)]
    mean_daily_kwh_m2 = float(valid_rad.mean()) if len(valid_rad) else 0.0

    energy = processor.estimate_energy_production(mean_daily_kwh_m2)
    print(f"  Mean irradiation: {mean_daily_kwh_m2:.2f} kWh/m²/day")
    print(f"  Annual production: {energy['annual_production_kwh']:.1f} kWh/m²")
    # Create output directory
    output_dir = Path("output")
    output_dir.mkdir(exist_ok=True)

    print("\n" + "="*60)
    print("GENERATING HEAT MAPS")
    print("="*60)

    # 1. Absolute scale with basemap
    print("\n1. Generating ABSOLUTE SCALE heat map (0-100) with basemap...")
    heatmap_absolute = processor.generate_heatmap_png(
        potential,
        radiation,
        bbox,
        include_basemap=True,
        use_local_scale=False  # ← Absolute scale
    )

    file_absolute = output_dir / f"solar_heatmap_absolute_{start_date}_{end_date}.png"
    with open(file_absolute, 'wb') as f:
        f.write(heatmap_absolute)

    print(f"   ✓ Saved: {file_absolute.name} ({len(heatmap_absolute)/1024:.1f} KB)")

    # 2. Local scale with basemap (enhanced contrast)
    print("\n2. Generating LOCAL SCALE heat map (enhanced contrast) with basemap...")
    heatmap_local = processor.generate_heatmap_png(
        potential,
        radiation,
        bbox,
        include_basemap=True,
        use_local_scale=True  # ← Local scale
    )

    file_local = output_dir / f"solar_heatmap_local_{start_date}_{end_date}.png"
    with open(file_local, 'wb') as f:
        f.write(heatmap_local)

    print(f"   ✓ Saved: {file_local.name} ({len(heatmap_local)/1024:.1f} KB)")

    # 3. Clean version (no basemap) - absolute scale
    print("\n3. Generating clean heat map (absolute scale, no basemap)...")
    heatmap_clean = processor.generate_heatmap_png(
        potential,
        radiation,
        bbox,
        include_basemap=False,
        use_local_scale=False
    )

    file_clean = output_dir / f"solar_heatmap_clean_{start_date}_{end_date}.png"
    with open(file_clean, 'wb') as f:
        f.write(heatmap_clean)

    print(f"   ✓ Saved: {file_clean.name} ({len(heatmap_clean)/1024:.1f} KB)")

    # 4. GeoTIFF for GIS
    print("\n4. Generating GeoTIFF for GIS...")
    geotiff_file = output_dir / f"solar_potential_{start_date}_{end_date}.tif"
    processor.generate_geotiff(potential, bbox, geotiff_file)

    print(f"   ✓ Saved: {geotiff_file.name}")

    print("\n" + "="*60)
    print("SUMMARY")
    print("="*60)
    print(f"\n📍 Location: Berlin, Germany ({bbox[0]:.2f}, {bbox[1]:.2f}) to ({bbox[2]:.2f}, {bbox[3]:.2f})")
    print(f"📅 Period: {start_date} to {end_date}")
    print(f"📊 {processor.generate_recommendation(stats, mean_daily_kwh_m2)}")
    print(f"\n📁 Output files in: {output_dir.absolute()}")
    print(f"\n   Heat Maps:")
    print(f"   - {file_absolute.name}")
    print(f"     → Absolute scale (0-100) for comparing locations")
    print(f"   - {file_local.name}")
    print(f"     → Local scale (enhanced contrast) for seeing variation within this area")
    print(f"   - {file_clean.name}")
    print(f"     → Clean version (no map overlay)")
    print(f"\n   GIS Data:")
    print(f"   - {geotiff_file.name}")
    print(f"     → Open in QGIS, ArcGIS, etc.")

    print("\n💡 Use Cases:")
    print("   - Absolute scale: Compare Berlin vs other cities")
    print("   - Local scale: Find best spots within Berlin")

if __name__ == "__main__":
    main()

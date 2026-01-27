"""
Generate and save heat map visualization
TRULY parallelized data fetching
"""

from openeo_connect import connect_cdse, connect_eo4eu
from solar_processor_hm import SolarDataProcessor
from pathlib import Path
import numpy as np
import concurrent.futures
import time

def fetch_cloud_coverage(processor, bbox, start_date, end_date):
    """Fetch cloud coverage in separate thread"""
    print("  [Thread 1] Starting cloud coverage fetch...")
    start = time.time()
    try:
        clear_sky, quality1, s2_transform, s2_crs = processor.get_cloud_coverage_grid(
            bbox, start_date, end_date
        )
        elapsed = time.time() - start
        print(f"  [Thread 1] ✓ Cloud coverage done in {elapsed:.1f}s")
        return clear_sky, quality1, s2_transform, s2_crs
    except Exception as e:
        print(f"  [Thread 1] ✗ Error: {e}")
        raise

def fetch_radiation_no_reproject(processor, bbox, start_date, end_date):
    """Fetch radiation WITHOUT reprojection (for parallel execution)"""
    print("  [Thread 2] Starting radiation fetch...")
    start = time.time()
    try:
        # Fetch without target shape (we'll reproject later)
        radiation, quality2, era5_transform, era5_crs = processor.get_solar_radiation_grid(
            bbox, start_date, end_date,
            target_shape=None,  # No reprojection yet
            target_transform=None,
            target_crs=None
        )
        elapsed = time.time() - start
        print(f"  [Thread 2] ✓ Radiation done in {elapsed:.1f}s")
        return radiation, quality2, era5_transform, era5_crs
    except Exception as e:
        print(f"  [Thread 2] ✗ Error: {e}")
        raise

def generate_heatmap(processor, potential, radiation, bbox, start_date, end_date, 
                    suffix, basemap, local_scale, description):
    """Generate one heatmap"""
    print(f"  [{suffix}] {description}...")
    start = time.time()
    
    try:
        heatmap = processor.generate_heatmap_png(
            potential, radiation, bbox,
            include_basemap=basemap,
            use_local_scale=local_scale
        )
        
        output_dir = Path("output")
        output_dir.mkdir(exist_ok=True)
        
        file_path = output_dir / f"solar_heatmap_{suffix}_{start_date}_{end_date}.png"
        with open(file_path, 'wb') as f:
            f.write(heatmap)
        
        elapsed = time.time() - start
        print(f"  [{suffix}] ✓ Done in {elapsed:.1f}s ({len(heatmap)/1024:.1f} KB)")
        return file_path, len(heatmap)
    except Exception as e:
        print(f"  [{suffix}] ✗ Error: {e}")
        raise

def main():
    # SE Berlin
    bbox = (13.30, 52.38, 13.60, 52.55)
    start_date = "2022-03-01"
    end_date = "2023-06-30"

    print("="*60)
    print("SOLAR SCOUT - Heat Map Generation (TRULY Parallelized)")
    print("="*60)
    
    print("\n📡 Connecting to OpenEO backends...")
    cdse = connect_cdse()
    eo4eu = connect_eo4eu()
    
    print("  ✓ CDSE:", cdse.capabilities().url)
    print("  ✓ EO4EU:", eo4eu.capabilities().url)
    
    # Verify collections
    cdse_has_s2 = "SENTINEL2_L2A" in cdse.list_collection_ids()
    eo4eu_has_era5 = "ECMWF/ERA5_LAND/HOURLY" in eo4eu.list_collection_ids()
    
    print(f"  {'✓' if cdse_has_s2 else '✗'} CDSE has SENTINEL2_L2A")
    print(f"  {'✓' if eo4eu_has_era5 else '✗'} EO4EU has ERA5-Land hourly")
    
    if not cdse_has_s2 or not eo4eu_has_era5:
        print("\n⚠ Missing required collections! Exiting.")
        return

    processor = SolarDataProcessor(s2_conn=cdse, era5_conn=eo4eu)

    print("\n" + "="*60)
    print("FETCHING DATA (TRULY PARALLEL)")
    print("="*60)
    print(f"📍 Location: Berlin ({bbox[0]:.2f}, {bbox[1]:.2f}) to ({bbox[2]:.2f}, {bbox[3]:.2f})")
    print(f"📅 Period: {start_date} to {end_date}\n")

    overall_start = time.time()

    # 🎯 TRUE PARALLEL EXECUTION
    with concurrent.futures.ThreadPoolExecutor(max_workers=2) as executor:
        # Submit BOTH tasks immediately
        print("Submitting both fetch tasks to thread pool...")
        future_cloud = executor.submit(
            fetch_cloud_coverage, processor, bbox, start_date, end_date
        )
        future_radiation = executor.submit(
            fetch_radiation_no_reproject, processor, bbox, start_date, end_date
        )
        
        print("Both tasks submitted. Waiting for completion...\n")
        
        # Wait for both to complete (they run in parallel!)
        clear_sky, quality1, s2_transform, s2_crs = future_cloud.result()
        radiation_raw, quality2, era5_transform, era5_crs = future_radiation.result()

    fetch_elapsed = time.time() - overall_start
    
    print(f"\n⏱ PARALLEL data fetching completed in {fetch_elapsed:.1f}s")
    print(f"   (If sequential: ~{quality1.get('fetch_time', 0) + quality2.get('fetch_time', 0):.1f}s)")
    
    # Post-process: Reproject radiation to match cloud grid
    print("\n" + "="*60)
    print("POST-PROCESSING")
    print("="*60)
    print("Reprojecting radiation to match cloud coverage grid...")
    
    postproc_start = time.time()
    
    # Reproject radiation to S2 grid
    from rasterio.warp import reproject, Resampling
    import rasterio
    
    radiation = np.full(clear_sky.shape, np.nan, dtype=np.float32)
    
    reproject(
        source=radiation_raw,
        destination=radiation,
        src_transform=era5_transform,
        src_crs=era5_crs,
        dst_transform=s2_transform,
        dst_crs=s2_crs,
        resampling=Resampling.bilinear
    )
    
    postproc_elapsed = time.time() - postproc_start
    print(f"✓ Reprojection done in {postproc_elapsed:.1f}s")
    
    print(f"\n  Cloud coverage shape: {clear_sky.shape}")
    print(f"  Radiation shape: {radiation.shape}")
    print(f"  Coverage: {quality1['coverage_percent']:.1f}% / {quality2['coverage_percent']:.1f}%")
    print(f"  Mean values: {quality1['mean']:.1f}% clear sky / {quality2['mean']:.2f} W/m²")

    # Calculate solar potential
    print("\n" + "="*60)
    print("CALCULATING SOLAR POTENTIAL")
    print("="*60)
    
    calc_start = time.time()
    potential, quality3 = processor.calculate_solar_potential_index(radiation, clear_sky)
    stats = processor.get_statistics(potential)
    calc_elapsed = time.time() - calc_start

    print(f"✓ Solar Potential calculated in {calc_elapsed:.1f}s")
    print(f"  Coverage: {stats['coverage_percent']:.1f}%")
    print(f"  Mean index: {stats['mean']:.2f}")
    print(f"  Range: {stats['min']:.2f} - {stats['max']:.2f}")

    # Get energy estimate
    valid_rad = radiation[~np.isnan(radiation)]
    mean_daily_kwh_m2 = float(valid_rad.mean()) if len(valid_rad) > 0 else 0.0

    energy = processor.estimate_energy_production(mean_daily_kwh_m2)
    print(f"  Mean irradiation: {mean_daily_kwh_m2:.2f} kWh/m²/day")
    print(f"  Annual production: {energy['annual_production_kwh']:.1f} kWh/m²/year")
    print(f"  Annual value: €{energy['annual_value_eur']:.2f}/m²")

    # Generate heat maps (sequentially to avoid matplotlib threading issues)
    print("\n" + "="*60)
    print("GENERATING HEAT MAPS (SEQUENTIAL - matplotlib not thread-safe)")
    print("="*60)

    heatmap_configs = [
        ("absolute", True, False, "Absolute scale (0-100) with basemap"),
        ("local", True, True, "Local scale (enhanced contrast) with basemap"),
        ("clean", False, False, "Clean version (no basemap)"),
    ]

    heatmap_start = time.time()
    results = []
    
    output_dir = Path("output")
    output_dir.mkdir(exist_ok=True)
    
    for suffix, basemap, local_scale, description in heatmap_configs:
        print(f"\n{description}...")
        start = time.time()
        
        heatmap = processor.generate_heatmap_png(
            potential, radiation, bbox,
            include_basemap=basemap,
            use_local_scale=local_scale
        )
        
        file_path = output_dir / f"solar_heatmap_{suffix}_{start_date}_{end_date}.png"
        with open(file_path, 'wb') as f:
            f.write(heatmap)
        
        elapsed = time.time() - start
        print(f"  ✓ Done in {elapsed:.1f}s ({len(heatmap)/1024:.1f} KB)")
        results.append((file_path, len(heatmap)))
    
    heatmap_elapsed = time.time() - heatmap_start
    print(f"\n⏱ Heat maps generated in {heatmap_elapsed:.1f}s")

    # Generate GeoTIFF
    print("\n" + "="*60)
    print("GENERATING GIS DATA")
    print("="*60)
    
    print("\nGenerating GeoTIFF...")
    geotiff_file = output_dir / f"solar_potential_{start_date}_{end_date}.tif"
    processor.generate_geotiff(potential, bbox, geotiff_file)
    geotiff_size = geotiff_file.stat().st_size / 1024
    print(f"  ✓ Saved: {geotiff_file.name} ({geotiff_size:.1f} KB)")

    # Final summary
    total_elapsed = time.time() - overall_start
    
    print("\n" + "="*60)
    print("SUMMARY")
    print("="*60)
    print(f"\n📍 Location: Berlin, Germany")
    print(f"   Bounding box: ({bbox[0]:.2f}, {bbox[1]:.2f}) to ({bbox[2]:.2f}, {bbox[3]:.2f})")
    print(f"\n📅 Analysis Period: {start_date} to {end_date}")
    
    print(f"\n⏱ Performance:")
    print(f"   Data fetching (PARALLEL): {fetch_elapsed:6.1f}s")
    print(f"   Post-processing:          {postproc_elapsed:6.1f}s")
    print(f"   Calculation:              {calc_elapsed:6.1f}s")
    print(f"   Heat map generation:      {heatmap_elapsed:6.1f}s")
    print(f"   {'─' * 30}")
    print(f"   Total execution:          {total_elapsed:6.1f}s")
    
    print(f"\n📊 Solar Potential:")
    print(f"   {processor.generate_recommendation(stats, mean_daily_kwh_m2)}")
    
    print(f"\n📁 Output files in: {output_dir.absolute()}")
    print(f"\n   Heat Maps:")
    for file_path, file_size in results:
        print(f"   ✓ {file_path.name} ({file_size/1024:.1f} KB)")
    
    print(f"\n   GIS Data:")
    print(f"   ✓ {geotiff_file.name} ({geotiff_size:.1f} KB)")
    
    print(f"\n💡 Usage:")
    print(f"   • Absolute scale map: Compare Berlin with other cities")
    print(f"   • Local scale map: Find best locations within Berlin")
    print(f"   • GeoTIFF: Import into QGIS, ArcGIS, or other GIS software")
    
    print("\n" + "="*60)
    print("✅ COMPLETE")
    print("="*60)

if __name__ == "__main__":
    try:
        main()
    except KeyboardInterrupt:
        print("\n\n⚠ Interrupted by user")
    except Exception as e:
        print(f"\n\n✗ Fatal error: {e}")
        import traceback
        traceback.print_exc()

"""
Generate and save heat map visualization
TRULY parallelized data fetching
"""

from openeo_connect import connect_cdse, connect_eo4eu
from solar_processor_hm_slope import SolarDataProcessor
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

# # def fetch_terrain(processor, bbox):
# #     """Fetch terrain in separate thread (no date range needed for DEM)"""
# #     print("  [Thread 3] Starting terrain fetch...")
# #     start = time.time()
# #     try:
# #         # Terrain doesn't need target shape yet - we'll reproject after we have S2 grid
# #         terrain, quality_terrain = processor.get_terrain_factor_raw(bbox)
# #         elapsed = time.time() - start
# #         print(f"  [Thread 3] ✓ Terrain done in {elapsed:.1f}s")
# #         return terrain, quality_terrain
# #     except Exception as e:
# #         print(f"  [Thread 3] ✗ Error: {e}")
# #         raise

# def fetch_terrain(processor, bbox):
#     """Fetch terrain in separate thread"""
#     print("  [Thread 3] Starting terrain fetch...")
#     start = time.time()
#     try:
#         terrain, quality_terrain, terrain_transform, terrain_crs = processor.get_terrain_factor_raw(bbox)
#         elapsed = time.time() - start
#         print(f"  [Thread 3] ✓ Terrain done in {elapsed:.1f}s")
#         return terrain, quality_terrain, terrain_transform, terrain_crs
#     except Exception as e:
#         print(f"  [Thread 3] ✗ Error: {e}")
#         # Return fallback
#         import traceback
#         traceback.print_exc()
#         dummy = np.ones((100, 100), dtype=np.float32)
#         return dummy, {"data_type": "Terrain (error)"}, None, None

def fetch_terrain(processor, bbox, delay_seconds=0):
    """Fetch terrain in separate thread"""
    if delay_seconds > 0:
        print(f"  [Thread 3] Waiting {delay_seconds}s to avoid rate limit...")
        time.sleep(delay_seconds)
    
    print("  [Thread 3] Starting terrain fetch...")
    start = time.time()
    try:
        terrain, quality_terrain, terrain_transform, terrain_crs = processor.get_terrain_factor_raw(bbox)
        elapsed = time.time() - start
        print(f"  [Thread 3] ✓ Terrain done in {elapsed:.1f}s")
        return terrain, quality_terrain, terrain_transform, terrain_crs
    except Exception as e:
        print(f"  [Thread 3] ✗ Error: {e}")
        import traceback
        traceback.print_exc()
        dummy = np.ones((100, 100), dtype=np.float32)
        return dummy, {"data_type": "Terrain (error)"}, None, None

def main():
    # bbox = (13.30, 52.38, 13.60, 52.55)
    start_date = "2023-06-01"
    end_date = "2023-06-30"

    bbox_display = (13.30, 52.38, 13.60, 52.55)

    # Fetch bbox: expand by 10% on all sides
    lon_buffer = (bbox_display[2] - bbox_display[0]) * 0.10
    lat_buffer = (bbox_display[3] - bbox_display[1]) * 0.10

    bbox_fetch = (
        bbox_display[0] - lon_buffer,
        bbox_display[1] - lat_buffer,
        bbox_display[2] + lon_buffer,
        bbox_display[3] + lat_buffer
    )

    print(f"📍 Display bbox: {bbox_display}")
    print(f"📍 Fetch bbox: {bbox_fetch} (with 10% buffer)")

    print("="*60)
    print("SOLAR SCOUT - Heat Map Generation (3-Way Parallelized)")
    print("="*60)
    
    print("\n📡 Connecting to OpenEO backends...")
    cdse = connect_cdse()
    eo4eu = connect_eo4eu()
    
    print("  ✓ CDSE:", cdse.capabilities().url)
    print("  ✓ EO4EU:", eo4eu.capabilities().url)
    
    # Verify collections
    cdse_has_s2 = "SENTINEL2_L2A" in cdse.list_collection_ids()
    eo4eu_has_era5 = "ECMWF/ERA5_LAND/HOURLY" in eo4eu.list_collection_ids()
    cdse_has_dem = "COPERNICUS_30" in cdse.list_collection_ids()
    
    print(f"  {'✓' if cdse_has_s2 else '✗'} CDSE has SENTINEL2_L2A")
    print(f"  {'✓' if eo4eu_has_era5 else '✗'} EO4EU has ERA5-Land hourly")
    print(f"  {'✓' if cdse_has_dem else '✗'} CDSE has COPERNICUS_30 DEM")
    
    if not cdse_has_s2 or not eo4eu_has_era5:
        print("\n⚠ Missing required collections! Exiting.")
        return

    processor = SolarDataProcessor(s2_conn=cdse, era5_conn=eo4eu)

    print("\n" + "="*60)
    print("FETCHING DATA (3-WAY PARALLEL)")
    print("="*60)
    print(f"📍 Location: Berlin ({bbox_display[0]:.2f}, {bbox_display[1]:.2f}) to ({bbox_display[2]:.2f}, {bbox_display[3]:.2f})")
    print(f"📍 Fetch bbox: ({bbox_fetch[0]:.2f}, {bbox_fetch[1]:.2f}) to ({bbox_fetch[2]:.2f}, {bbox_fetch[3]:.2f}) (10% buffer)")
    print(f"📅 Period: {start_date} to {end_date}\n")

    overall_start = time.time()

    # 🎯 TRUE 3-WAY PARALLEL EXECUTION
    with concurrent.futures.ThreadPoolExecutor(max_workers=3) as executor:
        print("Submitting 3 fetch tasks to thread pool...")
        
        # Thread 1: S2 cloud coverage (CDSE)
        future_cloud = executor.submit(
            fetch_cloud_coverage, processor, bbox_fetch, start_date, end_date
        )
        
        # Thread 2: ERA5 radiation (EO4EU - different backend, no conflict)
        future_radiation = executor.submit(
            fetch_radiation_no_reproject, processor, bbox_fetch, start_date, end_date
        )
        
        # Thread 3: Terrain (CDSE) - wait 6 seconds to avoid rate limit
        future_terrain = executor.submit(
            fetch_terrain, processor, bbox_fetch, 6  # ← Add 6 second delay
        )
        
        print("All 3 tasks submitted. Waiting for completion...\n")
        
        clear_sky, quality1, s2_transform, s2_crs = future_cloud.result()
        radiation_raw, quality2, era5_transform, era5_crs = future_radiation.result()
        terrain_raw, quality_terrain, terrain_transform, terrain_crs = future_terrain.result()

    fetch_elapsed = time.time() - overall_start
    
    print(f"\n⏱ 3-WAY PARALLEL data fetching completed in {fetch_elapsed:.1f}s")
    
    # ========================================
    # POST-PROCESSING
    # ========================================
    print("\n" + "="*60)
    print("POST-PROCESSING")
    print("="*60)
    
    postproc_start = time.time()
    
    # Reproject both radiation and terrain to S2 grid
    from rasterio.warp import reproject, Resampling
    import rasterio
    
    print("Reprojecting radiation to S2 grid...")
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
    
    # In main(), after reprojection
    print("Reprojecting terrain to S2 grid...")
    terrain = np.full(clear_sky.shape, np.nan, dtype=np.float32)

    if terrain_transform is not None and terrain_crs is not None:
        reproject(
            source=terrain_raw,
            destination=terrain,
            src_transform=terrain_transform,
            src_crs=terrain_crs,
            dst_transform=s2_transform,
            dst_crs=s2_crs,
            resampling=Resampling.bilinear
        )
        
        # DEBUG: Check terrain coverage
        terrain_valid = np.sum(~np.isnan(terrain))
        terrain_total = terrain.size
        print(f"  DEBUG: Terrain coverage: {terrain_valid}/{terrain_total} ({100*terrain_valid/terrain_total:.1f}%)")
        
        # If terrain has gaps, fill with neutral value (1.0 = flat)
        terrain[np.isnan(terrain)] = 1.0
        print(f"  ✓ Filled terrain gaps with neutral value (1.0)")
    else:
        # Fallback: flat terrain
        print("  ⚠ No terrain data available, using flat assumption (factor=1.0)")
        terrain = np.ones_like(clear_sky, dtype=np.float32)
    
    postproc_elapsed = time.time() - postproc_start
    print(f"✓ Post-processing done in {postproc_elapsed:.1f}s")
    
    print(f"\n  Cloud coverage shape: {clear_sky.shape}")
    print(f"  Radiation shape: {radiation.shape}")
    print(f"  Terrain shape: {terrain.shape}")
    print(f"  Coverage: {quality1['coverage_percent']:.1f}% (clouds) / "
          f"{quality2['coverage_percent']:.1f}% (radiation) / "
          f"{quality_terrain.get('coverage_percent', 0):.1f}% (terrain)")

    # ========================================
    # CALCULATE SOLAR POTENTIAL (3 LAYERS)
    # ========================================
    print("\n" + "="*60)
    print("CALCULATING SOLAR POTENTIAL (3-LAYER)")
    print("="*60)
    
    calc_start = time.time()
    potential, quality3 = processor.calculate_solar_potential_index(
        radiation,      # Layer 1: ERA5 (smooth)
        clear_sky,      # Layer 2: S2 clouds (medium)
        terrain         # Layer 3: Terrain (sharp)
    )

    # ============================================
    # MASK EDGE ARTIFACTS
    # ============================================
    print("\n📐 Masking edge artifacts...")

    # Identify suspiciously low values (likely edge artifacts)
    edge_threshold = 5.0
    edge_mask = (potential < edge_threshold) & (~np.isnan(potential))
    artifact_count = np.sum(edge_mask)

    if artifact_count > 0:
        print(f"  Found {artifact_count} edge artifact pixels (< {edge_threshold})")
        potential[edge_mask] = np.nan
        print(f"  ✓ Masked {artifact_count} pixels")
    else:
        print(f"  No edge artifacts detected")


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

    print("\n=== CRS DEBUG ===")
    print(f"S2 CRS: {s2_crs}")
    print(f"S2 Transform: {s2_transform}")
    print(f"Display bbox: {bbox_display}")
    print(f"Fetch bbox: {bbox_fetch}")
    print("=================\n")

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
    
    print("\n=== FINAL DATA CHECK ===")
    print(f"Potential shape: {potential.shape}")
    print(f"Potential NaN count: {np.sum(np.isnan(potential))}")
    print(f"Potential valid pixels: {np.sum(~np.isnan(potential))}")
    print(f"Potential min/max: {np.nanmin(potential):.2f} / {np.nanmax(potential):.2f}")

    print(f"\nTerrain shape: {terrain.shape}")
    print(f"Terrain NaN count (after fill): {np.sum(np.isnan(terrain))}")  # ← Should be 0
    print(f"Terrain min/max: {np.nanmin(terrain):.2f} / {np.nanmax(terrain):.2f}")

    print(f"\nBbox aspect ratio: {(bbox_display[2]-bbox_display[0]) / (bbox_display[3]-bbox_display[1]):.3f}")
    print(f"Expected: ~1.76 (wider than tall)")
    print("========================\n")

    for suffix, basemap, local_scale, description in heatmap_configs:
        print(f"\n{description}...")
        start = time.time()
        
        heatmap = processor.generate_heatmap_png(
            potential, radiation, bbox_display,
            # s2_transform,
            # s2_crs,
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
    processor.generate_geotiff(potential, bbox_display, geotiff_file)
    geotiff_size = geotiff_file.stat().st_size / 1024
    print(f"  ✓ Saved: {geotiff_file.name} ({geotiff_size:.1f} KB)")

    # Final summary
    total_elapsed = time.time() - overall_start
    
    print("\n" + "="*60)
    print("SUMMARY")
    print("="*60)
    print(f"\n📍 Location: Berlin, Germany")
    print(f"   Bounding box: ({bbox_display[0]:.2f}, {bbox_display[1]:.2f}) to ({bbox_display[2]:.2f}, {bbox_display[3]:.2f})")
    print(f"\n📅 Analysis Period: {start_date} to {end_date}")
    
    print(f"\n⏱ Performance:")
    print(f"   Data fetching (3-WAY PARALLEL): {fetch_elapsed:6.1f}s")
    print(f"   Post-processing:                {postproc_elapsed:6.1f}s")
    print(f"   Calculation:                    {calc_elapsed:6.1f}s")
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

# openeo-data-service

## Overview
`openeo-data-service` is the operational solar-analysis worker service for SolarScout.
It consumes queued jobs, fetches geospatial inputs from the configured providers, computes solar potential outputs, and writes result artifacts and metadata to the shared data volume.

The live runtime entrypoint is the worker package:
- `python -m openeo_worker.worker`

This service is a production path entered through the `openeo_worker` package with the processing engine in `domain/solar_processor.py`.

## Current data sources
The service computes a hybrid solar-potential index, combining three data sources:

1. Solar irradiation
- Default provider: EO4EU openEO (PROVIDER_RAD=`eo4eu`)
- Source: ERA5-Land hourly SSRD
- Used for radiation / monthly irradiation estimates
- Coarse spatial resolution (9km)

2. Cloud / clear-sky proxy
- Default provider: CDSE STAC (`PROVIDER_S2=cdse_stac`) / Zipper
- Alternatives supported in principle: `cdse`, `earthsearch`
- Source: Sentinel-2 L2A imagery and scene-classification-derived clear/cloud
    information via CDSE STAC
- Used for cloud / clear-sky weighting
- Fine spatial resolution (20m)

3. Terrain
- Default provider: CDSE openEO (`PROVIDER_DEM=cdse`)
- Alternative supported in code: `earthsearch`
- Source: Copernicus DEM GLO-30 ("COPERNICUS_30") elevation data via CDSE openEO
- Used for slope/aspect-derived terrain factor
- Fine spatial resolution (30m)

ERA-5 provides the coarse, physically grounded radiation baseline, while Sentinel-2 and DEM provide higher resolution cloud and slope/aspect refinement correspondingly. The result is a high-resolution solar-potential index.


## Runtime structure

### Container and environment
- `Dockerfile`
  - builds the micromamba-based runtime image
  - installs dependencies from `environment.yml`
  - sets the container healthcheck
  - starts `openeo_worker.worker`

- `environment.yml`
  - primary environment specification

- `environment.lock.yml`
  - locked dependency snapshot for reproducibility

### Operational package: `openeo_worker/`

#### Core runtime
- `worker.py`
  - consumes jobs from Redis streams
  - updates job state in SQLite / Redis
  - invokes processing
  - persists `request.json` and `result.json`

- `processing.py`
  - orchestrates provider fetches
  - performs reprojection / masking / aggregation
  - generates artifacts and stats
  - assembles the result payload returned to the platform

- `schemas.py`
  - Pydantic request/result schemas for the worker flow

#### Provider and connection layer
- `openeo_connect.py`
  - non-interactive openEO connection helpers using mounted secrets

- `providers/cdse_stac_provider.py`
  - CDSE STAC / zipper-based cloud-data provider
  - supports refresh-token auth and password fallback when configured

- `providers/earthsearch_provider.py`
  - alternative Earth Search provider paths for cloud and terrain

#### Infrastructure helpers
- `redis_streams.py`
  - Redis stream/group helper functions

- `db.py`
  - SQLite job persistence / status transitions

- `healthcheck.py`
  - container health check (Redis reachability + writable data root)

- `logging_config.py`
  - runtime logging setup

- `domain/util_bbox.py`
  - tile-aligned bbox helper for better map/overlay matching

### Processing engine
- `domain/solar_processor.py`
  - core processing library used by the worker
  - handles provider downloads, raster reprojection, solar-potential calculation,
    statistics, PNG generation, GeoTIFF export, and monthly irradiation logic

## Runtime outputs
Job outputs are written under the shared data root, typically:

- `/data/users/<user_id>/jobs/<job_id>/request.json`
- `/data/users/<user_id>/jobs/<job_id>/result.json`
- `/data/users/<user_id>/jobs/<job_id>/artifacts/...`

Typical generated artifacts include:
- `heatmap_absolute.png`
- `overlay_absolute.png`
- `heatmap_local.png`
- `overlay_local.png`
- optional GeoTIFF output when enabled

## Operational notes
- The worker supports provider switching via environment variables such as:
  - `PROVIDER_S2`
  - `PROVIDER_DEM`
  - `PROVIDER_RAD`
- The current production path relies on secrets for API authorization:
  - EO4EU refresh token
  - CDSE openEO refresh token
  - CDSE zipper refresh token for cdse_stac
  - zipper username and password are for fallback only, not the primary default auth path

- Bootstrap/auth setup is documented separately in `AUTH_SETUP.md` and the top-level project docs.

## Removed legacy structure
Older standalone scripts and dev/test-only wrappers were removed as the service was consolidated into the operational worker flow.
This README describes the current deployed structure, not the original prototype layout.


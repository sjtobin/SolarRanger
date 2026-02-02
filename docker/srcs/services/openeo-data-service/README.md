# openeo-data-service

## Overview
This component of the SolarScout repo provides the basis for building and launching a docker container to pass data requests to openEO to obtain estimates of solar radiation on user-selected areas. The container draws on three data sources to make this estimate:

### 1. Solar irradiation
Collection ID: ECMWF/ERA5_LAND/HOURLY
API: EO4EU (Earth Observation for European Union)
Band: surface_solar_radiation_downwards_hourly (SSRD) 

### 2. Cloud coverage
Collection ID: SENTINEL2_L2A
API: CDSE (Copernicus Data Space Ecosystem)
Band: SCL (Scene Classification Layer)

### 3. Slope
Collection ID: COPERNICUS_30
API: CDSE (Copernicus Data Space Ecosystem)
Band: DEM (Digital Elevation Model: slope, aspect)

## Structure
### Dockerfile and reproducible environment
The `Dockerfile` pulls an image of `micromamba 2.5` for installation of `Python 3.12` and required package imports, specified in the `environment.yml` files (all associated dependendencies specified in the `environment.lock.yml`) for ease of reproducibility. A Docker volume is mounted for storage of and access to user files (maps, heatmaps, metadata).


### openeo_worker directory
#### Core Runtime files
1. `worker.py` does the job admin within the container. It...
  - reads and validates requested job from redis (streams)
  - creates job directories and updates the db status
  - calls the job launch and shares the result
2. `processing.py` fetches and processes the data
  - sends parallel requests to openEO's APIs
  - computes scores and generates (heat)maps from the data
  - writes the (heat)maps, statistics and metadata to the Docker volume
  - returns paths, stats and metadata for forwarding
3. `schemas.py` specifies the required data format for jobs
  - mismatching submissions will be rejected

#### Infrastructure files
4. `redis_streams.py` provides an interface for...
  - consuming jobs
  - acknowleding their completion
  - publishing job results
5. `db.py` provides a schema for the SQLite database
  - specifies status transitions 
  - enables storage all job data

#### Utility files
6. `openeo_connect.py` simplifies connection to openEO's APIs

7. `util_bbox.py` improves alignment of map and heatmap

8. `logging_config.py` enables adjustment of logging level

9. `healthcheck.py` enables Docker to check health of service

10. `__init__.py` identifies the directory as a package directory


### Test files (to be moved/adjusted)
1. `solar_processor_hm_slope.py` provides the core functions for a test run of the package functionality
2. `test_heatmap_generation_parallel_slope_5.py` provides a test wrapper function and utilities

### TBD: 
1. openEO initial logins on system setup 
2. managing secrets: usernames/passwords for subsequent api access

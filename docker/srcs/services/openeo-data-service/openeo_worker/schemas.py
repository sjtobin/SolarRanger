
from __future__ import annotations
from datetime import date
from math import cos, radians
from pydantic import BaseModel, Field, model_validator
from typing import Any, Dict, Optional, Literal, List


class BBox4326(BaseModel):
    west: float
    south: float
    east: float
    north: float

    # Practical AOI limits
    # --- OLD BLOCK (kept commented for easy rollback) ---
    # MIN_KM: float = 0.05    # 50 m hard minimum
    # MAX_KM: float = 50.0    # 50 km hard maximum
    # MAX_AREA_KM2: float = 2500.0    # 50 x 50 km area cap
    # --- END OLD BLOCK ---

    # --- NEW BLOCK ---
    # Target minimum area: 0.01 ha = 100 m^2 = 0.0001 km^2
    MIN_AREA_KM2: float = 0.0001
    # Keep a tiny side floor to prevent degenerate near-line bboxes.
    MIN_SIDE_KM: float = 0.005   # 5 m
    MAX_KM: float = 50.0         # 50 km hard maximum
    MAX_AREA_KM2: float = 2500.0 # 50 x 50 km area cap
    # --- END NEW BLOCK ---

    @model_validator(mode="after")
    def validate_bbox(self):
        # Longitude range
        if not (-180.0 <= self.west <= 180.0):
            raise ValueError(f"west longitude out of range: {self.west}")
        if not (-180.0 <= self.east <= 180.0):
            raise ValueError(f"east longitude out of range: {self.east}")

        # Latitude range
        if not (-90.0 <= self.south <= 90.0):
            raise ValueError(f"south latitude out of range: {self.south}")
        if not (-90.0 <= self.north <= 90.0):
            raise ValueError(f"north latitude out of range: {self.north}")

        # Ordering
        if self.west >= self.east:
            raise ValueError(
                f"Invalid bbox: west ({self.west}) must be < east ({self.east})")
        if self.south >= self.north:
            raise ValueError(
                f"Invalid bbox: south ({self.south}) must be < north ({self.north})")

        # Size checks in km (approx)
        mean_lat = (self.north + self.south) / 2.0
        height_km = (self.north - self.south) * 111.32
        width_km = (self.east - self.west) * 111.32 * cos(radians(mean_lat))
        area_km2 = width_km * height_km

        # --- OLD BLOCK (kept commented for easy rollback) ---
        # if height_km < self.MIN_KM or width_km < self.MIN_KM:
        #     raise ValueError(
        #         f"AOI too small: {width_km:.3f} km × {height_km:.3f} km "
        #         f"(min {self.MIN_KM} km)"
        #     )
        # --- END OLD BLOCK ---

        # --- NEW BLOCK ---
        if height_km < self.MIN_SIDE_KM or width_km < self.MIN_SIDE_KM:
            raise ValueError(
                f"AOI side too small: {width_km:.3f} km × {height_km:.3f} km "
                f"(min side {self.MIN_SIDE_KM} km)"
            )
        if area_km2 < self.MIN_AREA_KM2:
            raise ValueError(
                f"AOI area too small: {area_km2:.6f} km² "
                f"(min {self.MIN_AREA_KM2:.6f} km² / 0.01 ha)"
            )
        # --- END NEW BLOCK ---

        if height_km > self.MAX_KM or width_km > self.MAX_KM:
            raise ValueError(f"AOI too large: {width_km:.1f} km × {height_km:.1f} km (max {self.MAX_KM} km)")

        if area_km2 > self.MAX_AREA_KM2:
            raise ValueError(f"AOI area too large: {area_km2:.0f} km² (max {self.MAX_AREA_KM2:.0f} km²)")

        return self

class TimeRange(BaseModel):
    start_date: date
    end_date: date

class PolygonGeoJSON(BaseModel):
    type: Literal["Polygon"] = "Polygon"
    coordinates: list[list[list[float]]]

class JobOptions(BaseModel):
    basemap_zoom: int = 12
    use_local_scale: bool = False

    # Bounded concurrency inside a single job
    fetch_concurrency: int = 3
    provider_delay_seconds: float = 0.0

    # Outputs
    write_geotiff: bool = False

    # Debug
    verbose: bool = False

    # Optional override
    time_range: Optional[TimeRange] = None

class JobRequest(BaseModel):
    schema_version: str = Field(default="1.0")
    user_id: str
    job_id: str
    polygon: Optional[PolygonGeoJSON] = None
    bbox: BBox4326

    product: Literal["solar_potential"] = "solar_potential"
    options: JobOptions = Field(default_factory=JobOptions)

class ArtifactRef(BaseModel):
    kind: str
    path: str
    mime: str

class JobResult(BaseModel):
    schema_version: str = "1.0"
    job_id: str
    status: Literal["SUCCEEDED", "FAILED"]
    artifacts: List[ArtifactRef] = Field(default_factory=list)
    stats: Dict[str, Any] = Field(default_factory=dict)
    metadata: Dict[str, Any] = Field(default_factory=dict)
    error_code: Optional[str] = None
    error_message: Optional[str] = None

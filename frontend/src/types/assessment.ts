// Assessment and map-related types
import type { Polygon } from 'geojson';

export interface AssessmentArea {
  id: string;
  userId: string;
  name: string;
  description: string | null;
  areaHectares: number;
  centerPoint: [number, number]; // [lng, lat]
  polygon: Polygon;
  solarData: SolarData | null;
  windData: WindData | null;
  terrainData: TerrainData | null;
  status: 'pending' | 'processing' | 'completed' | 'failed';
  createdAt: string;
  updatedAt: string | null;
  analyzedAt: string | null;
}

export interface SolarData {
  annualIrradianceKwhM2: number;
  monthlyBreakdown: MonthlyIrradiance[];
  optimalTiltAngle: number;
  optimalAzimuth: number;
  terrainImpact: TerrainImpact | null;
  processingTimeMs: number;
}

export interface MonthlyIrradiance {
  month: number; // 1-12
  irradianceKwhM2: number;
  peakSunHours: number;
}

export interface WindData {
  averageWindSpeed: Record<number, number>; // height -> m/s
  windDirectionDistribution: WindDirectionData[];
  seasonalPatterns: SeasonalWind[];
  terrainAcceleration: number;
  processingTimeMs: number;
}

export interface WindDirectionData {
  direction: 'N' | 'NE' | 'E' | 'SE' | 'S' | 'SW' | 'W' | 'NW';
  frequencyPercent: number;
  averageSpeedMs: number;
}

export interface SeasonalWind {
  season: 'spring' | 'summer' | 'autumn' | 'winter';
  averageSpeedMs: number;
  prevailingDirection: string;
}

export interface TerrainData {
  averageElevation: number;
  minElevation: number;
  maxElevation: number;
  averageSlope: number;
  maxSlope: number;
  aspect: string;
}

export interface TerrainImpact {
  shadingFactor: number;
  slopeEffect: number;
  aspectEffect: number;
}

export interface ConstraintConflict {
  zoneId: string;
  zoneName: string;
  zoneType: 'building' | 'road' | 'nature_reserve' | 'water_body' | 'military';
  overlapAreaM2: number;
  overlapPercentage: number;
  restrictionLevel: 'prohibited' | 'restricted' | 'conditional';
}

export interface ConstraintResult {
  isFeasible: boolean;
  conflicts: ConstraintConflict[];
  totalRestrictedAreaM2: number;
  restrictedPercentage: number;
  warnings: string[];
}

export interface AssessmentEvent {
  id: string;
  assessmentId: string;
  action: 'created' | 'updated' | 'analyzed' | 'deleted';
  timestamp: string;
}

export type ActiveLayer = 'satellite' | 'terrain' | 'solar';

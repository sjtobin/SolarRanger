// Assessment and map-related types
import type { Polygon } from 'geojson';
import type { MonthlyData } from '@/services/mockDashboardData';

export interface AssessmentArea {
  id: string;
  userId: string;
  name: string;
  description: string | null;
  areaHectares: number;
  centerPoint: [number, number]; // [lng, lat]
  polygon: Polygon;
  solarData: SolarData | null;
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

// ============================================
// Saved Assessment Types (API Contract)
// ============================================

/**
 * A saved solar assessment with calculated results.
 * This is the contract between Frontend and Backend.
 */
export interface SavedAssessment {
  id: string;
  name: string;
  areaHectares: number;
  centerLat: number;
  centerLng: number;
  createdAt: string;
  updatedAt: string | null;
  
  // Calculated results
  systemSizeKW: number;
  annualEnergyMWh: number;
  investmentCost: number;
  annualRevenue: number;
  paybackYears: number;
  roiPercent: number;
  co2SavingsTons: number;
  monthlyData?: MonthlyData[];
  polygon?: Polygon;
  overlayUrls?: { local: string | null; absolute: string | null } | null;
  overlayBBox?: { west: number; south: number; east: number; north: number } | null;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  legend?: any | null;
}

/**
 * Input for creating a new assessment
 */
export interface CreateAssessmentInput {
  name: string;
  areaHectares: number;
  centerLat: number;
  centerLng: number;
  systemSizeKW?: number;
  annualEnergyMWh?: number;
  investmentCost?: number;
  annualRevenue?: number;
  paybackYears?: number;
  roiPercent?: number;
  co2SavingsTons?: number;
  monthlyData?: MonthlyData[];
  polygon?: Polygon;
  overlayUrls?: { local: string | null; absolute: string | null } | null;
  overlayBBox?: { west: number; south: number; east: number; north: number } | null;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  legend?: any | null;
}

/**
 * Assessment Service Interface (API Contract)
 * Backend should implement these endpoints:
 * - GET    /api/assessments       → list()
 * - POST   /api/assessments       → create()
 * - GET    /api/assessments/:id   → getById()
 * - DELETE /api/assessments/:id   → delete()
 */
export interface IAssessmentService {
  list(options?: { offset?: number; limit?: number }): Promise<SavedAssessment[]>;
  create(input: CreateAssessmentInput): Promise<SavedAssessment>;
  getById(id: string): Promise<SavedAssessment | null>;
  delete(id: string): Promise<void>;
}

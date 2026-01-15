// API request/response types
import type { Polygon } from 'geojson';

export interface ApiError {
  code: string;
  message: string;
  details?: Record<string, unknown>;
}

export interface ApiResponse<T> {
  data: T;
  success: boolean;
  error?: ApiError;
}

export interface PaginatedResponse<T> {
  results: T[];
  total: number;
  page: number;
  pages: number;
  limit: number;
}

export interface SolarAnalysisRequest {
  polygon: Polygon;
  includeTerrain?: boolean;
}

export interface WindAnalysisRequest {
  polygon: Polygon;
  hubHeights?: number[];
}

export interface ConstraintCheckRequest {
  polygon: Polygon;
}

export interface CreateAssessmentRequest {
  name: string;
  description?: string;
  polygon: Polygon;
  runSolarAnalysis?: boolean;
  runWindAnalysis?: boolean;
}

export interface SearchRequest {
  query?: string;
  bounds?: Polygon;
  center?: [number, number];
  radiusKm?: number;
  minSolarKwh?: number;
  minWindSpeed?: number;
  page?: number;
  limit?: number;
}

export interface SearchResult {
  id: string;
  name: string;
  location: [number, number];
  solarPotential: number;
  windPotential: number;
  distance?: number;
}

export interface ChatRequest {
  message: string;
  assessmentId?: string;
  conversationId?: string;
}

export interface ChatResponse {
  id: string;
  message: string;
  sources: string[];
  conversationId: string;
  timestamp: string;
}

export interface ExportRequest {
  assessmentIds: string[];
  format: 'pdf' | 'csv';
  includeCharts?: boolean;
}

export interface ExportJobResponse {
  jobId: string;
  status: 'pending' | 'processing' | 'completed' | 'failed';
  downloadUrl?: string;
  expiresAt?: string;
}

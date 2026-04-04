import { create } from 'zustand';
import type { Polygon } from 'geojson';

// Note: mapboxgl.Map type is imported dynamically to avoid SSR issues
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type MapboxMap = any;

interface MapState {
  map: MapboxMap | null;
  selectedPolygon: Polygon | null;
  selectedAreaHectares: number | null;
  jobId: string | null;
  jobStatus: string | null;
  jobErrorMessage: string | null;
  isSafeMode: boolean;
  downloadUrl: string | null;
  overlayUrls: { local: string | null; absolute: string | null } | null;
  overlayBBox: { west: number; south: number; east: number; north: number } | null;

  legend: {
    units: string;
    absolute?: { vmin: number; vmax: number };
    local?: { vmin: number | null; vmax: number | null };
    labels?: string[];
  } | null;

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  jobStats: Record<string, any> | null;
    
  // Actions
  setMap: (map: MapboxMap | null) => void;
  setSelectedPolygon: (polygon: Polygon | null, areaHectares?: number) => void;
  resetStore: () => void;
  setJobId: (jobId: string | null) => void;
  setJobStatus: (jobStatus: string | null) => void;
  setJobErrorMessage: (jobErrorMessage: string | null) => void;
  setIsSafeMode: (isSafeMode: boolean) => void;
  setDownloadUrl: (downloadUrl: string | null) => void;
  setOverlayUrls: (overlayUrls: { local: string | null; absolute: string | null } | null) => void;
  setOverlayBBox: (
    overlayBBox: { west: number; south: number; east: number; north: number } | null
  ) => void;
  setLegend: (
    legend: {
      units: string;
      absolute?: { vmin: number; vmax: number };
      local?: { vmin: number | null; vmax: number | null };
      labels?: string[];
    } | null
  ) => void;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  setJobStats: (stats: Record<string, any> | null) => void;
}

// Map configuration constants (Germany-centric)
export const MAP_CONFIG = {
  defaultCenter: [13.4, 52.52] as [number, number], // Berlin, Germany [lng, lat]
  defaultZoom: 6,
  maxBounds: [
    [5.87, 47.27],  // Southwest
    [15.04, 55.06], // Northeast
  ] as [[number, number], [number, number]], // Germany bounding box
  style: 'mapbox://styles/mapbox/satellite-streets-v12',
};

const initialState = {
  map: null,
  selectedPolygon: null,
  selectedAreaHectares: null,
  jobId: null,
  isSafeMode: false,
  downloadUrl: null,
  overlayUrls: null,
  jobStatus: null,
  jobErrorMessage: null,
  overlayBBox: null,
  legend: null,
  jobStats: null,
};

export const useMapStore = create<MapState>((set) => ({
  ...initialState,
  
  setMap: (map) => set({ map }),
  
  setSelectedPolygon: (selectedPolygon, areaHectares) => set({ 
    selectedPolygon,
    selectedAreaHectares: areaHectares ?? null,
  }),
 
  setJobId: (jobId) => set({ jobId }),
  setJobStatus: (jobStatus) => set({ jobStatus }),
  setJobErrorMessage: (jobErrorMessage) => set({ jobErrorMessage }),
  setIsSafeMode: (isSafeMode) => set({ isSafeMode }),
  setDownloadUrl: (downloadUrl) => set({ downloadUrl }),
  setOverlayUrls: (overlayUrls) => set({ overlayUrls }),
  setOverlayBBox: (overlayBBox) => set({ overlayBBox }),
  setLegend: (legend) => set({ legend }),
  setJobStats: (jobStats) => set({ jobStats }),

  resetStore: () => set(initialState),
}));

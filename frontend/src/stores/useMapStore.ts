import { create } from 'zustand';
import type { Polygon } from 'geojson';
import type { AssessmentArea, ActiveLayer } from '@/types/assessment';

// Note: mapboxgl.Map type is imported dynamically to avoid SSR issues
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type MapboxMap = any;

interface MapState {
  map: MapboxMap | null;
  selectedPolygon: Polygon | null;
  selectedAreaHectares: number | null;
  assessmentAreas: AssessmentArea[];
  activeLayer: ActiveLayer;
  overlayOpacity: number;
  showFeasibilityView: boolean;
  showSolarHeatMap: boolean;
  constraintsVisible: boolean;
  zoomLevel: number;
  center: [number, number]; // [lng, lat]
  
  // Actions
  setMap: (map: MapboxMap | null) => void;
  setSelectedPolygon: (polygon: Polygon | null, areaHectares?: number) => void;
  setAssessmentAreas: (areas: AssessmentArea[]) => void;
  addAssessmentArea: (area: AssessmentArea) => void;
  removeAssessmentArea: (id: string) => void;
  setActiveLayer: (layer: ActiveLayer) => void;
  setOverlayOpacity: (opacity: number) => void;
  toggleFeasibilityView: () => void;
  setShowFeasibilityView: (show: boolean) => void;
  toggleSolarHeatMap: () => void;
  setShowSolarHeatMap: (show: boolean) => void;
  setConstraintsVisible: (visible: boolean) => void;
  setZoomLevel: (zoom: number) => void;
  setCenter: (center: [number, number]) => void;
  resetMap: () => void;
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
  constraintZoomThreshold: 12, // Show constraints at zoom >= 12
};

const initialState = {
  map: null,
  selectedPolygon: null,
  selectedAreaHectares: null,
  assessmentAreas: [],
  activeLayer: 'solar' as ActiveLayer, // Default to solar for zero-click experience
  overlayOpacity: 0.6,
  showFeasibilityView: false,
  showSolarHeatMap: true, // Enabled by default for zero-click experience
  constraintsVisible: false,
  zoomLevel: MAP_CONFIG.defaultZoom,
  center: MAP_CONFIG.defaultCenter,
};

export const useMapStore = create<MapState>((set) => ({
  ...initialState,
  
  setMap: (map) => set({ map }),
  
  setSelectedPolygon: (selectedPolygon, areaHectares) => set({ 
    selectedPolygon,
    selectedAreaHectares: areaHectares ?? null,
  }),
  
  setAssessmentAreas: (assessmentAreas) => set({ assessmentAreas }),
  
  addAssessmentArea: (area) => set((state) => ({
    assessmentAreas: [...state.assessmentAreas, area],
  })),
  
  removeAssessmentArea: (id) => set((state) => ({
    assessmentAreas: state.assessmentAreas.filter((a) => a.id !== id),
  })),
  
  setActiveLayer: (activeLayer) => set({ activeLayer }),
  
  setOverlayOpacity: (overlayOpacity) => set({ overlayOpacity }),
  
  toggleFeasibilityView: () => set((state) => ({ 
    showFeasibilityView: !state.showFeasibilityView,
  })),
  
  setShowFeasibilityView: (showFeasibilityView) => set({ showFeasibilityView }),
  
  toggleSolarHeatMap: () => set((state) => ({ 
    showSolarHeatMap: !state.showSolarHeatMap,
  })),
  
  setShowSolarHeatMap: (showSolarHeatMap) => set({ showSolarHeatMap }),
  
  setConstraintsVisible: (constraintsVisible) => set({ constraintsVisible }),
  
  setZoomLevel: (zoomLevel) => set({ 
    zoomLevel,
    constraintsVisible: zoomLevel >= MAP_CONFIG.constraintZoomThreshold,
  }),
  
  setCenter: (center) => set({ center }),
  
  resetMap: () => set(initialState),
}));

import { create } from 'zustand';
import type { Polygon } from 'geojson';

// Note: mapboxgl.Map type is imported dynamically to avoid SSR issues
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type MapboxMap = any;

interface MapState {
  map: MapboxMap | null;
  selectedPolygon: Polygon | null;
  selectedAreaHectares: number | null;
  
  // Actions
  setMap: (map: MapboxMap | null) => void;
  setSelectedPolygon: (polygon: Polygon | null, areaHectares?: number) => void;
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
};

const initialState = {
  map: null,
  selectedPolygon: null,
  selectedAreaHectares: null,
};

export const useMapStore = create<MapState>((set) => ({
  ...initialState,
  
  setMap: (map) => set({ map }),
  
  setSelectedPolygon: (selectedPolygon, areaHectares) => set({ 
    selectedPolygon,
    selectedAreaHectares: areaHectares ?? null,
  }),
  
  resetMap: () => set(initialState),
}));



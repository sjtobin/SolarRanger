'use client';

import { useEffect, useRef, useCallback } from 'react';
import MapboxDraw from '@mapbox/mapbox-gl-draw';
import area from '@turf/area';
import booleanValid from '@turf/boolean-valid';
import { useMapStore, MAP_CONFIG } from '@/stores/useMapStore';
import type { Polygon, Feature } from 'geojson';
import { toast } from 'sonner';

// Import Mapbox Draw CSS
import '@mapbox/mapbox-gl-draw/dist/mapbox-gl-draw.css';

export interface PolygonDrawerProps {
  map: mapboxgl.Map;
  onPolygonComplete?: (polygon: Polygon, areaHectares: number) => void;
  onPolygonUpdate?: (polygon: Polygon, areaHectares: number) => void;
  onPolygonDelete?: () => void;
  maxAreaHectares?: number;
  minAreaHectares?: number;
  maxVertices?: number;
  enabled?: boolean;
}

// Custom styles for the polygon
const DRAW_STYLES = [
  // Polygon fill - active
  {
    id: 'gl-draw-polygon-fill-active',
    type: 'fill',
    filter: ['all', ['==', 'active', 'true'], ['==', '$type', 'Polygon']],
    paint: {
      'fill-color': '#3B82F6',
      'fill-opacity': 0.3,
    },
  },
  // Polygon fill - inactive
  {
    id: 'gl-draw-polygon-fill-inactive',
    type: 'fill',
    filter: ['all', ['==', 'active', 'false'], ['==', '$type', 'Polygon']],
    paint: {
      'fill-color': '#3B82F6',
      'fill-opacity': 0.2,
    },
  },
  // Polygon outline - active
  {
    id: 'gl-draw-polygon-stroke-active',
    type: 'line',
    filter: ['all', ['==', 'active', 'true'], ['==', '$type', 'Polygon']],
    paint: {
      'line-color': '#3B82F6',
      'line-width': 3,
    },
  },
  // Polygon outline - inactive
  {
    id: 'gl-draw-polygon-stroke-inactive',
    type: 'line',
    filter: ['all', ['==', 'active', 'false'], ['==', '$type', 'Polygon']],
    paint: {
      'line-color': '#3B82F6',
      'line-width': 2,
    },
  },
  // Vertex point halos
  {
    id: 'gl-draw-polygon-and-line-vertex-halo-active',
    type: 'circle',
    filter: ['all', ['==', 'meta', 'vertex'], ['==', '$type', 'Point']],
    paint: {
      'circle-radius': 7,
      'circle-color': '#FFF',
    },
  },
  // Vertex points
  {
    id: 'gl-draw-polygon-and-line-vertex-active',
    type: 'circle',
    filter: ['all', ['==', 'meta', 'vertex'], ['==', '$type', 'Point']],
    paint: {
      'circle-radius': 5,
      'circle-color': '#3B82F6',
    },
  },
  // Midpoint
  {
    id: 'gl-draw-polygon-midpoint',
    type: 'circle',
    filter: ['all', ['==', 'meta', 'midpoint'], ['==', '$type', 'Point']],
    paint: {
      'circle-radius': 4,
      'circle-color': '#3B82F6',
    },
  },
  // Line during drawing
  {
    id: 'gl-draw-line-active',
    type: 'line',
    filter: ['all', ['==', '$type', 'LineString'], ['!=', 'mode', 'static']],
    paint: {
      'line-color': '#3B82F6',
      'line-dasharray': [0.5, 2],
      'line-width': 2,
    },
  },
];

/**
 * PolygonDrawer Component
 * Integrates Mapbox GL Draw for creating assessment area polygons.
 * Calculates area in hectares and validates against limits.
 */
export function PolygonDrawer({
  map,
  onPolygonComplete,
  onPolygonUpdate,
  onPolygonDelete,
  maxAreaHectares = 100,
  minAreaHectares = 0.01,
  maxVertices = 5,
  enabled = true,
}: PolygonDrawerProps) {
  const drawRef = useRef<MapboxDraw | null>(null);
  
  // Use refs to hold the latest callback values without causing re-renders
  const onPolygonCompleteRef = useRef(onPolygonComplete);
  const onPolygonUpdateRef = useRef(onPolygonUpdate);
  const onPolygonDeleteRef = useRef(onPolygonDelete);
  const maxAreaHectaresRef = useRef(maxAreaHectares);
  const minAreaHectaresRef = useRef(minAreaHectares);
  const maxVerticesRef = useRef(maxVertices);
  
  // Keep refs up to date
  useEffect(() => {
    onPolygonCompleteRef.current = onPolygonComplete;
    onPolygonUpdateRef.current = onPolygonUpdate;
    onPolygonDeleteRef.current = onPolygonDelete;
    maxAreaHectaresRef.current = maxAreaHectares;
    minAreaHectaresRef.current = minAreaHectares;
    maxVerticesRef.current = maxVertices;
  }, [onPolygonComplete, onPolygonUpdate, onPolygonDelete, maxAreaHectares, minAreaHectares, maxVertices]);

  // Calculate area in hectares from a GeoJSON feature
  const calculateAreaHectares = useCallback((feature: Feature<Polygon>): number => {
    // @turf/area returns area in square meters
    const areaM2 = area(feature);
    // Convert to hectares (1 hectare = 10,000 m²)
    return areaM2 / 10000;
  }, []);



  // Initialize MapboxDraw - only when map or enabled changes
  useEffect(() => {
    if (!map || !enabled) return;

    // Create draw control
    const draw = new MapboxDraw({
      displayControlsDefault: false,
      controls: {
        polygon: true,
        trash: true,
      },
      defaultMode: 'simple_select',
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      styles: DRAW_STYLES as any,
    });

    drawRef.current = draw;

    // Add control to map
    map.addControl(draw, 'top-left');

    // Restore existing polygon from store if exists
    const { selectedPolygon } = useMapStore.getState();
    if (selectedPolygon) {
      const feature: Feature<Polygon> = {
        id: 'restored-polygon',
        type: 'Feature',
        properties: {},
        geometry: selectedPolygon,
      };

      // Restore polygon after map becomes idle (all rendering complete)
      const restorePolygon = () => {
        // Check if draw control is still valid
        if (!draw) return;
        
        try {
          const featureIds = draw.add(feature);
          
          // Auto-select the restored polygon (so trash button works like newly drawn)
          if (featureIds && featureIds.length > 0) {
            draw.changeMode('simple_select', { featureIds });
          }
          
          // Fly to the polygon location
          const coords = selectedPolygon.coordinates[0];
          const centerLng = coords.reduce((sum, c) => sum + c[0], 0) / coords.length;
          const centerLat = coords.reduce((sum, c) => sum + c[1], 0) / coords.length;
          
          map.flyTo({
            center: [centerLng, centerLat],
            zoom: 16,
            duration: 1000,
          });
        } catch (e) {
          console.warn('Failed to restore polygon:', e);
        }
      };

      // Use 'idle' event - fires when map has finished all rendering
      // This ensures MapboxDraw has fully initialized its sources
      map.once('idle', restorePolygon);
    }

    // Handle draw.create event
    const handleDrawCreate = (e: { features: Feature[] }) => {
      const feature = e.features[0] as Feature<Polygon>;
      if (!feature || feature.geometry.type !== 'Polygon') return;

      const coordinates = feature.geometry.coordinates[0];
      const areaHectares = calculateAreaHectares(feature);




      // Check vertex count (coordinates length includes the closing point, so we check > maxVertices + 1)
      if (coordinates.length > maxVerticesRef.current + 1) {
        if (drawRef.current && feature.id) {
          drawRef.current.delete(feature.id as string);
        }
        toast.error('Too many corners', { 
          description: `Please limit your area to ${maxVerticesRef.current} corners for better processing.` 
        });
        return;
      }

      // Delete all other features (only allow one polygon at a time)
      const allFeatures = draw.getAll();
      allFeatures.features.forEach((f) => {
        if (f.id !== feature.id) {
          draw.delete(f.id as string);
        }
      });
      
      // Validate polygon
      if (!booleanValid(feature)) {
        if (drawRef.current && feature.id) {
          drawRef.current.delete(feature.id as string);
        }
        toast.error('Invalid Polygon', { description: 'The polygon intersects with itself. Please draw a simple shape.' });
        return;
      }
      
      if (areaHectares > maxAreaHectaresRef.current) {
        if (drawRef.current && feature.id) {
          drawRef.current.delete(feature.id as string);
        }
        toast.error('Area too large', { 
          description: `Maximum area is ${maxAreaHectaresRef.current} hectares (current: ${areaHectares.toFixed(2)} ha)` 
        });
        return;
      }

      // Helper to format area for display
      const formatArea = (ha: number) => {
        if (ha < 0.1) {
          return `${Math.round(ha * 10000)} m² (${ha.toFixed(4)} ha)`;
        }
        return `${ha.toFixed(2)} ha`;
      };

      if (areaHectares < minAreaHectaresRef.current) {
        if (drawRef.current && feature.id) {
          drawRef.current.delete(feature.id as string);
        }
        toast.error('Area too small', { 
          description: `Minimum area is ${minAreaHectaresRef.current} ha (current: ${formatArea(areaHectares)})` 
        });
        return;
      }

      // Warning for small areas (0.01 - 0.09 ha) where data might be less accurate
      const warningThreshold = 0.09;
      if (areaHectares >= minAreaHectaresRef.current && areaHectares < warningThreshold) {
        toast.warning('Small area detected', {
          description: `Data accuracy may be lower for areas under 0.09 ha due to resolution limits. (Current: ${formatArea(areaHectares)})`,
          duration: 10000,
        });
      }
      
      const bounds = MAP_CONFIG.maxBounds;
      const coords = feature.geometry.coordinates[0];
      const isWithinBounds = coords.every(
        (coord) =>
          coord[0] >= bounds[0][0] &&
          coord[0] <= bounds[1][0] &&
          coord[1] >= bounds[0][1] &&
          coord[1] <= bounds[1][1]
      );
      
      if (!isWithinBounds) {
        if (drawRef.current && feature.id) {
          drawRef.current.delete(feature.id as string);
        }
        toast.error('Invalid Area', { description: 'Polygon must be within Germany bounds' });
        return;
      }

      // Update store - use getState to avoid dependency on hook
      useMapStore.getState().setSelectedPolygon(feature.geometry, areaHectares);

      // Call callback using ref
      onPolygonCompleteRef.current?.(feature.geometry, areaHectares);
    };

    // Handle draw.update event
    const handleDrawUpdate = (e: { features: Feature[] }) => {
      const feature = e.features[0] as Feature<Polygon>;
      if (!feature || feature.geometry.type !== 'Polygon') return;

      const areaHectares = calculateAreaHectares(feature);
      
      // Basic validation
      if (!booleanValid(feature)) {
        console.warn('Updated polygon is invalid');
        return;
      }

      // Update store
      useMapStore.getState().setSelectedPolygon(feature.geometry, areaHectares);

      // Call callback using ref
      onPolygonUpdateRef.current?.(feature.geometry, areaHectares);
    };

    // Handle draw.delete event
    const handleDrawDelete = () => {
      // Clear from store
      useMapStore.getState().setSelectedPolygon(null);

      // Call callback using ref
      onPolygonDeleteRef.current?.();
    };

    // Add event listeners
    map.on('draw.create', handleDrawCreate);
    map.on('draw.update', handleDrawUpdate);
    map.on('draw.delete', handleDrawDelete);

    // Cleanup
    return () => {
      map.off('draw.create', handleDrawCreate);
      map.off('draw.update', handleDrawUpdate);
      map.off('draw.delete', handleDrawDelete);
      
      if (drawRef.current) {
        try {
          map.removeControl(drawRef.current);
        } catch {
          // Control might already be removed
        }
        drawRef.current = null;
      }
    };
  }, [map, enabled, calculateAreaHectares]); // Removed callback dependencies!

  // This is a headless component - no UI to render
  return null;
}

export default PolygonDrawer;

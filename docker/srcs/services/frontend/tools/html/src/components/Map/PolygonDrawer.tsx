'use client';

import { useEffect, useRef, useCallback } from 'react';
import MapboxDraw from '@mapbox/mapbox-gl-draw';
import area from '@turf/area';
import booleanValid from '@turf/boolean-valid';
import { useMapStore, MAP_CONFIG } from '@/stores/useMapStore';
import type { Polygon, Feature } from 'geojson';
import { toast } from 'sonner';
import { useTranslations } from 'next-intl';

export interface PolygonDrawerProps {
  map: mapboxgl.Map;
  onPolygonComplete?: (polygon: Polygon, areaHectares: number) => void;
  onPolygonUpdate?: (polygon: Polygon, areaHectares: number) => void;
  onPolygonDelete?: () => void;
  maxAreaHectares?: number;
  minAreaHectares?: number;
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
  maxAreaHectares = 1000,
  minAreaHectares = 0.01,
  enabled = true,
}: PolygonDrawerProps) {
  const t = useTranslations('map');
  const drawRef = useRef<MapboxDraw | null>(null);
  
  // Use refs to hold the latest callback values without causing re-renders
  const onPolygonCompleteRef = useRef(onPolygonComplete);
  const onPolygonUpdateRef = useRef(onPolygonUpdate);
  const onPolygonDeleteRef = useRef(onPolygonDelete);
  const maxAreaHectaresRef = useRef(maxAreaHectares);
  const minAreaHectaresRef = useRef(minAreaHectares);
  
  // Keep refs up to date
  useEffect(() => {
    onPolygonCompleteRef.current = onPolygonComplete;
    onPolygonUpdateRef.current = onPolygonUpdate;
    onPolygonDeleteRef.current = onPolygonDelete;
    maxAreaHectaresRef.current = maxAreaHectares;
    minAreaHectaresRef.current = minAreaHectares;
  }, [onPolygonComplete, onPolygonUpdate, onPolygonDelete, maxAreaHectares, minAreaHectares]);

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

    // Create draw control with custom modes to disable dragging
    const modes = MapboxDraw.modes;
    
    // Disable dragging the entire feature in simple_select
    const customSimpleSelect = {
      ...modes.simple_select,
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      onDrag: function(state: any, e: any) {
        // Do nothing on drag to prevent moving the polygon
        if (state.dragMoving) return;
        // Call original onDrag but without the movement logic if necessary
        // In simple_select, onDrag handles moving the feature. By doing nothing, we lock it.
      }
    };

    // Disable dragging the entire feature in direct_select (vertex editing mode)
    const customDirectSelect = {
      ...modes.direct_select,
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      onDrag: function(state: any, e: any) {
        // Only allow dragging if we are dragging a vertex, not the entire feature
        if (state.featureId && !state.dragVertex) {
          return; // Prevent dragging the whole feature
        }
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        return (modes.direct_select as any).onDrag.call(this, state, e);
      }
    };

    const draw = new MapboxDraw({
      displayControlsDefault: false,
      modes: {
        ...modes,
        simple_select: customSimpleSelect as any,
        direct_select: customDirectSelect as any,
      },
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

      const areaHectares = calculateAreaHectares(feature);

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
        toast.error(t('invalidPolygon'), { description: t('invalidPolygonDesc') });
        return;
      }
      
      if (areaHectares > maxAreaHectaresRef.current) {
        if (drawRef.current && feature.id) {
          drawRef.current.delete(feature.id as string);
        }
        toast.error(t('areaTooLarge'), { 
          description: t('areaTooLargeDesc', { max: maxAreaHectaresRef.current, current: areaHectares.toFixed(2) })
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

      // Mirror backend geometry validation:
      // - minimum area 0.01 ha
      // - minimum bbox side 5 m (prevents degenerate slivers)
      const ring = feature.geometry.coordinates[0];
      const lons = ring.map((c) => c[0]);
      const lats = ring.map((c) => c[1]);
      const west = Math.min(...lons);
      const east = Math.max(...lons);
      const south = Math.min(...lats);
      const north = Math.max(...lats);
      const meanLat = (north + south) / 2;
      const heightKm = (north - south) * 111.32;
      const widthKm = (east - west) * 111.32 * Math.cos((meanLat * Math.PI) / 180);
      const minSideKm = 0.005; // 5 m

      if (heightKm < minSideKm || widthKm < minSideKm) {
        if (drawRef.current && feature.id) {
          drawRef.current.delete(feature.id as string);
        }
        toast.error(t('areaTooNarrow'), {
          description: t('areaTooNarrowDesc', { minSide: 5, width: (widthKm * 1000).toFixed(1), height: (heightKm * 1000).toFixed(1) }),
        });
        return;
      }

      if (areaHectares < minAreaHectaresRef.current) {
        if (drawRef.current && feature.id) {
          drawRef.current.delete(feature.id as string);
        }
        toast.error(t('areaTooSmall'), {
          description: t('areaTooSmallDesc', { min: minAreaHectaresRef.current, current: formatArea(areaHectares) }),
        });
        return;
      }
      // --- END NEW BLOCK ---

      // Warning for small areas (0.01 - 0.09 ha) where data might be less accurate
      const warningThreshold = 0.09;
      if (areaHectares >= minAreaHectaresRef.current && areaHectares < warningThreshold) {
        toast.warning(t('smallAreaDetected'), {
          description: t('smallAreaDetectedDesc', { current: formatArea(areaHectares) }),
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
        toast.error(t('invalidArea'), { description: t('invalidAreaBoundsDesc') });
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
      const store = useMapStore.getState();
      store.setSelectedPolygon(null);
      store.setOverlayBBox(null);
      store.setLegend(null);
      store.setOverlayUrls(null);
      store.setDownloadUrl(null);
      store.setJobId(null);
      store.setJobStatus(null);
      store.setJobStats(null);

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

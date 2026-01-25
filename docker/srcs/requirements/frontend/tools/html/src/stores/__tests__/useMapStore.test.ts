import { renderHook, act } from '@testing-library/react';
import type { Polygon } from 'geojson';
import { useMapStore, MAP_CONFIG } from '../useMapStore';

describe('useMapStore', () => {
  // Reset store before each test
  beforeEach(() => {
    useMapStore.setState({
      map: null,
      selectedPolygon: null,
      selectedAreaHectares: null,
      assessmentAreas: [],
      activeLayer: 'solar',
      overlayOpacity: 0.6,
      showFeasibilityView: false,
      showSolarHeatMap: true,
      constraintsVisible: false,
      zoomLevel: MAP_CONFIG.defaultZoom,
      center: MAP_CONFIG.defaultCenter,
    });
  });

  describe('Initial State', () => {
    it('should have correct initial state', () => {
      const { result } = renderHook(() => useMapStore());
      
      expect(result.current.map).toBeNull();
      expect(result.current.selectedPolygon).toBeNull();
      expect(result.current.assessmentAreas).toEqual([]);
      expect(result.current.activeLayer).toBe('solar'); // Default for zero-click experience
      expect(result.current.overlayOpacity).toBe(0.6);
      expect(result.current.showFeasibilityView).toBe(false);
      expect(result.current.showSolarHeatMap).toBe(true); // Default enabled
      expect(result.current.constraintsVisible).toBe(false);
      expect(result.current.zoomLevel).toBe(MAP_CONFIG.defaultZoom);
      expect(result.current.center).toEqual(MAP_CONFIG.defaultCenter);
    });
  });

  describe('MAP_CONFIG', () => {
    it('should have correct Germany-centric defaults', () => {
      expect(MAP_CONFIG.defaultCenter).toEqual([13.4, 52.52]); // Berlin
      expect(MAP_CONFIG.defaultZoom).toBe(6);
      expect(MAP_CONFIG.constraintZoomThreshold).toBe(12);
    });
  });

  describe('setActiveLayer', () => {
    it('should update activeLayer', () => {
      const { result } = renderHook(() => useMapStore());
      
      act(() => {
        result.current.setActiveLayer('terrain');
      });

      expect(result.current.activeLayer).toBe('terrain');

      act(() => {
        result.current.setActiveLayer('satellite');
      });

      expect(result.current.activeLayer).toBe('satellite');
    });
  });

  describe('setOverlayOpacity', () => {
    it('should update overlay opacity', () => {
      const { result } = renderHook(() => useMapStore());
      
      act(() => {
        result.current.setOverlayOpacity(0.8);
      });

      expect(result.current.overlayOpacity).toBe(0.8);
    });
  });

  describe('toggleFeasibilityView', () => {
    it('should toggle feasibility view', () => {
      const { result } = renderHook(() => useMapStore());
      
      expect(result.current.showFeasibilityView).toBe(false);

      act(() => {
        result.current.toggleFeasibilityView();
      });

      expect(result.current.showFeasibilityView).toBe(true);

      act(() => {
        result.current.toggleFeasibilityView();
      });

      expect(result.current.showFeasibilityView).toBe(false);
    });
  });

  describe('toggleSolarHeatMap', () => {
    it('should toggle solar heat map', () => {
      const { result } = renderHook(() => useMapStore());
      
      expect(result.current.showSolarHeatMap).toBe(true);

      act(() => {
        result.current.toggleSolarHeatMap();
      });

      expect(result.current.showSolarHeatMap).toBe(false);

      act(() => {
        result.current.toggleSolarHeatMap();
      });

      expect(result.current.showSolarHeatMap).toBe(true);
    });
  });

  describe('setZoomLevel', () => {
    it('should update zoom level and constraints visibility', () => {
      const { result } = renderHook(() => useMapStore());
      
      // Below threshold - constraints should be hidden
      act(() => {
        result.current.setZoomLevel(10);
      });

      expect(result.current.zoomLevel).toBe(10);
      expect(result.current.constraintsVisible).toBe(false);

      // At threshold - constraints should be visible
      act(() => {
        result.current.setZoomLevel(12);
      });

      expect(result.current.zoomLevel).toBe(12);
      expect(result.current.constraintsVisible).toBe(true);

      // Above threshold - constraints should be visible
      act(() => {
        result.current.setZoomLevel(15);
      });

      expect(result.current.zoomLevel).toBe(15);
      expect(result.current.constraintsVisible).toBe(true);
    });
  });

  describe('setSelectedPolygon', () => {
    it('should set polygon and area', () => {
      const { result } = renderHook(() => useMapStore());
      
      const mockPolygon: Polygon = {
        type: 'Polygon',
        coordinates: [[[0, 0], [1, 0], [1, 1], [0, 1], [0, 0]]],
      };

      act(() => {
        result.current.setSelectedPolygon(mockPolygon, 100);
      });

      expect(result.current.selectedPolygon).toEqual(mockPolygon);
      expect(result.current.selectedAreaHectares).toBe(100);
    });

    it('should clear polygon', () => {
      const { result } = renderHook(() => useMapStore());
      
      act(() => {
        result.current.setSelectedPolygon(null);
      });

      expect(result.current.selectedPolygon).toBeNull();
      expect(result.current.selectedAreaHectares).toBeNull();
    });
  });

  describe('Assessment Areas', () => {
    const mockAssessmentArea = {
      id: '1',
      userId: 'user1',
      name: 'Test Area',
      description: null,
      areaHectares: 100,
      centerPoint: [13.4, 52.52] as [number, number],
      polygon: {
        type: 'Polygon' as const,
        coordinates: [[[0, 0], [1, 0], [1, 1], [0, 1], [0, 0]]],
      },
      solarData: null,
      windData: null,
      terrainData: null,
      status: 'pending' as const,
      createdAt: new Date().toISOString(),
      updatedAt: null,
      analyzedAt: null,
    };

    it('should add assessment area', () => {
      const { result } = renderHook(() => useMapStore());
      
      act(() => {
        result.current.addAssessmentArea(mockAssessmentArea);
      });

      expect(result.current.assessmentAreas).toHaveLength(1);
      expect(result.current.assessmentAreas[0]).toEqual(mockAssessmentArea);
    });

    it('should remove assessment area', () => {
      const { result } = renderHook(() => useMapStore());
      
      act(() => {
        result.current.setAssessmentAreas([mockAssessmentArea]);
      });

      expect(result.current.assessmentAreas).toHaveLength(1);

      act(() => {
        result.current.removeAssessmentArea('1');
      });

      expect(result.current.assessmentAreas).toHaveLength(0);
    });
  });

  describe('resetMap', () => {
    it('should reset all state to initial values', () => {
      const { result } = renderHook(() => useMapStore());
      
      // Modify some state
      act(() => {
        result.current.setActiveLayer('terrain');
        result.current.setOverlayOpacity(0.8);
        result.current.setZoomLevel(15);
      });

      // Reset
      act(() => {
        result.current.resetMap();
      });

      // Verify reset
      expect(result.current.activeLayer).toBe('solar');
      expect(result.current.overlayOpacity).toBe(0.6);
      expect(result.current.zoomLevel).toBe(MAP_CONFIG.defaultZoom);
    });
  });
});

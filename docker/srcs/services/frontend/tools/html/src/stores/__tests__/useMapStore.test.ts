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
    });
  });

  describe('Initial State', () => {
    it('should have correct initial state', () => {
      const { result } = renderHook(() => useMapStore());
      
      expect(result.current.map).toBeNull();
      expect(result.current.selectedPolygon).toBeNull();
      expect(result.current.selectedAreaHectares).toBeNull();
    });
  });

  describe('MAP_CONFIG', () => {
    it('should have correct Germany-centric defaults', () => {
      expect(MAP_CONFIG.defaultCenter).toEqual([13.4, 52.52]); // Berlin
      expect(MAP_CONFIG.defaultZoom).toBe(6);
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

  describe('resetStore', () => {
    it('should reset all state to initial values', () => {
      const { result } = renderHook(() => useMapStore());
      
      const mockPolygon: Polygon = {
        type: 'Polygon',
        coordinates: [[[0, 0], [1, 0], [1, 1], [0, 1], [0, 0]]],
      };

      // Modify some state
      act(() => {
        result.current.setSelectedPolygon(mockPolygon, 50);
      });

      expect(result.current.selectedPolygon).not.toBeNull();

      // Reset
      act(() => {
        result.current.resetStore();
      });

      // Verify reset
      expect(result.current.selectedPolygon).toBeNull();
      expect(result.current.selectedAreaHectares).toBeNull();
    });
  });
});



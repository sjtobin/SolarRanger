'use client';

import { useEffect, useState } from 'react';
import { PolygonDrawer } from './PolygonDrawer';
import { useMapStore } from '@/stores/useMapStore';
import type { Polygon } from 'geojson';
import { toast } from 'sonner';

/**
 * DrawingToolsWrapper Component
 * A client-side wrapper that integrates PolygonDrawer with the map instance from Zustand store.
 * This handles the SSR boundary and provides the map prop to PolygonDrawer.
 */
export function DrawingToolsWrapper() {
  const { map } = useMapStore();
  const [isReady, setIsReady] = useState(false);

  // Wait for map to be loaded and have required methods
  useEffect(() => {
    if (map && typeof map.addControl === 'function') {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setIsReady(true);
    } else {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setIsReady(false);
    }
  }, [map]);

  // Event handlers - can be extended to add toast notifications, etc.
  const handlePolygonComplete = (_polygon: Polygon, areaHectares: number) => {
    toast.success('Assessment Area Created', {
      description: `${areaHectares.toFixed(2)} hectares selected.`,
    });
  };

  const handlePolygonUpdate = () => {
    // Polygon updated - could add visual feedback here
  };

  const handlePolygonDelete = () => {
    toast.info('Assessment Area Removed');
  };

  // Don't render until map is ready
  if (!isReady || !map) {
    return null;
  }

  return (
    <PolygonDrawer
      map={map}
      onPolygonComplete={handlePolygonComplete}
      onPolygonUpdate={handlePolygonUpdate}
      onPolygonDelete={handlePolygonDelete}
      maxAreaHectares={1000}
      enabled={true}
    />
  );
}

export default DrawingToolsWrapper;

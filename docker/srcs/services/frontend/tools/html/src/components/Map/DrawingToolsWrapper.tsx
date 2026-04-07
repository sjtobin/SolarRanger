'use client';

import { useEffect, useState } from 'react';
import { PolygonDrawer } from './PolygonDrawer';
import { useMapStore } from '@/stores/useMapStore';
import type { Polygon } from 'geojson';
import { toast } from 'sonner';
import { useTranslations } from 'next-intl';

/**
 * DrawingToolsWrapper Component
 * A client-side wrapper that integrates PolygonDrawer with the map instance from Zustand store.
 * This handles the SSR boundary and provides the map prop to PolygonDrawer.
 */
export function DrawingToolsWrapper() {
  const t = useTranslations('map');
  const { map } = useMapStore();
  const [isReady, setIsReady] = useState(false);

  // Wait for map to be loaded and have required methods
  useEffect(() => {
    if (map && typeof map.addControl === 'function') {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setIsReady(true);
      window.__SOLARSCOUT_DRAWING_READY__ = true;
    } else {
      setIsReady(false);
      window.__SOLARSCOUT_DRAWING_READY__ = false;
    }
  }, [map]);

  // Event handlers - can be extended to add toast notifications, etc.
  const handlePolygonComplete = (_polygon: Polygon, areaHectares: number) => {
    toast.success(t('assessmentAreaCreated'), {
      description: t('hectaresSelected', { area: areaHectares.toFixed(2) }),
    });
  };

  const handlePolygonUpdate = () => {
    // Polygon updated - could add visual feedback here
  };

  const handlePolygonDelete = () => {
    toast.info(t('assessmentAreaRemoved'));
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
      minAreaHectares={0.01}
      enabled={true}
    />
  );
}

export default DrawingToolsWrapper;

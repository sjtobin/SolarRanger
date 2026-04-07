'use client';

import type { Polygon } from 'geojson';
import { useEffect } from 'react';
import { useMapStore } from '@/stores/useMapStore';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { validatePolygonFeature } from '@/components/Map/polygonValidation';

declare global {
  interface Window {
    __SOLARSCOUT_DRAWING_READY__?: boolean;
    __SOLARSCOUT_DRAW_READY__?: boolean;
    __SOLARSCOUT_MAP_LOADED__?: boolean;
    __SOLARSCOUT_MAP_ERROR__?: string | null;
    __SOLARSCOUT_E2E__?: {
      setSelectedPolygon: (polygon: Polygon, areaHectares: number) => void;
      setJobState: (jobId: string, status: string) => void;
      validateCandidatePolygon: (
        polygon: Polygon,
      ) => { accepted: boolean; areaHectares: number; errorKey: string | null; warningKey: string | null };
      getDebugState: () => {
        hasMap: boolean;
        mapLoaded: boolean;
        mapError: string | null;
        drawingReady: boolean;
        drawReady: boolean;
      };
      resetMapStore: () => void;
    };
  }
}

export function E2EBridge() {
  const t = useTranslations('map');

  useEffect(() => {
    window.__SOLARSCOUT_E2E__ = {
      setSelectedPolygon: (polygon, areaHectares) => {
        useMapStore.getState().setSelectedPolygon(polygon, areaHectares);
      },
      setJobState: (jobId, status) => {
        useMapStore.getState().setJobId(jobId);
        useMapStore.getState().setJobStatus(status);
      },
      getDebugState: () => ({
        hasMap: !!useMapStore.getState().map,
        mapLoaded: window.__SOLARSCOUT_MAP_LOADED__ ?? false,
        mapError: window.__SOLARSCOUT_MAP_ERROR__ ?? null,
        drawingReady: window.__SOLARSCOUT_DRAWING_READY__ ?? false,
        drawReady: window.__SOLARSCOUT_DRAW_READY__ ?? false,
      }),
      validateCandidatePolygon: (polygon) => {
        const feature = {
          type: 'Feature' as const,
          properties: {},
          geometry: polygon,
        };
        const validation = validatePolygonFeature(feature);
        const store = useMapStore.getState();

        if (!validation.valid) {
          store.setSelectedPolygon(null);
          store.setJobStatus(null);
          store.setJobErrorMessage(null);
          toast.error(t(validation.error.titleKey), {
            description: t(validation.error.descriptionKey, validation.error.params),
          });
          return {
            accepted: false,
            areaHectares: validation.areaHectares,
            errorKey: validation.error.titleKey,
            warningKey: null,
          };
        }

        if (validation.warning) {
          toast.warning(t(validation.warning.titleKey), {
            description: t(validation.warning.descriptionKey, validation.warning.params),
            duration: validation.warning.duration,
          });
        }

        store.setSelectedPolygon(polygon, validation.areaHectares);
        store.setJobStatus(null);
        store.setJobErrorMessage(null);
        return {
          accepted: true,
          areaHectares: validation.areaHectares,
          errorKey: null,
          warningKey: validation.warning?.titleKey ?? null,
        };
      },
      resetMapStore: () => {
        useMapStore.getState().resetStore();
      },
    };

    return () => {
      delete window.__SOLARSCOUT_MAP_LOADED__;
      delete window.__SOLARSCOUT_MAP_ERROR__;
      delete window.__SOLARSCOUT_DRAWING_READY__;
      delete window.__SOLARSCOUT_DRAW_READY__;
      delete window.__SOLARSCOUT_E2E__;
    };
  }, [t]);

  return null;
}

export default E2EBridge;

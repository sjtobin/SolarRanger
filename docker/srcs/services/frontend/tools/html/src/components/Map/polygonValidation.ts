'use client';

import area from '@turf/area';
import booleanValid from '@turf/boolean-valid';
import type { Feature, Polygon } from 'geojson';
import { MAP_CONFIG } from '@/stores/useMapStore';

export interface PolygonValidationMessage {
  titleKey: string;
  descriptionKey: string;
  params?: Record<string, string | number>;
  duration?: number;
}

export type PolygonValidationResult =
  | {
      valid: true;
      areaHectares: number;
      warning?: PolygonValidationMessage;
    }
  | {
      valid: false;
      areaHectares: number;
      error: PolygonValidationMessage;
    };

export function calculateAreaHectares(feature: Feature<Polygon>): number {
  return area(feature) / 10000;
}

function formatArea(hectares: number): string {
  if (hectares < 0.1) {
    return `${Math.round(hectares * 10000)} m² (${hectares.toFixed(4)} ha)`;
  }
  return `${hectares.toFixed(2)} ha`;
}

export function validatePolygonFeature(
  feature: Feature<Polygon>,
  options: { maxAreaHectares?: number; minAreaHectares?: number } = {},
): PolygonValidationResult {
  const maxAreaHectares = options.maxAreaHectares ?? 1000;
  const minAreaHectares = options.minAreaHectares ?? 0.01;
  const areaHectares = calculateAreaHectares(feature);

  if (!booleanValid(feature)) {
    return {
      valid: false,
      areaHectares,
      error: {
        titleKey: 'invalidPolygon',
        descriptionKey: 'invalidPolygonDesc',
      },
    };
  }

  if (areaHectares > maxAreaHectares) {
    return {
      valid: false,
      areaHectares,
      error: {
        titleKey: 'areaTooLarge',
        descriptionKey: 'areaTooLargeDesc',
        params: { max: maxAreaHectares, current: areaHectares.toFixed(2) },
      },
    };
  }

  const ring = feature.geometry.coordinates[0];
  const lons = ring.map((coord) => coord[0]);
  const lats = ring.map((coord) => coord[1]);
  const west = Math.min(...lons);
  const east = Math.max(...lons);
  const south = Math.min(...lats);
  const north = Math.max(...lats);
  const meanLat = (north + south) / 2;
  const heightKm = (north - south) * 111.32;
  const widthKm = (east - west) * 111.32 * Math.cos((meanLat * Math.PI) / 180);
  const minSideKm = 0.005;

  if (heightKm < minSideKm || widthKm < minSideKm) {
    return {
      valid: false,
      areaHectares,
      error: {
        titleKey: 'areaTooNarrow',
        descriptionKey: 'areaTooNarrowDesc',
        params: {
          minSide: 5,
          width: (widthKm * 1000).toFixed(1),
          height: (heightKm * 1000).toFixed(1),
        },
      },
    };
  }

  if (areaHectares < minAreaHectares) {
    return {
      valid: false,
      areaHectares,
      error: {
        titleKey: 'areaTooSmall',
        descriptionKey: 'areaTooSmallDesc',
        params: { min: minAreaHectares, current: formatArea(areaHectares) },
      },
    };
  }

  const bounds = MAP_CONFIG.maxBounds;
  const isWithinBounds = ring.every(
    (coord) =>
      coord[0] >= bounds[0][0] &&
      coord[0] <= bounds[1][0] &&
      coord[1] >= bounds[0][1] &&
      coord[1] <= bounds[1][1],
  );

  if (!isWithinBounds) {
    return {
      valid: false,
      areaHectares,
      error: {
        titleKey: 'invalidArea',
        descriptionKey: 'invalidAreaBoundsDesc',
      },
    };
  }

  if (areaHectares < 0.09) {
    return {
      valid: true,
      areaHectares,
      warning: {
        titleKey: 'smallAreaDetected',
        descriptionKey: 'smallAreaDetectedDesc',
        params: { current: formatArea(areaHectares) },
        duration: 10000,
      },
    };
  }

  return {
    valid: true,
    areaHectares,
  };
}

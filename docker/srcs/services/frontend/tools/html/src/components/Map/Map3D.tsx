"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import mapboxgl from "mapbox-gl";
import "mapbox-gl/dist/mapbox-gl.css";
import { useMapStore, MAP_CONFIG } from "@/stores/useMapStore";

interface Map3DProps {
  className?: string;
  onMapLoad?: (map: mapboxgl.Map) => void;
}

// Initial View State (Berlin/Germany)
const INITIAL_VIEW_STATE = {
  longitude: 13.405, // Berlin
  latitude: 52.52,
  zoom: 11,
  pitch: 45, // 3D tilt
  bearing: 0,
};

const POLYGON_SOURCE_ID = 'selected-polygon';
const POLYGON_FILL_LAYER_ID = 'selected-polygon-fill';
const POLYGON_OUTLINE_LAYER_ID = 'selected-polygon-outline';

export default function Map3D({ className, onMapLoad }: Map3DProps) {
  const t = useTranslations('map');
  const mapContainer = useRef<HTMLDivElement>(null);
  const map = useRef<mapboxgl.Map | null>(null);
  const [mapLoaded, setMapLoaded] = useState(false);
  const [mapError, setMapError] = useState<string | null>(null);
  const { setMap, downloadUrl, overlayUrls, overlayBBox, legend, selectedPolygon } = useMapStore();

  useEffect(() => {
    if (map.current) return;

    const token = process.env.NEXT_PUBLIC_MAPBOX_TOKEN;
    if (!token) {
      const msg = "Mapbox token is missing. Set NEXT_PUBLIC_MAPBOX_TOKEN before frontend build.";
      console.error(msg);
      setMapError(msg);
      return;
    }
    mapboxgl.accessToken = token;

    // get rid of CORS errors in firefox by completely blocking telemetry requests
    if (typeof window !== 'undefined' && !(window as any).__MAPBOX_TELEMETRY_PATCHED) {
      const originalFetch = window.fetch;
      window.fetch = async function(...args) {
        const url = typeof args[0] === 'string' ? args[0] : (args[0] instanceof Request ? args[0].url : '');
        if (url.includes('events.mapbox.com')) {
          return new Response(JSON.stringify({ status: 'blocked' }), { status: 200, headers: { 'Content-Type': 'application/json' } });
        }
        return originalFetch.apply(this, args);
      };

      const originalSendBeacon = navigator.sendBeacon;
      if (originalSendBeacon) {
        navigator.sendBeacon = function(url, data) {
          if (typeof url === 'string' && url.includes('events.mapbox.com')) {
            return true; // Pretend it succeeded
          }
          return originalSendBeacon.call(navigator, url, data);
        };
      }
      
      const originalOpen = XMLHttpRequest.prototype.open;
      XMLHttpRequest.prototype.open = function(method: string, url: string | URL, ...rest: any[]) {
        const urlString = typeof url === 'string' ? url : url.toString();
        if (urlString.includes('events.mapbox.com')) {
          // Point to a harmless local data URI to prevent the actual network request
          arguments[1] = 'data:application/json,{"status":"blocked"}';
        }
        return originalOpen.apply(this, arguments as any);
      };

      (window as any).__MAPBOX_TELEMETRY_PATCHED = true;
    }

    if (!mapContainer.current) return;

    if (!mapboxgl.supported()) {
      const msg = "WebGL is not available in this browser.";
      console.error(msg);
      setMapError(msg);
      return;
    }

    try {
      map.current = new mapboxgl.Map({
        container: mapContainer.current,
        style: MAP_CONFIG.style,
        center: [INITIAL_VIEW_STATE.longitude, INITIAL_VIEW_STATE.latitude],
        zoom: INITIAL_VIEW_STATE.zoom,
        pitch: INITIAL_VIEW_STATE.pitch,
        bearing: INITIAL_VIEW_STATE.bearing,
//        projection: 'globe',
        attributionControl: true,
//        antialias: true
      });
    } catch (error) {
      const msg =
	error instanceof Error ? error.message : "Failed to initialize WebGL.";
      console.error("Mapbox initialization error:", error);
      setMapError(msg);
      return;
    }

    map.current.on("load", () => {
      setMapError(null);
      setMapLoaded(true);
      if (map.current) {
        setMap(map.current);

//	// Add 3D terrain
//        map.current.addSource('mapbox-dem', {
//          'type': 'raster-dem',
//          'url': 'mapbox://mapbox.mapbox-terrain-dem-v1',
//          'tileSize': 512,
//          'maxzoom': 14
//        });
//
//	map.current.setTerrain({ 'source': 'mapbox-dem', 'exaggeration': 1.5 });
//
//        // Add Sky layer for atmosphere
//        map.current.addLayer({
//          'id': 'sky',
//          'type': 'sky',
//          'paint': {
//            'sky-type': 'atmosphere',
//            'sky-atmosphere-sun': [0.0, 90.0],
//            'sky-atmosphere-sun-intensity': 15
//          }
//        });

        if (onMapLoad) onMapLoad(map.current);
      }
    });
    map.current.on("error", (event) => {
      const msg = event?.error?.message ?? "Map failed to load.";
      console.error("Mapbox error:", msg);
      setMapError(msg);
    });

    return () => {
      if (map.current) {
        map.current.remove();
        map.current = null;
      }
    };
  }, [setMap, onMapLoad]);

  const [legendMode, setLegendMode] = useState<"local" | "absolute">("local");

  // Apply the job result overlay when a download URL is available.
  useEffect(() => {
    if (!map.current || !mapLoaded) return;

    const id = "solar-overlay";
    const activeDownloadUrl =
      legendMode === "absolute"
        ? (overlayUrls?.absolute ?? downloadUrl)
        : (overlayUrls?.local ?? downloadUrl);

    // Remove any existing overlay if inputs are missing.
    if (!activeDownloadUrl || !overlayBBox) {
      if (map.current.getLayer(id)) map.current.removeLayer(id);
      if (map.current.getSource(id)) map.current.removeSource(id);
      setMapError(null);
      return;
    }

    const { west, east, south, north } = overlayBBox;
    const absoluteUrl = new URL(activeDownloadUrl, window.location.origin).toString();

    // Replace overlay to avoid duplicates/stale bounds.
    if (map.current.getLayer(id)) map.current.removeLayer(id);
    if (map.current.getSource(id)) map.current.removeSource(id);
    setMapError(null);
    map.current.addSource(id, {
      type: "image",
      url: absoluteUrl,
      coordinates: [
        [west, north],
        [east, north],
        [east, south],
        [west, south],
      ],
    });

    map.current.addLayer({
      id,
      type: "raster",
      source: id,
      paint: { "raster-opacity": 0.7 },
    });
  }, [downloadUrl, overlayUrls, overlayBBox, mapLoaded, legendMode]);

  // Render selected polygon
  useEffect(() => {
    const clearPolygon = () => {
      if (!map.current || !mapLoaded) return;
      if (map.current.getLayer(POLYGON_FILL_LAYER_ID)) map.current.removeLayer(POLYGON_FILL_LAYER_ID);
      if (map.current.getLayer(POLYGON_OUTLINE_LAYER_ID)) map.current.removeLayer(POLYGON_OUTLINE_LAYER_ID);
      if (map.current.getSource(POLYGON_SOURCE_ID)) map.current.removeSource(POLYGON_SOURCE_ID);
    };

    if (!map.current || !mapLoaded || !selectedPolygon) {
      clearPolygon();
      return;
    }

    // Always clear existing before adding
    clearPolygon();

    map.current.addSource(POLYGON_SOURCE_ID, {
      type: 'geojson',
      data: {
        type: 'Feature',
        geometry: selectedPolygon,
        properties: {}
      }
    });

    map.current.addLayer({
      id: POLYGON_FILL_LAYER_ID,
      type: 'fill',
      source: POLYGON_SOURCE_ID,
      paint: {
        'fill-color': '#3b82f6',
        'fill-opacity': 0.2
      }
    });

    map.current.addLayer({
      id: POLYGON_OUTLINE_LAYER_ID,
      type: 'line',
      source: POLYGON_SOURCE_ID,
      paint: {
        'line-color': '#3b82f6',
        'line-width': 2
      }
    });

    // Fit map to polygon bounds
    const coords = selectedPolygon.coordinates[0];
    const bounds = coords.reduce((acc, coord) => {
      return acc.extend(coord as [number, number]);
    }, new mapboxgl.LngLatBounds(coords[0] as [number, number], coords[0] as [number, number]));

    map.current.fitBounds(bounds, {
      padding: 50,
      duration: 1000
    });

    // Simple cleanup on unmount or dependency change
    return () => clearPolygon();
  }, [selectedPolygon, mapLoaded]);

  const fmt = (v: number | null | undefined) =>
    v === null || v === undefined ? "?" : v.toFixed(2);

  return (
    <div className={`relative w-full h-full ${className}`}>
      <div ref={mapContainer} className="absolute inset-0 w-full h-full rounded-lg" />
      {!mapLoaded && !mapError && (
        <div className="absolute inset-0 flex items-center justify-center bg-background/80 backdrop-blur-sm z-10 text-primary">
          <span>{t('loadingMap')}</span>
        </div>
      )}
      {mapError && (
        <div className="absolute inset-0 flex items-center justify-center bg-background/85 backdrop-blur-sm z-10 text-destructive px-6 text-center">
          <span>{mapError}</span>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="px-4 py-2 rounded border border-border bg-background text-foreground"
          >
            Reload Map
          </button>	  
        </div>
      )}
        {legend && (
            <div className="absolute top-32 md:top-4 left-1/2 -translate-x-1/2 z-10 bg-background/90 backdrop-blur border border-border rounded-md px-3 py-2 text-xs text-foreground shadow">
            <div className="font-semibold mb-1">Legend</div>
            <div className="text-muted-foreground">Units: {legend.units}</div>
            <div className="mt-2 flex gap-2">
              <button
                type="button"
                onClick={() => setLegendMode("local")}
                className={`px-2 py-1 rounded border text-[10px] ${
                  legendMode === "local"
                    ? "bg-primary text-primary-foreground border-primary"
                    : "bg-background text-foreground border-border"
                }`}
              >
                Local
              </button>
              <button
                type="button"
                onClick={() => setLegendMode("absolute")}
                className={`px-2 py-1 rounded border text-[10px] ${
                  legendMode === "absolute"
                    ? "bg-primary text-primary-foreground border-primary"
                    : "bg-background text-foreground border-border"
                }`}
              >
                Absolute
              </button>
            </div>
          <div className="mt-2">
            <div
              className="h-2 w-40 rounded-sm border border-border"
              style={{ background: "linear-gradient(90deg, #2b83ba, #abdda4, #fdae61, #d7191c)" }}
            />
            {legendMode === "local" && legend.local && (
              <div className="mt-1 flex justify-between text-[10px] text-muted-foreground">
                <span>{fmt(legend.local.vmin)}</span>
                <span>{fmt(legend.local.vmax)}</span>
              </div>
            )}
            {legendMode === "absolute" && legend.absolute && (
              <div className="mt-1 flex justify-between text-[10px] text-muted-foreground">
                <span>{fmt(legend.absolute.vmin)}</span>
                <span>{fmt(legend.absolute.vmax)}</span>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

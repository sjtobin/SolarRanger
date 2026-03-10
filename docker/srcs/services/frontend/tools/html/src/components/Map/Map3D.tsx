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

export default function Map3D({ className, onMapLoad }: Map3DProps) {
  const t = useTranslations('map');
  const mapContainer = useRef<HTMLDivElement>(null);
  const map = useRef<mapboxgl.Map | null>(null);
  const [mapLoaded, setMapLoaded] = useState(false);
  const [mapError, setMapError] = useState<string | null>(null);
  const { setMap, downloadUrl, overlayUrls, overlayBBox, legend } = useMapStore();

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

    if (!mapContainer.current) return;

    map.current = new mapboxgl.Map({
      container: mapContainer.current,
      style: MAP_CONFIG.style,
      center: [INITIAL_VIEW_STATE.longitude, INITIAL_VIEW_STATE.latitude],
      zoom: INITIAL_VIEW_STATE.zoom,
      pitch: INITIAL_VIEW_STATE.pitch,
      bearing: INITIAL_VIEW_STATE.bearing,
      projection: 'globe',
      attributionControl: true,
      antialias: true
    });

    map.current.on("load", () => {
      setMapError(null);
      setMapLoaded(true);
      if (map.current) {
        setMap(map.current);

	// Add 3D terrain
        map.current.addSource('mapbox-dem', {
          'type': 'raster-dem',
          'url': 'mapbox://mapbox.mapbox-terrain-dem-v1',
          'tileSize': 512,
          'maxzoom': 14
        });

	map.current.setTerrain({ 'source': 'mapbox-dem', 'exaggeration': 1.5 });

        // Add Sky layer for atmosphere
        map.current.addLayer({
          'id': 'sky',
          'type': 'sky',
          'paint': {
            'sky-type': 'atmosphere',
            'sky-atmosphere-sun': [0.0, 90.0],
            'sky-atmosphere-sun-intensity': 15
          }
        });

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
      return;
    }

    const { west, east, south, north } = overlayBBox;
    const absoluteUrl = new URL(activeDownloadUrl, window.location.origin).toString();

    // Replace overlay to avoid duplicates/stale bounds.
    if (map.current.getLayer(id)) map.current.removeLayer(id);
    if (map.current.getSource(id)) map.current.removeSource(id);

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
        </div>
      )}
        {legend && (
            <div className="absolute top-4 left-1/2 -translate-x-1/2 z-10 bg-background/90 backdrop-blur border border-border rounded-md px-3 py-2 text-xs text-foreground shadow">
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

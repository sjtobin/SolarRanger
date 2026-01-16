"use client";

import { useEffect, useRef, useState } from "react";
import mapboxgl from "mapbox-gl";
import "mapbox-gl/dist/mapbox-gl.css";
import { useMapStore } from "@/stores/useMapStore";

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
  const mapContainer = useRef<HTMLDivElement>(null);
  const map = useRef<mapboxgl.Map | null>(null);
  const [mapLoaded, setMapLoaded] = useState(false);
  const { setMap } = useMapStore();

  useEffect(() => {
    if (map.current) return;

    const token = process.env.NEXT_PUBLIC_MAPBOX_TOKEN;
    if (!token) {
      console.error("Mapbox token is missing!");
      return;
    }
    mapboxgl.accessToken = token;

    if (!mapContainer.current) return;

    map.current = new mapboxgl.Map({
      container: mapContainer.current,
      style: "mapbox://styles/mapbox/dark-v11",
      center: [INITIAL_VIEW_STATE.longitude, INITIAL_VIEW_STATE.latitude],
      zoom: INITIAL_VIEW_STATE.zoom,
      pitch: INITIAL_VIEW_STATE.pitch,
      bearing: INITIAL_VIEW_STATE.bearing,
      projection: 'globe',
      attributionControl: true,
      antialias: true
    });

    map.current.on("load", () => {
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

        // --- REAL SOLAR LAYER (NASA AIRS - Proven Stable) ---
        // We revert to this AIRS layer because it yielded a successful render in previous tests (unlike MODIS).
        // It provides gap-free coverage and works well with linear resampling.
        // Data: AIRS L3 Surface Air Temp Daily Day, Date: 2023-07-15
        
        map.current.addSource('solar-source', {
          'type': 'raster',
          'tiles': [
             'https://gibs.earthdata.nasa.gov/wms/epsg3857/best/wms.cgi?SERVICE=WMS&REQUEST=GetMap&LAYERS=AIRS_L3_Surface_Air_Temperature_Daily_Day&VERSION=1.3.0&FORMAT=image/png&TRANSPARENT=true&WIDTH=256&HEIGHT=256&CRS=EPSG:3857&BBOX={bbox-epsg-3857}&TIME=2023-07-15'
          ],
          'tileSize': 256,
          'attribution': 'Data courtesy of NASA GIBS'
        });
        
        map.current.addLayer({
          'id': 'solar-layer',
          'type': 'raster',
          'source': 'solar-source',
          'paint': {
            'raster-opacity': 0.6,
            'raster-resampling': 'linear', // Turns blocky AIRS pixels into smooth gradients
            'raster-fade-duration': 0
          }
        });

        if (onMapLoad) onMapLoad(map.current);
      }
    });

    return () => {
        if (map.current) {
            map.current.remove();
            map.current = null;
        }
    };
  }, [setMap, onMapLoad]);


  // Better way with zustand hook usage inside component
  const showSolarHeatMap = useMapStore((state) => state.showSolarHeatMap);
  useEffect(() => {
      if (!map.current || !mapLoaded) return;
      if (map.current.getLayer('solar-layer')) {
          map.current.setLayoutProperty('solar-layer', 'visibility', showSolarHeatMap ? 'visible' : 'none');
      }
  }, [mapLoaded, showSolarHeatMap]);

  return (
    <div className={`relative w-full h-full ${className}`}>
      <div ref={mapContainer} className="absolute inset-0 w-full h-full rounded-lg" />
      {!mapLoaded && (
        <div className="absolute inset-0 flex items-center justify-center bg-background/80 backdrop-blur-sm z-10 text-primary">
            <span>Loading Map...</span>
        </div>
      )}
    </div>
  );
}

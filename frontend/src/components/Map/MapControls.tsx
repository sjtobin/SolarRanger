"use client";

import { useEffect } from "react";
import mapboxgl from "mapbox-gl";
import { useMapStore } from "@/stores/useMapStore";

export default function MapControls() {
  const { map } = useMapStore();

  useEffect(() => {
    if (!map) return;

    // Add navigation controls (zoom, rotate, pitch)
    if (!map.hasControl("navigation")) {
        const nav = new mapboxgl.NavigationControl({
            visualizePitch: true,
        });
        map.addControl(nav, "top-right");
    }

    // Add geolocate control (find my location)
    if (!map.hasControl("geolocate")) {
        const geolocate = new mapboxgl.GeolocateControl({
            positionOptions: {
                enableHighAccuracy: true
            },
            trackUserLocation: true,
            showUserHeading: true
        });
        map.addControl(geolocate, "top-right");
    }

    // Add scale control
    if (!map.hasControl("scale")) {
        const scale = new mapboxgl.ScaleControl({
            maxWidth: 80,
            unit: 'metric'
        });
        map.addControl(scale, "bottom-right");
    }

    // Mark controls as added to prevent duplicates (rudimentary check, Mapbox handles this mostly)

  }, [map]);

  return null; // This component handles side effects on the map instance
}

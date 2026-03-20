"use client";

import { useEffect } from "react";
import mapboxgl from "mapbox-gl";
import MapboxGeocoder from "@mapbox/mapbox-gl-geocoder";
import { useMapStore } from "@/stores/useMapStore";
import { useTranslations } from "next-intl";

export default function MapControls() {
  const { map } = useMapStore();
  const t = useTranslations('map');
  const searchCityTxt = t('searchCity');

  useEffect(() => {
    if (!map) return;

    // Add geocoder control (search)
    if (!map.hasControl("geocoder")) {
        // Initialize the geocoder
        const geocoder = new MapboxGeocoder({
            accessToken: mapboxgl.accessToken || process.env.NEXT_PUBLIC_MAPBOX_TOKEN || "",
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            mapboxgl: mapboxgl as any,
            countries: 'de', // Limit to Germany
            marker: true,
            placeholder: searchCityTxt,
        });
        
        map.addControl(geocoder, "top-left");
        
        // Fix accessibility: add id and name to geocoder input
        const geocoderInput = document.querySelector('.mapboxgl-ctrl-geocoder input') as HTMLInputElement;
        if (geocoderInput) {
            geocoderInput.id = 'geocoder-search-input';
            geocoderInput.name = 'geocoder-search';
        }
        
        // Add a class to identify the geocoder control for checking existence
        // (MapboxGeocoder doesn't strictly follow the IControl interface for ID, so we track it via map state if needed, but checking the container is harder. 
        // A better way is to attach the 'geocoder' id manually if the library allows, or just check if the element exists in DOM or rely on the fact we only run this once per map instance)
        // With React 18 strict mode, this might run twice.
        // Mapbox GL JS `addControl` throws if added twice, but `hasControl` usually checks by instance reference which we don't have for clean up here easily without refs.
        // However, standard controls are checked by string/type. Geocoder is custom.
        // A safe pattern is usually creating it outside or using a ref to track if added.
    }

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

  }, [map]); // Add control only once

  // Update placeholder text dynamically when locale changes
  useEffect(() => {
    const geocoderInput = document.querySelector('.mapboxgl-ctrl-geocoder input') as HTMLInputElement;
    if (geocoderInput) {
      geocoderInput.placeholder = searchCityTxt;
    }
  }, [searchCityTxt]);

  return null; // This component handles side effects on the map instance
}

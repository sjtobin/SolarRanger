//"use client";
//
//export default function TestPage() {
//  const sendData = async () => {
//    await fetch("/api/items/0", {
//      method: "PUT",
//      headers: { "Content-Type": "application/json" },
//      body: JSON.stringify({
//        user_id: "0",
//        data: JSON.stringify({
//          north: { lat: 51.52 },
//          east: { lng: -0.01 },
//          south: { lat: 51.48 },
//          west: { lng: -0.17 },
//        }),
//      }),
//    });
//  };
//
//  return (
//    <div style={{ padding: 20 }}>
//      <h1>Backend Test Page</h1>
//
//      <button onClick={sendData}>Send test data</button>
//    </div>
//  );
//}
"use client";
import { useEffect, useRef, useState } from "react";

export default function TestPage() {
  const [coordinates, setCoordinates] = useState(null);
  const [jobId, setJobId] = useState<string | null>(null);
  const [jobStatus, setJobStatus] = useState<string | null>(null);
  const [downloadUrl, setDownloadUrl] = useState<string | null>(null);
  const mapRef = useRef<any | null>(null);
  const overlayRef = useRef<any | null>(null);

  useEffect(() => {
    // Dynamically load Leaflet CSS
    const leafletCSS = document.createElement("link");
    leafletCSS.rel = "stylesheet";
    leafletCSS.href = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css";
    leafletCSS.integrity = "sha256-p4NxAoJBhIIN+hmNHrzRCf9tD/miZyoHS5obTRR9BMY=";
    leafletCSS.crossOrigin = "";
    document.head.appendChild(leafletCSS);

    const drawCSS = document.createElement("link");
    drawCSS.rel = "stylesheet";
    drawCSS.href = "https://unpkg.com/leaflet-draw@1.0.4/dist/leaflet.draw.css";
    document.head.appendChild(drawCSS);

    // Dynamically load Leaflet JS
    const leafletScript = document.createElement("script");
    leafletScript.src = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.js";
    leafletScript.integrity = "sha256-20nQCchB9co0qIjJZRGuk2/Z9VM+kNiyxNV1lvTlZBo=";
    leafletScript.crossOrigin = "";
    
    leafletScript.onload = () => {
      const drawScript = document.createElement("script");
      drawScript.src = "https://unpkg.com/leaflet-draw@1.0.4/dist/leaflet.draw.js";
      
      drawScript.onload = () => {
        initMap();
      };
      
      document.body.appendChild(drawScript);
    };
    
    document.body.appendChild(leafletScript);

    function initMap() {
      const L = window.L;
      const map = L.map('map').setView([51.505, -0.09], 13);
      mapRef.current = map;

      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution: '&copy; <a href="http://www.openstreetmap.org/copyright">OpenStreetMap</a>'
      }).addTo(map);

      const items = new L.FeatureGroup();
      map.addLayer(items);

      const drawControl = new L.Control.Draw({
        draw: {
          rectangle: true,
          polygon: false,
          circle: false,
          marker: false,
          polyline: false,
          circlemarker: false
        },
        edit: {
          featureGroup: items,
          edit: false
        }
      });
      
      map.addControl(drawControl);

      map.on(L.Draw.Event.CREATED, function(e) {
        items.clearLayers();
        const layer = e.layer;
        items.addLayer(layer);
        
        const bounds = layer.getBounds();
        const ne = bounds.getNorthEast();
        const sw = bounds.getSouthWest();
        
        const coords = {
          north: { lat: parseFloat(ne.lat.toFixed(6)) },
          east: { lng: parseFloat(ne.lng.toFixed(6)) },
          south: { lat: parseFloat(sw.lat.toFixed(6)) },
          west: { lng: parseFloat(sw.lng.toFixed(6)) }
        };
        
        setCoordinates(coords);
      });
    }

    return () => {
      // Cleanup
      const mapDiv = document.getElementById('map');
      if (mapDiv) mapDiv.innerHTML = '';
    };
  }, []);

  useEffect(() => {
    if (!jobId) return;

    const id = setInterval(async () => {
      const res = await fetch(`/api/jobs/${jobId}`);
      const data = await res.json();
      setJobStatus(data.status);

      if (["SUCCEEDED", "FAILED", "CANCELLED"].includes(data.status)) {
        clearInterval(id);
        if (data.status === "SUCCEEDED") {
          const r = await fetch(`/api/jobs/${jobId}/results`);
          const rd = await r.json();
//          const first = rd.artifacts?.[0];
//          if (first?.download_url) setDownloadUrl(first.download_url);
          const overlay = rd.artifacts?.find((a: any) => a.name === "overlay_local.png");
          if (overlay?.download_url) setDownloadUrl(overlay.download_url);
        }
      }
    }, 5000);

    return () => clearInterval(id);
  }, [jobId]);

  useEffect(() => {
    if (!downloadUrl || !coordinates) return;
    const L = (window as any).L;
    if (!L || !mapRef.current) return;

    if (overlayRef.current) {
      mapRef.current.removeLayer(overlayRef.current);
      overlayRef.current = null;
    }

    const bounds = L.latLngBounds(
      [coordinates.south.lat, coordinates.west.lng],
      [coordinates.north.lat, coordinates.east.lng]
    );

    const absoluteUrl = new URL(downloadUrl, window.location.origin).toString();
    overlayRef.current = L.imageOverlay(absoluteUrl, bounds, { opacity: 0.7 });
    overlayRef.current.addTo(mapRef.current);
  }, [downloadUrl, coordinates]);

  const sendData = async () => {
    if (!coordinates) {
      alert("Please draw a rectangle on the map first!");
      return;
    }

    try {
//      const response = await fetch("/api/items/0", {
//        method: "PUT",
//        headers: { "Content-Type": "application/json" },
//        body: JSON.stringify({
//          user_id: "0",
//          data: JSON.stringify(coordinates),
//        }),
//      });
      const response = await fetch("/api/jobs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bbox: {
            north: coordinates.north.lat,
            east: coordinates.east.lng,
            south: coordinates.south.lat,
            west: coordinates.west.lng,
          },
        }),
      });

      const data = await response.json();
      setJobId(data.job_id);
      setJobStatus(data.status);

      if (response.ok) {
        alert("Data sent successfully!");
      } else {
        alert("Failed to send data");
      }
    } catch (error) {
      console.error("Error:", error);
      alert("Error sending data");
    }
  };

  return (
    <div style={{ padding: 20 }}>
      <h1>Map Coordinate Selector</h1>
      <div id="map" style={{ height: 500, border: "2px solid #ddd", marginBottom: 15 }}></div>
      <div style={{ padding: 15, background: "#f5f5f5", marginBottom: 15 }}>
        <p>Use the rectangle tool in the top-left of the map to draw a rectangle</p>
        {coordinates ? (
          <pre>{JSON.stringify(coordinates, null, 2)}</pre>
        ) : (
          <p>Draw a rectangle to see coordinates</p>
        )}
	{jobStatus &&
	  <p>Job status: {jobStatus}</p>
	}
      	{downloadUrl && (
	  <p> Download: <a href={downloadUrl}>artifact</a> </p>
        )}
      </div>
      <button onClick={sendData} style={{ padding: "10px 20px", fontSize: 16 }}>
        Send coordinates to API
      </button>
    </div>
  );
}

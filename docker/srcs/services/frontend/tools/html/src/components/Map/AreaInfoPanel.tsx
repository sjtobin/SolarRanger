'use client';

import { useEffect } from 'react';
import { useMapStore } from '@/stores/useMapStore';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { X, MapPin, Square, Activity } from 'lucide-react';
import { useParams, useRouter } from 'next/navigation';

/**
 * AreaInfoPanel Component
 * Displays information about the currently selected polygon area.
 * Shows area in hectares and acres, with option to clear selection.
 * Allows user to start analysis on the selected area.
 */
export function AreaInfoPanel() {
  const { selectedPolygon, selectedAreaHectares, setSelectedPolygon, map,
	  jobId, jobStatus, downloadUrl, setJobId, setJobStatus,
      	  setDownloadUrl, overlayBBox, setOverlayBBox } = useMapStore();
  const router = useRouter();
  const params = useParams();
  const locale = params.locale as string;
  
  const computeBBox = (polygon: GeoJSON.Polygon) => {
    const coords = polygon.coordinates[0];
    const lons = coords.map((c) => c[0]);
    const lats = coords.map((c) => c[1]);
    return {
      west: Math.min(...lons),
      east: Math.max(...lons),
      south: Math.min(...lats),
      north: Math.max(...lats),
    }
  };

  const handleClear = () => {
    // Clear from MapboxDraw if exists
    if (map) {
      // Find and clear MapboxDraw
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const drawControl = (map as any)._controls?.find(
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        (control: any) => control.deleteAll
      );
      if (drawControl) {
        drawControl.deleteAll();
      }
    }
    // Clear from Zustand
    setSelectedPolygon(null);
    setOverlayBBox(null);
  };

/*
  const handleAnalyze = () => {
    // Navigate to dashboard with area size and center coordinates
    const query = new URLSearchParams();
    query.set('area', selectedAreaHectares.toFixed(2));
    query.set('lat', centerLat.toFixed(4));
    query.set('lng', centerLng.toFixed(4));
    
    router.push(`/${locale}/dashboard?${query.toString()}`);
  };
*/

  const runAnalysis = async () => {
    if (!selectedPolygon) return;

    const bbox = computeBBox(selectedPolygon);

    setJobStatus("QUEUED");
    setDownloadUrl(null);
    setOverlayBBox(null);

/*    
    const res = await fetch("/api/jobs", {
          method: "POST",
          headers: { "Content-Type" : "application/json" },
          body: JSON.stringify({ bbox }),
    });
*/

    const res = await fetch("/api/jobs", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
//        bbox,
        polygon: selectedPolygon, // include polygon
      }),
    }); 

    const data = await res.json();
    setJobId(data.job_id);
    setJobStatus(data.status);
  };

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
          const overlay = rd.artifacts?.find((a: any) => a.name === "overlay_local.png");
          if (overlay?.download_url) setDownloadUrl(overlay.download_url);
//              // use backend bbox for placement
//              const b = rd.metadata?.overlay_bbox_4326 || rd.metadata?.bbox_display_4326;
	      // use requested display bbox for placement
	      const b = rd.metadata?.bbox_display_4326;
              if (b) setOverlayBBox(b);
        }
      }
    }, 5000);

    return () => clearInterval(id);
  }, [jobId]);

  // Don't render if no polygon is selected
  if (!selectedPolygon || selectedAreaHectares === null) {
    return null;
  }

  // Convert hectares to acres (1 hectare = 2.471 acres)
  const areaAcres = selectedAreaHectares * 2.471;

  // Get center point of polygon for display
  const coords = selectedPolygon.coordinates[0];
  const centerLng = coords.reduce((sum, c) => sum + c[0], 0) / coords.length;
  const centerLat = coords.reduce((sum, c) => sum + c[1], 0) / coords.length;

  return (
    <Card className="absolute bottom-20 left-4 right-4 md:left-auto md:right-4 md:w-72 bg-background/90 backdrop-blur p-3 md:p-4 rounded-lg border border-border shadow-lg z-10 transition-all">
      {/* Header */}
      <div className="flex items-center justify-between mb-1">
        <div className="flex items-center gap-2">
          <Square className="w-4 h-4 text-primary" />
          <h3 className="text-sm font-semibold">Selected Area</h3>
        </div>
        <Button 
          variant="ghost" 
          size="icon" 
          className="h-6 w-6"
          onClick={handleClear}
          aria-label="Clear selection"
        >
          <X className="w-4 h-4" />
        </Button>
      </div>

      {/* Area Information */}
      <div className="space-y-2 md:space-y-3">
        {/* Area Size */}
        <div className="bg-surface-dark rounded-lg p-2 md:p-3">
          <p className="text-[10px] md:text-xs text-muted-foreground mb-1">Area Size</p>
          <div className="flex items-baseline gap-2">
            <span className="text-xl md:text-2xl font-bold text-primary">
              {selectedAreaHectares.toFixed(2)}
            </span>
            <span className="text-xs md:text-sm text-muted-foreground">hectares</span>
          </div>
          <p className="text-[10px] md:text-xs text-muted-foreground mt-0.5">
            ({areaAcres.toFixed(2)} acres)
          </p>
	  {jobStatus && <p className="text-xs text-muted-foreground">Job status: {jobStatus}</p>}
        </div>

        {/* Center Coordinates & Vertices */}
        <div className="flex justify-between items-center text-[10px] md:text-xs text-muted-foreground">
          <div className="flex items-center gap-2">
             <MapPin className="w-3 h-3" />
             <span>
               {centerLat.toFixed(4)}, {centerLng.toFixed(4)}
             </span>
          </div>
          <span>{coords.length - 1} pts</span>
        </div>

        {/* Analyze Button */}
        <Button 
          className="w-full mt-1" 
          variant="default"
          size="sm"
//          onClick={handleAnalyze}
	  onClick={runAnalysis}
        >
          <Activity className="mr-2 h-4 w-4" />
          Analyze Solar Potential
        </Button>
      </div>
    </Card>
  );
}

export default AreaInfoPanel;

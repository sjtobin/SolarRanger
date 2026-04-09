'use client';

import { useEffect } from 'react';
import { useMapStore } from '@/stores/useMapStore';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { X, MapPin, Square, Activity, AlertCircle, RefreshCw } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { generateMockStats } from './mockData';

/**
 * AreaInfoPanel Component
 * Displays information about the currently selected polygon area.
 * Shows area in hectares and acres, with option to clear selection.
 * Allows user to start analysis on the selected area.
 */
export function AreaInfoPanel() {
  const t = useTranslations('map');
  const tCommon = useTranslations('common');
  const { selectedPolygon, selectedAreaHectares, setSelectedPolygon, map,
    jobId, jobStatus, jobErrorMessage, setJobId, setJobStatus,
    setJobErrorMessage, isSafeMode, setIsSafeMode, setDownloadUrl,
    setOverlayUrls, setOverlayBBox, setLegend, setJobStats } = useMapStore();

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
    setLegend(null);
    setJobErrorMessage(null);
  };

  const runAnalysis = async (safeMode = false) => {
    if (!selectedPolygon) return;

    const coords = selectedPolygon.coordinates[0];
    const lngs = coords.map((c: number[]) => c[0]);
    const lats = coords.map((c: number[]) => c[1]);
    const bbox = {
      west: Math.min(...lngs).toFixed(5),
      east: Math.max(...lngs).toFixed(5),
      south: Math.min(...lats).toFixed(5),
      north: Math.max(...lats).toFixed(5),
    };

    console.log("[SolarRanger] Job submit", {
      safeMode,
      areaHectares: selectedAreaHectares,
      bbox,
      vertices: coords.length - 1,
    });

    setIsSafeMode(safeMode);
    setJobStatus("QUEUED");
    setJobErrorMessage(null);
    setDownloadUrl(null);
    setOverlayUrls(null);
    setOverlayBBox(null);
    setLegend(null);

    try {
      const res = await fetch("/api/jobs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          polygon: selectedPolygon, // include polygon
        }),
      });

      const data = await res.json();
      console.log("[SolarRanger] Job created", { jobId: data.job_id, status: data.status });
      setJobId(data.job_id);
      setJobStatus(data.status);
    } catch (e) {
      console.error("[SolarRanger] Job submission failed", e);
      if (safeMode) {
        setJobStatus("FAILED");
      }
    }
  };

  const handleCancel = async () => {
    if (!jobId) return;
    console.log("[SolarRanger] Job cancel requested", { jobId });
    try {
      await fetch(`/api/jobs/${jobId}`, {
        method: "DELETE",
      });
      console.log("[SolarRanger] Job cancel sent", { jobId });
    } catch (err) {
      console.error("[SolarRanger] Failed to cancel job:", { jobId, err });
    }
    setJobId(null);
    setJobStatus(null);
    setJobErrorMessage(null);
    // Also clear any partial results from map
    setOverlayUrls(null);
    setDownloadUrl(null);
    setOverlayBBox(null);
    setLegend(null);
    setJobStats(null);
  };

  useEffect(() => {
    if (!jobId) return;

    let lastLoggedStatus: string | null = null;

    const id = setInterval(async () => {
      const res = await fetch(`/api/jobs/${jobId}`);
      const data = await res.json();

      if (data.status !== lastLoggedStatus) {
        console.log("[SolarRanger] Job status update", { jobId, status: data.status });
        lastLoggedStatus = data.status;
      }

      setJobStatus(data.status);
      setJobErrorMessage(data.error_message ?? null);

      if (["SUCCEEDED", "FAILED", "CANCELLED"].includes(data.status)) {
        clearInterval(id);

        if (data.status === "SUCCEEDED") {
	  setJobErrorMessage(null);
          const r = await fetch(`/api/jobs/${jobId}/results`);
          const rd = await r.json();
          const overlayLocal = rd.artifacts?.find((a: any) => a.name === "overlay_local.png");
          const overlayAbsolute = rd.artifacts?.find((a: any) => a.name === "overlay_absolute.png");
          console.log("[SolarRanger] Job succeeded", {
            jobId,
            artifactCount: rd.artifacts?.length ?? 0,
            overlayLocal: overlayLocal?.download_url ?? null,
            overlayAbsolute: overlayAbsolute?.download_url ?? null,
          });
          setOverlayUrls({
            local: overlayLocal?.download_url ?? null,
            absolute: overlayAbsolute?.download_url ?? null,
          });
          if (overlayLocal?.download_url) setDownloadUrl(overlayLocal.download_url);
          const b = rd.metadata?.bbox_display_4326;
          if (b) setOverlayBBox(b);
          const legendPayload = rd.metadata?.legend;
          if (legendPayload) setLegend(legendPayload);
          // Store real stats for Dashboard
          if (rd.stats) setJobStats(rd.stats);
        } else if (data.status === "FAILED" && isSafeMode) {
          console.warn("[SolarRanger] Job failed — falling back to safe mode mock data", { jobId });
          // Generate mock data based on area
          const area = selectedAreaHectares || 10;
          const mockStats = generateMockStats(area);

          setJobStats(mockStats);

          // Also set dummy legend and bbox if needed, but dashboard might only need jobStats
          setJobStatus("SUCCEEDED"); // Pretend it succeeded so UI routes to dashboard
        } else if (data.status === "FAILED") {
          console.error("[SolarRanger] Job failed", { jobId });
        } else if (data.status === "CANCELLED") {
          console.log("[SolarRanger] Job cancelled confirmed", { jobId });
        }
      }
    }, 5000);

    return () => clearInterval(id);
  }, [jobId]);

  // Keep hooks order stable across renders.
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
    <Card className="absolute bottom-20 left-4 right-4 md:left-auto md:right-4 md:w-[22rem] bg-background/90 backdrop-blur p-3 md:p-4 rounded-lg border border-border shadow-lg z-10 transition-all">
      {/* Header */}
      <div className="flex items-center justify-between mb-1">
        <div className="flex items-center gap-2">
          <Square className="w-4 h-4 text-primary" />
          <h3 className="text-sm font-semibold">{t('selectedArea')}</h3>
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
          <p className="text-[10px] md:text-xs text-muted-foreground mb-1">{t('areaSize')}</p>
          <div className="flex items-baseline gap-2">
            <span className="text-xl md:text-2xl font-bold text-primary">
              {selectedAreaHectares.toFixed(2)}
            </span>
            <span className="text-xs md:text-sm text-muted-foreground">{t('hectares')}</span>
          </div>
          <p className="text-[10px] md:text-xs text-muted-foreground mt-0.5">
            ({areaAcres.toFixed(2)} {t('acres')})
          </p>
          {jobStatus && (
            <p className={`text-xs mt-1 font-medium ${jobStatus === 'SUCCEEDED' ? 'text-primary' :
              jobStatus === 'FAILED' ? 'text-destructive' :
                'text-muted-foreground'
              }`}>
              {t('jobStatus', { status: jobStatus })}
            </p>
          )}
        </div>

        {/* FAILED error state */}
        {jobStatus === 'FAILED' && (
          <div className="bg-destructive/10 border border-destructive/30 rounded-lg p-2 md:p-3 flex flex-col gap-2">
            <div className="flex items-center gap-2 text-destructive">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <p className="text-xs font-medium">{t('analysisFailed')}</p>
            </div>
	    {jobErrorMessage && (
              <p className="text-xs text-destructive/90 leading-relaxed">
                {jobErrorMessage}
              </p>
            )}
            <Button variant="outline" size="sm" className="w-full" onClick={() => runAnalysis(true)}>
              <RefreshCw className="mr-2 h-4 w-4" />
              {t('retry')}
            </Button>
          </div>
        )}

        {/* Center Coordinates & Vertices */}
        <div className="flex justify-between items-center text-[10px] md:text-xs text-muted-foreground">
          <div className="flex items-center gap-2">
            <MapPin className="w-3 h-3" />
            <span>
              {centerLat.toFixed(4)}, {centerLng.toFixed(4)}
            </span>
          </div>
          <span>{coords.length - 1} {t('pts')}</span>
        </div>

        {/* Analyze Button */}
        <div className="flex flex-col sm:flex-row gap-2 mt-1">
          <Button
            className="flex-1"
            variant="default"
            size="sm"
            onClick={() => runAnalysis(false)}
            disabled={jobStatus === 'QUEUED' || jobStatus === 'RUNNING'}
          >
            <Activity className="mr-2 h-4 w-4 shrink-0" />
            <span className="truncate">{jobStatus === 'QUEUED' || jobStatus === 'RUNNING' ? tCommon('analyzing') : tCommon('analyze')}</span>
          </Button>
          <Button
            className="flex-1"
            variant="secondary"
            size="sm"
            onClick={() => runAnalysis(true)}
            disabled={jobStatus === 'QUEUED' || jobStatus === 'RUNNING'}
          >
            <Activity className="mr-2 h-4 w-4 shrink-0" />
            <span className="truncate">{tCommon('saveMode')}</span>
          </Button>
        </div>
        {(jobStatus === 'QUEUED' || jobStatus === 'RUNNING') && (
          <Button
            className="w-full mt-2"
            variant="outline"
            size="sm"
            onClick={handleCancel}
          >
            <X className="mr-2 h-4 w-4" />
            {tCommon('cancel')}
          </Button>
        )}
      </div>
    </Card>
  );
}

export default AreaInfoPanel;

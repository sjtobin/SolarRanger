'use client';

import { useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { DashboardTabs } from '@/components/dashboard/DashboardTabs';
import { DashboardEmptyState } from '@/components/dashboard/DashboardEmptyState';
import { SavedAssessmentsList } from '@/components/dashboard/SavedAssessmentsList';
import { WeatherCard } from '@/components/dashboard/WeatherCard';
import type { DashboardData } from '@/services/mockDashboardData';
import { assessmentService } from '@/services/apiAssessmentService';
import { useMapStore } from '@/stores/useMapStore';
import { Loader2 } from 'lucide-react';

/**
 * Maps real stats from openeo-worker result.json to DashboardData.
 * Falls back to mock data if stats are missing.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function mapStatsToDashboardData(stats: Record<string, any>): DashboardData | null {
  const biz = stats?.business;
  if (!biz) return null;

  const monthly = (biz.monthly ?? []).map((m: { month: string; h_kwh_m2: number; e_kwh: number }) => ({
    month: m.month,           // e.g. "2024-07"
    irradiance: m.h_kwh_m2,  // kWh/m²
    energy: m.e_kwh,          // kWh
  }));

  const annual = biz.annual ?? {};

  return {
    solar: {
      monthly,
      totalAnnualEnergy: Math.round(annual.energy_kwh ?? 0),
      systemSizeKW: Math.round(biz.system?.system_size_kwp ?? 0),
      peakSunHours: Math.round(annual.h_kwh_m2 ?? 0),
      performanceRatio: (biz.assumptions?.pr ?? 0.82) * 100,
    },
    financial: {
      investmentCost: Math.round(annual.cost_eur ?? 0),
      annualRevenue: Math.round(annual.revenue_eur ?? 0),
      paybackPeriod: parseFloat((annual.payback_years ?? 0).toFixed(1)),
      roi: parseFloat((annual.roi_percent ?? 0).toFixed(1)),
      co2Savings: parseFloat(((annual.co2_savings_kg ?? 0) / 1000).toFixed(1)),
    },
  };
}

export function DashboardContent() {
  const searchParams = useSearchParams();
  const idParam = searchParams?.get('id');
  
  const [loading, setLoading] = useState(true);
  const [hasSavedAssessments, setHasSavedAssessments] = useState<boolean>(false);
  const [savedData, setSavedData] = useState<DashboardData | null>(null);
  const [location, setLocation] = useState<{ lat: number; lng: number } | null>(null);
  const { jobStats, selectedAreaHectares, selectedPolygon, setSelectedPolygon, setOverlayUrls, setOverlayBBox, setLegend } = useMapStore();

  useEffect(() => {
    async function loadDashboard() {
      setLoading(true);
      try {
        if (idParam) {
          const assessment = await assessmentService.getById(idParam);
          if (assessment) {
            setSavedData({
              solar: {
                monthly: assessment.monthlyData || [],
                totalAnnualEnergy: assessment.annualEnergyMWh * 1000,
                systemSizeKW: assessment.systemSizeKW,
                peakSunHours: 0,
                performanceRatio: 82,
              },
              financial: {
                investmentCost: assessment.investmentCost,
                annualRevenue: assessment.annualRevenue,
                paybackPeriod: assessment.paybackYears,
                roi: assessment.roiPercent,
                co2Savings: assessment.co2SavingsTons,
              }
            });
            setLocation({ lat: assessment.centerLat, lng: assessment.centerLng });
            
            // Restore polygon and area to map store if present
            if (assessment.polygon) {
              setSelectedPolygon(assessment.polygon, assessment.areaHectares);
            }
            if (assessment.overlayUrls) {
              setOverlayUrls(assessment.overlayUrls);
            }
            if (assessment.overlayBBox) {
              setOverlayBBox(assessment.overlayBBox);
            }
            if (assessment.legend) {
              setLegend(assessment.legend);
            }
          }
        }

        // Always fetch the list so we know whether to show the list page or the empty state
        const assessments = await assessmentService.list();
        setHasSavedAssessments(assessments.length > 0);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    }

    loadDashboard();
  }, [idParam]);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  // 1. If we have real stats from a newly completed job, show it
  if (jobStats && selectedAreaHectares && selectedPolygon?.type === 'Polygon') {
    const dashboardData = mapStatsToDashboardData(jobStats);
    if (dashboardData) {
      // Calculate center from selectedPolygon as fallback
      const coords = selectedPolygon.coordinates[0];
      const lng = jobStats.location?.lng ?? (coords.reduce((sum, c) => sum + c[0], 0) / coords.length);
      const lat = jobStats.location?.lat ?? (coords.reduce((sum, c) => sum + c[1], 0) / coords.length);
      
      return (
        <div className="space-y-6">
          <WeatherCard lat={lat} lon={lng} systemSizeKW={dashboardData.solar.systemSizeKW} />
          <DashboardTabs 
            data={dashboardData} 
            areaHectares={selectedAreaHectares} 
            lat={lat} 
            lng={lng} 
          />
        </div>
      );
    }
  }

  if (idParam && savedData && location) {
    const areaSize = parseFloat(searchParams?.get('area') || '0');
    return (
      <div className="space-y-6">
        <WeatherCard lat={location.lat} lon={location.lng} systemSizeKW={savedData.solar.systemSizeKW} />
        <DashboardTabs 
          data={savedData} 
          areaHectares={areaSize} 
          lat={location.lat} 
          lng={location.lng} 
        />
      </div>
    );
  }

  if (hasSavedAssessments) {
    return <SavedAssessmentsList />;
  }

  return <DashboardEmptyState />;
}


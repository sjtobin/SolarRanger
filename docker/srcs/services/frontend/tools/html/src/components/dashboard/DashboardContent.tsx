'use client';

import { useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { DashboardTabs } from '@/components/dashboard/DashboardTabs';
import { DashboardEmptyState } from '@/components/dashboard/DashboardEmptyState';
import { SavedAssessmentsList } from '@/components/dashboard/SavedAssessmentsList';
import { generateMockData, type DashboardData } from '@/services/mockDashboardData';
import { assessmentService } from '@/services/mockAssessmentService';
import { useMapStore } from '@/stores/useMapStore';

/**
 * Maps real stats from openeo-worker result.json to DashboardData.
 * Falls back to mock data if stats are missing.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function mapStatsToDashboardData(stats: Record<string, any>, areaHectares: number): DashboardData {
  const biz = stats?.business;
  if (!biz) return generateMockData(areaHectares);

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
  const areaParam = searchParams?.get('area');
  const [hasSavedAssessments, setHasSavedAssessments] = useState<boolean | null>(null);
  const { jobStats, selectedAreaHectares } = useMapStore();

  // Check if user has any saved assessments
  useEffect(() => {
    if (!areaParam && !jobStats) {
      assessmentService.list().then((assessments) => {
        setHasSavedAssessments(assessments.length > 0);
      });
    }
  }, [areaParam, jobStats]);

  // If we have real stats from a completed job — show Dashboard with real data
  if (jobStats && selectedAreaHectares) {
    const dashboardData = mapStatsToDashboardData(jobStats, selectedAreaHectares);
    return <DashboardTabs data={dashboardData} areaHectares={selectedAreaHectares} />;
  }

  // If viewing a specific assessment (has area param) — fallback to mock
  if (areaParam) {
    const areaSize = parseFloat(areaParam);
    const dashboardData = generateMockData(areaSize);
    return <DashboardTabs data={dashboardData} areaHectares={areaSize} />;
  }

  // Still loading
  if (hasSavedAssessments === null) {
    return null;
  }

  // Has saved assessments - show list
  if (hasSavedAssessments) {
    return <SavedAssessmentsList />;
  }

  // No saved assessments - show empty state
  return <DashboardEmptyState />;
}


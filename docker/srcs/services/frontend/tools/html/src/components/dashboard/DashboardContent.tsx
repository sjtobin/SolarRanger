'use client';

import { useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { DashboardTabs } from '@/components/dashboard/DashboardTabs';
import { DashboardEmptyState } from '@/components/dashboard/DashboardEmptyState';
import { SavedAssessmentsList } from '@/components/dashboard/SavedAssessmentsList';
import type { DashboardData } from '@/services/mockDashboardData';
import { assessmentService } from '@/services/apiAssessmentService';
import { useMapStore } from '@/stores/useMapStore';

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
  const [hasSavedAssessments, setHasSavedAssessments] = useState<boolean | null>(null);
  const [savedData, setSavedData] = useState<DashboardData | null>(null);
  const { jobStats, selectedAreaHectares } = useMapStore();

  // Check if user has any saved assessments or load specific assessment
  useEffect(() => {
    if (idParam) {
      assessmentService.getById(idParam).then((assessment) => {
        if (assessment) {
          // Reconstruct DashboardData from saved flat fields
          setSavedData({
            solar: {
              monthly: [], // We didn't save monthly graph data to DB to save space
              totalAnnualEnergy: assessment.annualEnergyMWh * 1000,
              systemSizeKW: assessment.systemSizeKW,
              peakSunHours: 0,
              performanceRatio: 82,
            },
            financial: {
              investmentCost: assessment.systemSizeKW * 800, // Approximate
              annualRevenue: assessment.annualRevenue,
              paybackPeriod: assessment.paybackYears,
              roi: 0,
              co2Savings: assessment.co2SavingsTons,
            }
          });
        }
      });
    } else if (!jobStats) {
      assessmentService.list().then((assessments) => {
        setHasSavedAssessments(assessments.length > 0);
      });
    }
  }, [idParam, jobStats]);

  // If we have real stats from a completed job — show Dashboard with real data
  if (jobStats && selectedAreaHectares) {
    const dashboardData = mapStatsToDashboardData(jobStats);
    if (dashboardData) {
      return <DashboardTabs data={dashboardData} areaHectares={selectedAreaHectares} />;
    }
  }

  // If viewing a specific saved assessment
  if (idParam && savedData) {
    const areaSize = parseFloat(searchParams?.get('area') || '0');
    return <DashboardTabs data={savedData} areaHectares={areaSize} />;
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


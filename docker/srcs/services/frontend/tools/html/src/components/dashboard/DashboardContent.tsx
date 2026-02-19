'use client';

import { useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { DashboardTabs } from '@/components/dashboard/DashboardTabs';
import { DashboardEmptyState } from '@/components/dashboard/DashboardEmptyState';
import { SavedAssessmentsList } from '@/components/dashboard/SavedAssessmentsList';
import { generateMockData } from '@/services/mockDashboardData';
import { assessmentService } from '@/services/mockAssessmentService';

export function DashboardContent() {
  const searchParams = useSearchParams();
  const areaParam = searchParams?.get('area');
  
  const [hasSavedAssessments, setHasSavedAssessments] = useState<boolean | null>(null);

  // Check if user has any saved assessments
  useEffect(() => {
    if (!areaParam) {
      assessmentService.list().then((assessments) => {
        setHasSavedAssessments(assessments.length > 0);
      });
    }
  }, [areaParam]);

  // If viewing a specific assessment (has area param)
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

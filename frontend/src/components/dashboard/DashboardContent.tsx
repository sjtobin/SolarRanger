'use client';

import { useSearchParams } from 'next/navigation';
import { DashboardTabs } from '@/components/dashboard/DashboardTabs';
import { generateMockData } from '@/services/mockDashboardData';

export function DashboardContent() {
  const searchParams = useSearchParams();
  const areaParam = searchParams.get('area');
  
  // Default to 10 hectares if not specified
  const areaSize = areaParam ? parseFloat(areaParam) : 10;
  
  // Generate mock data based on area size
  const dashboardData = generateMockData(areaSize);

  return <DashboardTabs data={dashboardData} areaHectares={areaSize} />;
}

'use client';

import { useState, useEffect, useRef } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import dynamic from 'next/dynamic';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Download, Save, Check, Loader2, ArrowLeft, FileText, Table } from 'lucide-react';
import { DashboardData } from '@/services/mockDashboardData';
import { OverviewCards } from './OverviewCards';
import { useTranslations } from 'next-intl';
import { assessmentService } from '@/services/mockAssessmentService';
import { reverseGeocode } from '@/services/geocodingService';
import { generatePDF, generateCSV, ExportData } from '@/services/exportService';

const SolarChart = dynamic(
  () => import('./SolarChart').then((mod) => mod.SolarChart),
  { 
    ssr: false,
    loading: () => <div className="h-[300px] w-full bg-muted/20 animate-pulse rounded-lg" />
  }
);

interface DashboardTabsProps {
  data: DashboardData;
  areaHectares: number;
}

export function DashboardTabs({ data, areaHectares }: DashboardTabsProps) {
  const t = useTranslations('dashboard');
  const searchParams = useSearchParams();
  const router = useRouter();
  const assessmentId = searchParams?.get('id');
  const lat = parseFloat(searchParams?.get('lat') || '52.52');
  const lng = parseFloat(searchParams?.get('lng') || '13.40');
  
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(!!assessmentId);
  const [locationName, setLocationName] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  const [showExportMenu, setShowExportMenu] = useState(false);
  const chartRef = useRef<HTMLDivElement>(null);

  // Fetch location name on mount
  useEffect(() => {
    reverseGeocode(lat, lng).then((result) => {
      setLocationName(result.placeName);
    });
  }, [lat, lng]);

  const handleSave = async () => {
    setSaving(true);
    
    await assessmentService.create({
      name: locationName || 'Unknown Location',
      areaHectares,
      centerLat: lat,
      centerLng: lng,
    });
    
    setSaving(false);
    setSaved(true);
  };

  // Prepare export data
  const getExportData = (): ExportData => ({
    locationName: locationName || 'Unknown Location',
    areaHectares,
    lat,
    lng,
    annualRevenue: data.financial.annualRevenue,
    paybackYears: data.financial.paybackPeriod,
    roiPercent: data.financial.roi,
    annualEnergy: data.solar.totalAnnualEnergy,
    co2Savings: data.financial.co2Savings,
    monthlyEnergy: data.solar.monthly,
    recommendations: [
      'Excellent solar potential due to south-facing orientation.',
      'Grid connection point identified 2.5km away.',
    ],
  });

  const handleExportPDF = async () => {
    setExporting(true);
    setShowExportMenu(false);
    try {
      await generatePDF(getExportData(), chartRef.current || undefined);
    } finally {
      setExporting(false);
    }
  };

  const handleExportCSV = () => {
    setShowExportMenu(false);
    generateCSV(getExportData());
  };

  return (
    <div className="flex flex-col gap-4 md:gap-6">
      {/* Header Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <a 
            href="#"
            className="flex items-center gap-1 text-xs text-muted-foreground hover:text-primary transition-colors w-fit mb-1"
            onClick={(e) => {
              e.preventDefault();
              // Use router.push for client-side navigation (no full page reload)
              const basePath = window.location.pathname.replace(/\?.*/, '');
              router.push(basePath);
            }}
          >
            <ArrowLeft className="w-3 h-3" />
            Back to Saved Assessments
          </a>
          <h2 className="text-2xl font-bold tracking-tight">{t('assessmentResults')}</h2>
          <p className="text-muted-foreground">
            {locationName ? `${locationName} • ` : ''}{t('solarAnalysis')} ({areaHectares.toFixed(2)} ha)
          </p>
        </div>
        <div className="flex gap-2">
          {!saved ? (
            <Button variant="default" size="sm" onClick={handleSave} disabled={saving}>
              {saving ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <Save className="mr-2 h-4 w-4" />
              )}
              {t('saveAssessment')}
            </Button>
          ) : (
            <Button size="sm" className="bg-primary text-primary-foreground shadow-sm pointer-events-none">
              <Check className="mr-2 h-4 w-4" />
              Saved
            </Button>
          )}
          {/* Export Dropdown */}
          <div className="relative">
            <Button 
              variant="outline" 
              size="sm" 
              className="bg-white hover:bg-gray-50 shadow-sm dark:bg-muted dark:hover:bg-muted/80"
              onClick={() => setShowExportMenu(!showExportMenu)}
              disabled={exporting}
            >
              {exporting ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <Download className="mr-2 h-4 w-4" />
              )}
              {t('exportPdf')}
            </Button>
            {showExportMenu && (
              <div className="absolute right-0 top-full mt-1 w-48 bg-white dark:bg-card rounded-lg shadow-lg border border-border z-50">
                <button
                  onClick={handleExportPDF}
                  className="w-full px-4 py-2 text-left text-sm hover:bg-accent flex items-center gap-2 rounded-t-lg"
                >
                  <FileText className="h-4 w-4" />
                  Export as PDF
                </button>
                <button
                  onClick={handleExportCSV}
                  className="w-full px-4 py-2 text-left text-sm hover:bg-accent flex items-center gap-2 rounded-b-lg"
                >
                  <Table className="h-4 w-4" />
                  Export as CSV
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Assessment Content */}
      <div className="space-y-4 md:space-y-6">
        <OverviewCards 
          data={data.financial} 
          totalEnergy={data.solar.totalAnnualEnergy} 
        />
        
        <div className="flex flex-col lg:grid lg:grid-cols-7 gap-3 lg:gap-6">
          {/* Solar Potential Chart */}
          <Card className="lg:col-span-4 py-3 gap-1 w-full" ref={chartRef}>
            <CardHeader className="px-4 pb-1">
              <CardTitle>{t('solarPotentialTitle')}</CardTitle>
              <CardDescription className="flex flex-col sm:flex-row sm:gap-1">
                <span>{t('estimatedGeneration')}:</span>
                <span className="text-primary font-bold">{data.solar.totalAnnualEnergy.toLocaleString()} kWh/year</span>
              </CardDescription>
            </CardHeader>
            <CardContent className="px-4 pb-1">
              <SolarChart 
                data={data.solar.monthly} 
              />
            </CardContent>
          </Card>

          {/* Recommendations */}
          <Card className="lg:col-span-3 py-3 gap-1 w-full">
            <CardHeader className="px-4 pb-1">
              <CardTitle>{t('recommendations')}</CardTitle>
              <CardDescription>{t('aiInsights')}</CardDescription>
            </CardHeader>
            <CardContent className="px-4 pb-1">
              <ul className="space-y-3 text-sm">
                <li className="flex items-start gap-2">
                  <span className="bg-primary/20 text-primary rounded-full p-1 text-xs">{t('high')}</span>
                  <span>Excellent solar potential due to south-facing orientation.</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="bg-blue-500/20 text-blue-500 rounded-full p-1 text-xs">{t('info')}</span>
                  <span>Grid connection point identified 2.5km away.</span>
                </li>
              </ul>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

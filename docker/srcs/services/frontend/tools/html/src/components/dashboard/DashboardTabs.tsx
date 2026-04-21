'use client';

import { useState, useEffect, useRef } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import dynamic from 'next/dynamic';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Download, Save, Check, Loader2, ArrowLeft, FileText, Table } from 'lucide-react';
import { DashboardData } from '@/services/mockDashboardData';
import { OverviewCards } from './OverviewCards';
import { useLocale, useTranslations } from 'next-intl';
import { assessmentService } from '@/services/apiAssessmentService';
import { reverseGeocode } from '@/services/geocodingService';
import { generatePDF, generateCSV, ExportData } from '@/services/exportService';
import { useMapStore } from '@/stores/useMapStore';
import { toast } from 'sonner';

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
  lat: number;
  lng: number;
}

export function DashboardTabs({ data, areaHectares, lat, lng }: DashboardTabsProps) {
  const t = useTranslations('dashboard');
  const locale = useLocale();
  const searchParams = useSearchParams();
  const router = useRouter();
  const assessmentId = searchParams?.get('id') ?? null;
  const { resetStore, setJobStats, selectedPolygon, overlayUrls, overlayBBox, legend } = useMapStore();

  const [selectedMonths, setSelectedMonths] = useState<number[]>(Array.from({ length: 12 }, (_, i) => i + 1));
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(!!assessmentId);
  const [locationName, setLocationName] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  const [showExportMenu, setShowExportMenu] = useState(false);
  const [showFilterMenu, setShowFilterMenu] = useState(false);
  const chartRef = useRef<HTMLDivElement>(null);

  // Fetch location name on mount
  useEffect(() => {
    reverseGeocode(lat, lng).then((result) => {
      setLocationName(result.placeName);
    });
  }, [lat, lng]);

  const handleSave = async () => {
    setSaving(true);

    try {
      const newAssessment = await assessmentService.create({
        name: locationName || 'Unknown Location',
        areaHectares,
        centerLat: lat,
        centerLng: lng,
        systemSizeKW: data.solar.systemSizeKW,
        annualEnergyMWh: data.solar.totalAnnualEnergy / 1000,
        investmentCost: data.financial.investmentCost,
        annualRevenue: data.financial.annualRevenue,
        paybackYears: data.financial.paybackPeriod,
        roiPercent: data.financial.roi,
        co2SavingsTons: data.financial.co2Savings,
        monthlyData: data.solar.monthly,
        polygon: selectedPolygon || undefined,
        overlayUrls: overlayUrls || undefined,
        overlayBBox: overlayBBox || undefined,
        legend: legend || undefined,
      });

      setJobStats(null);
      setSaved(true);

      const params = new URLSearchParams();
      params.set('id', newAssessment.id);
      params.set('lat', lat.toString());
      params.set('lng', lng.toString());
      params.set('area', areaHectares.toString());

      router.push(`/${locale}/dashboard?${params.toString()}`);
    } catch (error) {
      toast.error('Failed to save assessment. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  // Prepare export data
  const totalEnergyMWh = data.solar.totalAnnualEnergy / 1000;
  const powerDensity = areaHectares > 0 ? totalEnergyMWh / areaHectares : 0;

  const getExportData = (): ExportData => ({
    locationName: locationName || 'Unknown Location',
    areaHectares,
    lat,
    lng,
    annualRevenue: data.financial.annualRevenue,
    paybackYears: data.financial.paybackPeriod,
    roiPercent: data.financial.roi,
    annualEnergy: data.solar.totalAnnualEnergy,
    powerDensity,
    co2Savings: data.financial.co2Savings,
    monthlyEnergy: data.solar.monthly,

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

  const toggleMonth = (month: number) => {
    setSelectedMonths(prev =>
      prev.includes(month)
        ? prev.filter(m => m !== month)
        : [...prev, month].sort((a, b) => a - b)
    );
  };

  const selectAllMonths = () => setSelectedMonths(Array.from({ length: 12 }, (_, i) => i + 1));
  const clearAllMonths = () => setSelectedMonths([]);
  const monthKeys = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

  // Calculate filtered data
  const filteredMonthlyData = data.solar.monthly.filter(m => {
    const monthMatch = m.month.match(/^(?:\d{4}-)?(\d{1,2})$/);
    if (monthMatch) {
      return selectedMonths.includes(parseInt(monthMatch[1], 10));
    }

    const shortMonth = m.month.slice(0, 3).toLowerCase();
    const monthFromName = monthKeys.findIndex((k) => k === shortMonth) + 1;
    return monthFromName > 0 && selectedMonths.includes(monthFromName);
  });

  const filteredTotalEnergy = filteredMonthlyData.reduce((sum, m) => sum + m.energy, 0);

  // Recalculate financial based on ratio of energy (simplified but effective for UI filtering)
  const energyRatio = data.solar.totalAnnualEnergy > 0 ? filteredTotalEnergy / data.solar.totalAnnualEnergy : 0;
  const filteredRevenue = Math.round(data.financial.annualRevenue * energyRatio);
  const filteredCo2Savings = data.financial.co2Savings * energyRatio;

  const filteredPayback = filteredRevenue > 0
    ? parseFloat((data.financial.investmentCost / filteredRevenue).toFixed(1))
    : 0;
  const filteredRoi = data.financial.investmentCost > 0
    ? parseFloat(((filteredRevenue / data.financial.investmentCost) * 100).toFixed(1))
    : 0;

  const filteredFinancialData = {
    ...data.financial,
    annualRevenue: filteredRevenue,
    paybackPeriod: filteredPayback,
    roi: filteredRoi,
    co2Savings: filteredCo2Savings,
  };

  const monthNames = monthKeys.map(k => t(`months.${k}`));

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
              resetStore(); // Clear active job stats to exit the results view
              // Use router.push for client-side navigation (no full page reload)
              const basePath = window.location.pathname.replace(/\?.*/, '');
              router.push(basePath);
              router.refresh();
            }}
          >
            <ArrowLeft className="w-3 h-3" />
            {t('backToSaved')}
          </a>
          <h2 className="text-2xl font-bold tracking-tight">{t('assessmentResults')}</h2>
          <p className="text-muted-foreground">
            {locationName ? `${locationName} • ` : ''}{t('solarAnalysis')} ({areaHectares.toFixed(2)} ha) | {t('powerDensity')}: {powerDensity.toFixed(2)} MWh/ha
          </p>
        </div>
        <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-2 w-full sm:w-auto">
          {!saved ? (
            <Button variant="default" size="sm" onClick={handleSave} disabled={saving} className="w-full sm:w-auto">
              {saving ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <Save className="mr-2 h-4 w-4" />
              )}
              {t('saveAssessment')}
            </Button>
          ) : (
            <Button size="sm" className="bg-primary text-primary-foreground shadow-sm pointer-events-none w-full sm:w-auto">
              <Check className="mr-2 h-4 w-4" />
              {t('saved')}
            </Button>
          )}

          {/* Month Filter Dropdown */}
          <div className="relative w-full sm:w-auto">
            <Button
              variant="outline"
              size="sm"
              className={`w-full sm:w-auto bg-white hover:bg-gray-50 shadow-sm dark:bg-muted dark:hover:bg-muted/80 ${selectedMonths.length < 12 ? 'border-primary text-primary' : ''}`}
              onClick={() => {
                setShowFilterMenu(!showFilterMenu);
                setShowExportMenu(false);
              }}
            >
              <Table className="mr-2 h-4 w-4" />
              {selectedMonths.length === 12 ? t('allMonths') : `${selectedMonths.length}/12`}
            </Button>
            {showFilterMenu && (
              <div className="absolute right-0 top-full mt-1 w-64 bg-white dark:bg-card rounded-lg shadow-xl border border-border z-50 p-3">
                <div className="flex items-center justify-between mb-3 pb-2 border-b">
                  <span className="text-xs font-bold uppercase text-muted-foreground">{t('selectMonths')}</span>
                  <div className="flex gap-2">
                    <button onClick={selectAllMonths} className="text-[10px] text-primary hover:underline font-bold uppercase">{t('all')}</button>
                    <button onClick={clearAllMonths} className="text-[10px] text-muted-foreground hover:underline font-bold uppercase">{t('clear')}</button>
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {monthNames.map((name, i) => {
                    const monthNum = i + 1;
                    const isSelected = selectedMonths.includes(monthNum);
                    return (
                      <button
                        key={name}
                        onClick={() => toggleMonth(monthNum)}
                        className={`px-1 py-1.5 rounded text-[10px] font-bold transition-all border ${
                          isSelected
                            ? 'bg-primary/10 text-primary border-primary/20 shadow-inner'
                            : 'bg-muted/5 text-muted-foreground border-transparent hover:bg-muted/20'
                        }`}
                      >
                        {name}
                      </button>
                    );
                  })}
                </div>
                <div className="mt-3 pt-2 border-t flex justify-end">
                    <Button variant="ghost" size="sm" className="h-7 text-[10px]" onClick={() => setShowFilterMenu(false)}>{t('close')}</Button>
                </div>
              </div>
            )}
          </div>

          {/* Export Dropdown */}
          <div className="relative col-span-2 sm:col-span-1 w-full sm:w-auto">
            <Button
              variant="outline"
              size="sm"
              className="w-full sm:w-auto bg-white hover:bg-gray-50 shadow-sm dark:bg-muted dark:hover:bg-muted/80"
              onClick={() => {
                setShowExportMenu(!showExportMenu);
                setShowFilterMenu(false);
              }}
              disabled={exporting}
            >
              {exporting ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <Download className="mr-2 h-4 w-4" />
              )}
              <span className="sm:inline hidden">{t('exportPdf')}</span>
              <span className="sm:hidden inline">Export</span>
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
          data={filteredFinancialData}
          totalEnergy={filteredTotalEnergy}
        />

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 lg:gap-6">
          {/* Solar Potential Chart - Full Width */}
          <Card className="col-span-1 md:col-span-2 lg:col-span-3 py-3 gap-1 w-full" ref={chartRef}>
            <CardHeader className="px-4 pb-1">
              <CardTitle>{t('solarPotentialTitle')}</CardTitle>
              <CardDescription className="flex flex-col sm:flex-row sm:gap-1">
                <span>{selectedMonths.length === 12 ? t('estimatedGeneration') : t('estGenerationSelected')}:</span>
                <span className="text-primary font-bold">{filteredTotalEnergy.toLocaleString(undefined, { 
                  minimumFractionDigits: 2, 
                  maximumFractionDigits: 2 
                })} kWh</span>
              </CardDescription>
            </CardHeader>
            <CardContent className="px-4 pb-1">
              <SolarChart
                data={filteredMonthlyData}
              />
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

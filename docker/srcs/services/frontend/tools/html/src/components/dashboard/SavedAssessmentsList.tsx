'use client';

import { useEffect, useState } from 'react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { MapPin, Trash2, Plus, Loader2 } from 'lucide-react';
import { useParams, useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { assessmentService } from '@/services/apiAssessmentService';
import { DashboardEmptyState } from './DashboardEmptyState';
import type { SavedAssessment } from '@/types/assessment';

export function SavedAssessmentsList() {
  const router = useRouter();
  const params = useParams();
  const locale = (params?.locale as string) || 'en';
  const t = useTranslations('dashboard');
  const savedAtFormatter = new Intl.DateTimeFormat(locale, {
    dateStyle: 'medium',
    timeStyle: 'short',
  });

  const [assessments, setAssessments] = useState<SavedAssessment[]>([]);
  const [loading, setLoading] = useState(true);
  const [deleting, setDeleting] = useState<string | null>(null);

  const loadAssessments = async () => {
    setLoading(true);
    const data = await assessmentService.list();
    setAssessments(data);
    setLoading(false);
  };

  // Load assessments on mount
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    loadAssessments();
  }, []);

  const handleView = (assessment: SavedAssessment) => {
    // Navigate to dashboard with area and location params
    const query = new URLSearchParams();
    query.set('area', assessment.areaHectares.toFixed(2));
    query.set('id', assessment.id);
    query.set('lat', assessment.centerLat.toFixed(4));
    query.set('lng', assessment.centerLng.toFixed(4));
    router.push(`/${locale}/dashboard?${query.toString()}`);
  };

  const handleDelete = async (id: string) => {
    setDeleting(id);
    await assessmentService.delete(id);
    await loadAssessments();
    setDeleting(null);
  };

  const handleNewAssessment = () => {
    router.push(`/${locale}/map`);
  };

  // Loading state
  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[40vh]">
        <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  // Empty state - show EmptyState component directly
  if (assessments.length === 0) {
    return <DashboardEmptyState />;
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">{t('savedAssessmentsTitle')}</h2>
          <p className="text-muted-foreground">{t('savedAssessmentsDesc')}</p>
        </div>
        <Button onClick={handleNewAssessment} className="gap-2">
          <Plus className="w-4 h-4" />
          {t('newAssessment')}
        </Button>
      </div>

      {/* Assessment Cards */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
        {assessments.map((assessment) => (
          <Card key={assessment.id} className="p-4 hover:border-primary/50 transition-colors">
            {/* Header */}
            <div className="flex items-start justify-between mb-3">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 bg-primary/10 rounded-full flex items-center justify-center">
                  <MapPin className="w-4 h-4 text-primary" />
                </div>
                <div>
                  <h3 className="font-semibold truncate max-w-[220px]" title={assessment.name}>{assessment.name}</h3>
                  <p className="text-xs text-muted-foreground">
                    {savedAtFormatter.format(new Date(assessment.createdAt))}
                  </p>
                </div>
              </div>
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8 text-muted-foreground hover:text-destructive"
                onClick={() => handleDelete(assessment.id)}
                disabled={deleting === assessment.id}
                aria-label={t('deleteAssessment')}
              >
                {deleting === assessment.id ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Trash2 className="w-4 h-4" />
                )}
              </Button>
            </div>

            {/* Stats */}
            <div className="grid grid-cols-2 gap-1.5 mb-2">
              <div className="bg-surface-dark rounded-lg p-2">
                <p className="text-muted-foreground text-sm mb-0">{t('area')}</p>
                <p className="text-lg font-semibold text-primary">{assessment.areaHectares.toFixed(2)} <span className="text-sm font-normal text-muted-foreground">ha</span></p>
              </div>
              <div className="bg-surface-dark rounded-lg p-2">
                <p className="text-muted-foreground text-sm mb-0">{t('capacity')}</p>
                <p className="text-lg font-semibold text-primary">{(assessment.systemSizeKW / 1000).toFixed(2)} <span className="text-sm font-normal text-muted-foreground">MWp</span></p>
              </div>
              <div className="bg-surface-dark rounded-lg p-2">
                <p className="text-muted-foreground text-sm mb-0">{t('energy')}</p>
                <p className="text-lg font-semibold text-primary">{assessment.annualEnergyMWh.toLocaleString(undefined, { maximumFractionDigits: 0 })} <span className="text-sm font-normal text-muted-foreground">MWh</span></p>
              </div>
              <div className="bg-surface-dark rounded-lg p-2">
                <p className="text-muted-foreground text-sm mb-0">{t('revenue')}</p>
                <p className="text-lg font-semibold text-primary">€{assessment.annualRevenue.toLocaleString(undefined, { maximumFractionDigits: 0 })}</p>
              </div>
            </div>

            {/* View Button */}
            {/* View Button */}
            <Button
              className="w-full gap-2 bg-primary text-primary-foreground hover:bg-primary/90 shadow-sm"
              onClick={() => handleView(assessment)}
            >
              {t('viewDetails')}
            </Button>
          </Card>
        ))}
      </div>
    </div>
  );
}

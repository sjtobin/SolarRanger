'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Download } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useAppStore } from '@/stores/useAppStore';
import { assessmentService } from '@/services/apiAssessmentService';

export function DataExportButton() {
  const t = useTranslations('settings');
  const { user } = useAppStore();
  const [exporting, setExporting] = useState(false);

  const handleExport = async () => {
    if (exporting) return;
    setExporting(true);

    const pageSize = 200;
    let offset = 0;
    const assessments = [];

    try {
      while (true) {
        const batch = await assessmentService.list({ offset, limit: pageSize });
        assessments.push(...batch);

        if (batch.length < pageSize) {
          break;
        }
        offset += pageSize;
      }

    // Collect user data
    const userData = {
      profile: {
        fullName: user?.fullName,
        email: user?.email,
        role: user?.role,
        createdAt: user?.createdAt ?? null,
      },
      assessments,
      settings: {
        theme: localStorage.getItem('theme') || 'system',
        locale: localStorage.getItem('NEXT_LOCALE') || 'en',
      },
      exportedAt: new Date().toISOString(),
    };

    // Create and download JSON file
    const blob = new Blob([JSON.stringify(userData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `solarscout-data-${new Date().toISOString().split('T')[0]}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    } catch (error) {
      console.error('Failed to export data portability file:', error);
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="group relative overflow-hidden rounded-xl bg-surface-dark border border-surface-border shadow-lg transition-all hover:border-primary/30">
      {/* Background gradient */}
      <div className="absolute inset-0 bg-gradient-to-r from-background-dark via-background-dark/90 to-transparent" />
      
      <div className="relative flex flex-col md:flex-row items-start md:items-center justify-between gap-6 p-8">
        <div className="flex max-w-xl flex-col gap-3">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded bg-primary/10 text-primary">
              <Download className="h-5 w-5" />
            </div>
            <p className="text-foreground text-xl font-bold leading-tight">
              {t('privacy.dataPortability')}
            </p>
          </div>
          <p className="text-muted-foreground text-base font-medium leading-relaxed">
            {t('privacy.dataPortabilityDescription')}
          </p>
        </div>
        <Button
          onClick={handleExport}
          disabled={exporting}
          className="shrink-0 flex items-center gap-2 h-12 px-6 shadow-[0_0_15px_rgba(19,236,91,0.2)]"
        >
          <Download className="h-5 w-5" />
          <span>{exporting ? 'Exporting...' : t('privacy.downloadMyData')}</span>
        </Button>
      </div>
    </div>
  );
}

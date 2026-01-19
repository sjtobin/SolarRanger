'use client';

import { useTranslations } from 'next-intl';
import { AlertTriangle } from 'lucide-react';
import { DataExportButton } from './DataExportButton';
import { DeleteAccountModal } from './DeleteAccountModal';

export function PrivacySettings() {
  const t = useTranslations('settings');

  return (
    <div className="flex flex-col gap-8">
      {/* Header */}
      <div className="flex flex-col gap-2 border-b border-surface-border pb-6">
        <h1 className="text-2xl font-bold text-foreground tracking-tight">
          {t('privacy.title')}
        </h1>
        <p className="text-muted-foreground text-base max-w-2xl">
          {t('privacy.description')}
        </p>
      </div>

      {/* Your Data Section */}
      <section className="flex flex-col gap-4">
        <h3 className="text-lg font-bold text-foreground">{t('privacy.yourData')}</h3>
        <DataExportButton />
      </section>

      {/* Danger Zone */}
      <section className="flex flex-col gap-4 pt-4">
        <h3 className="text-lg font-bold text-red-500 flex items-center gap-2">
          <AlertTriangle className="h-5 w-5" />
          {t('privacy.dangerZone')}
        </h3>
        <DeleteAccountModal />
      </section>
    </div>
  );
}

'use client';

import { useTranslations, useLocale } from 'next-intl';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import LocaleSwitcher from '@/components/layout/LocaleSwitcher';
import { ThemeToggle } from '@/components/layout/ThemeToggle';

export default function PrivacyPolicyPage() {
  const t = useTranslations('legal');
  const locale = useLocale();

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <div className="border-b border-surface-border bg-surface-dark/50">
        <div className="max-w-4xl mx-auto px-6 py-4 flex items-center justify-between">
          <Link
            href={`/${locale}`}
            className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-primary transition-colors"
          >
            <ArrowLeft className="h-4 w-4" />
            {t('backToHome')}
          </Link>
          <div className="flex items-center gap-3">
            <ThemeToggle />
            <LocaleSwitcher />
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="max-w-4xl mx-auto px-6 py-12">
        <h1 className="text-3xl font-bold text-foreground mb-2">
          {t('privacyTitle')}
        </h1>
        <p className="text-muted-foreground mb-10">
          {t('lastUpdated')}: February 2026
        </p>

        {/* Section 1 */}
        <section className="mb-8">
          <h2 className="text-xl font-semibold text-foreground mb-3">
            1. {t('privacy.dataCollected')}
          </h2>
          <p className="text-muted-foreground leading-relaxed mb-3">
            {t('privacy.dataCollectedText')}
          </p>
          <ul className="list-disc list-inside text-muted-foreground space-y-1 ml-2">
            <li>{t('privacy.dataName')}</li>
            <li>{t('privacy.dataEmail')}</li>
            <li>{t('privacy.dataAvatar')}</li>
            <li>{t('privacy.dataAssessments')}</li>
          </ul>
        </section>

        {/* Section 2 */}
        <section className="mb-8">
          <h2 className="text-xl font-semibold text-foreground mb-3">
            2. {t('privacy.howWeUse')}
          </h2>
          <p className="text-muted-foreground leading-relaxed">
            {t('privacy.howWeUseText')}
          </p>
        </section>

        {/* Section 3 */}
        <section className="mb-8">
          <h2 className="text-xl font-semibold text-foreground mb-3">
            3. {t('privacy.thirdParty')}
          </h2>
          <p className="text-muted-foreground leading-relaxed mb-3">
            {t('privacy.thirdPartyText')}
          </p>
          <div className="bg-surface-dark rounded-lg border border-surface-border overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-surface-border">
                  <th className="px-4 py-3 text-left font-medium text-foreground">{t('privacy.service')}</th>
                  <th className="px-4 py-3 text-left font-medium text-foreground">{t('privacy.purpose')}</th>
                </tr>
              </thead>
              <tbody className="text-muted-foreground">
                <tr className="border-b border-surface-border">
                  <td className="px-4 py-3">Mapbox</td>
                  <td className="px-4 py-3">{t('privacy.mapboxPurpose')}</td>
                </tr>
                <tr className="border-b border-surface-border">
                  <td className="px-4 py-3">Open-Meteo</td>
                  <td className="px-4 py-3">{t('privacy.openMeteoPurpose')}</td>
                </tr>
                <tr>
                  <td className="px-4 py-3">Google OAuth</td>
                  <td className="px-4 py-3">{t('privacy.googleOAuthPurpose')}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        {/* Section 4 */}
        <section className="mb-8">
          <h2 className="text-xl font-semibold text-foreground mb-3">
            4. {t('privacy.cookies')}
          </h2>
          <p className="text-muted-foreground leading-relaxed">
            {t('privacy.cookiesText')}
          </p>
        </section>

        {/* Section 5 */}
        <section className="mb-8">
          <h2 className="text-xl font-semibold text-foreground mb-3">
            5. {t('privacy.gdprRights')}
          </h2>
          <p className="text-muted-foreground leading-relaxed mb-3">
            {t('privacy.gdprRightsText')}
          </p>
          <ul className="list-disc list-inside text-muted-foreground space-y-1 ml-2">
            <li>{t('privacy.rightAccess')}</li>
            <li>{t('privacy.rightRectification')}</li>
            <li>{t('privacy.rightErasure')}</li>
            <li>{t('privacy.rightPortability')}</li>
            <li>{t('privacy.rightObjection')}</li>
          </ul>
        </section>

        {/* Section 6 */}
        <section className="mb-8">
          <h2 className="text-xl font-semibold text-foreground mb-3">
            6. {t('privacy.dataRetention')}
          </h2>
          <p className="text-muted-foreground leading-relaxed">
            {t('privacy.dataRetentionText')}
          </p>
        </section>

        {/* Section 7 */}
        <section className="mb-8">
          <h2 className="text-xl font-semibold text-foreground mb-3">
            7. {t('privacy.security')}
          </h2>
          <p className="text-muted-foreground leading-relaxed">
            {t('privacy.securityText')}
          </p>
        </section>

        {/* Section 8 */}
        <section className="mb-8">
          <h2 className="text-xl font-semibold text-foreground mb-3">
            8. {t('privacy.contact')}
          </h2>
          <p className="text-muted-foreground leading-relaxed">
            {t('privacy.contactText')}
          </p>
        </section>

        {/* Footer link */}
        <div className="mt-12 pt-8 border-t border-surface-border">
          <Link
            href={`/${locale}/terms`}
            className="text-primary hover:text-primary-hover transition-colors text-sm font-medium"
          >
            {t('viewTermsOfService')} →
          </Link>
        </div>
      </div>
    </div>
  );
}

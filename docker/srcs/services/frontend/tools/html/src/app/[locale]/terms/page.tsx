'use client';

import { useTranslations, useLocale } from 'next-intl';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import LocaleSwitcher from '@/components/layout/LocaleSwitcher';
import { ThemeToggle } from '@/components/layout/ThemeToggle';

export default function TermsOfServicePage() {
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
          {t('termsTitle')}
        </h1>
        <p className="text-muted-foreground mb-10">
          {t('lastUpdated')}: February 2026
        </p>

        {/* Section 1 */}
        <section className="mb-8">
          <h2 className="text-xl font-semibold text-foreground mb-3">
            1. {t('terms.acceptance')}
          </h2>
          <p className="text-muted-foreground leading-relaxed">
            {t('terms.acceptanceText')}
          </p>
        </section>

        {/* Section 2 */}
        <section className="mb-8">
          <h2 className="text-xl font-semibold text-foreground mb-3">
            2. {t('terms.serviceDescription')}
          </h2>
          <p className="text-muted-foreground leading-relaxed">
            {t('terms.serviceDescriptionText')}
          </p>
        </section>

        {/* Section 3 */}
        <section className="mb-8">
          <h2 className="text-xl font-semibold text-foreground mb-3">
            3. {t('terms.userAccounts')}
          </h2>
          <p className="text-muted-foreground leading-relaxed">
            {t('terms.userAccountsText')}
          </p>
        </section>

        {/* Section 4 - Disclaimer */}
        <section className="mb-8">
          <h2 className="text-xl font-semibold text-foreground mb-3">
            4. {t('terms.disclaimer')}
          </h2>
          <div className="bg-amber-50 dark:bg-amber-950/30 border border-amber-300 dark:border-amber-700 rounded-lg p-4 mb-4">
            <p className="text-amber-800 dark:text-amber-300 font-medium text-sm">
              ⚠️ {t('terms.disclaimerHighlight')}
            </p>
          </div>
          <p className="text-muted-foreground leading-relaxed">
            {t('terms.disclaimerText')}
          </p>
        </section>

        {/* Section 5 */}
        <section className="mb-8">
          <h2 className="text-xl font-semibold text-foreground mb-3">
            5. {t('terms.intellectualProperty')}
          </h2>
          <p className="text-muted-foreground leading-relaxed">
            {t('terms.intellectualPropertyText')}
          </p>
        </section>

        {/* Section 6 */}
        <section className="mb-8">
          <h2 className="text-xl font-semibold text-foreground mb-3">
            6. {t('terms.dataUsage')}
          </h2>
          <p className="text-muted-foreground leading-relaxed">
            {t('terms.dataUsageText')}
          </p>
        </section>

        {/* Section 7 */}
        <section className="mb-8">
          <h2 className="text-xl font-semibold text-foreground mb-3">
            7. {t('terms.limitation')}
          </h2>
          <p className="text-muted-foreground leading-relaxed">
            {t('terms.limitationText')}
          </p>
        </section>

        {/* Section 8 */}
        <section className="mb-8">
          <h2 className="text-xl font-semibold text-foreground mb-3">
            8. {t('terms.governingLaw')}
          </h2>
          <p className="text-muted-foreground leading-relaxed">
            {t('terms.governingLawText')}
          </p>
        </section>

        {/* Section 9 */}
        <section className="mb-8">
          <h2 className="text-xl font-semibold text-foreground mb-3">
            9. {t('terms.contact')}
          </h2>
          <p className="text-muted-foreground leading-relaxed">
            {t('terms.contactText')}
          </p>
        </section>

        {/* Footer link */}
        <div className="mt-12 pt-8 border-t border-surface-border">
          <Link
            href={`/${locale}/privacy`}
            className="text-primary hover:text-primary-hover transition-colors text-sm font-medium"
          >
            {t('viewPrivacyPolicy')} →
          </Link>
        </div>
      </div>
    </div>
  );
}

'use client';

import { useState, useCallback, useEffect } from 'react';
import { useTranslations, useLocale } from 'next-intl';
import { useRouter } from 'next/navigation';
import { ShieldCheck, Copy, Check, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { OTPInput } from './OTPInput';
import { QRCodeDisplay } from './QRCodeDisplay';
import * as OTPAuth from 'otpauth';
import { twoFactor, TwoFactorSecret, BackupCodes } from '@/lib/twoFactor';
import { useAppStore } from '@/stores/useAppStore';
import { toast } from 'sonner';

type Step = 'setup' | 'success';

export function TwoFactorSetup() {
  const t = useTranslations('twoFactor');
  const router = useRouter();
  const locale = useLocale();
  const { user, setUser } = useAppStore();

  const [step, setStep] = useState<Step>('setup');
  const [secret, setSecret] = useState<TwoFactorSecret | null>(null);
  const [backupCodes, setBackupCodes] = useState<BackupCodes | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isGenerating, setIsGenerating] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [copiedCodes, setCopiedCodes] = useState(false);

  // Auto-generate secret on mount
  useEffect(() => {
    const generateSecret = async () => {
      try {
        const generatedSecret = await twoFactor.generateSecret();
        setSecret(generatedSecret);
      } catch {
        setError(t('errorGenerating'));
      } finally {
        setIsGenerating(false);
      }
    };
    generateSecret();
  }, [t]);

  const handleVerifyCode = useCallback(async (code: string) => {
    setIsLoading(true);
    setError(null);
    try {
      if (!user) throw new Error('No user');
      if (!secret) throw new Error('No secret');

      // Verify the code locally using the secret from generate
      const totp = new OTPAuth.TOTP({
        secret: OTPAuth.Secret.fromBase32(secret.secret),
        algorithm: 'SHA1',
        digits: 6,
        period: 30,
      });

      const delta = totp.validate({ token: code, window: 1 });
      if (delta === null) {
        setError(t('invalidCode'));
        setIsLoading(false);
        return;
      }

      // Code is valid — now enable 2FA on the backend
      const codes = await twoFactor.enable2FA(user.id);
      setBackupCodes(codes);
      setUser({ ...user, totpEnabled: true });
      setStep('success');
    } catch {
      setError(t('errorVerifying'));
    } finally {
      setIsLoading(false);
    }
  }, [user, setUser, t, secret]);

  const handleCopyBackupCodes = async () => {
    if (!backupCodes) return;
    try {
      await navigator.clipboard.writeText(backupCodes.codes.join('\n'));
      setCopiedCodes(true);
      setTimeout(() => setCopiedCodes(false), 2000);
    } catch {
      toast.error('Failed to copy key. Please try copying manually.');
    }
  };

  const handleCancel = () => {
    router.push(`/${locale}/settings/security`);
  };

  const handleComplete = () => {
    router.push(`/${locale}/settings/security`);
  };

  // Loading state while generating secret
  if (isGenerating) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[300px]">
        <Loader2 className="h-8 w-8 text-primary animate-spin mb-4" />
        <p className="text-muted-foreground">{t('loading')}</p>
      </div>
    );
  }

  // Step 1: QR Code + OTP Input
  if (step === 'setup' && secret) {
    return (
      <div className="flex flex-col lg:flex-row gap-8 lg:gap-12 max-w-4xl mx-auto">
        {/* Left: QR Code and Input */}
        <div className="flex-1 flex flex-col items-center">
          <div className="text-center mb-6">
            <div className="inline-flex items-center justify-center size-12 rounded-full bg-primary/10 text-primary mb-4">
              <ShieldCheck className="h-6 w-6" />
            </div>
            <h1 className="text-2xl font-bold text-foreground tracking-tight mb-2">
              {t('scanQRCode')}
            </h1>
            <p className="text-muted-foreground text-sm">
              {t('scanDescription')}
            </p>
          </div>

          <QRCodeDisplay
            qrCodeUrl={secret.qrCodeUrl}
            manualEntryKey={secret.manualEntryKey}
          />

          <div className="w-full max-w-sm mt-8">
            <label className="block text-center text-sm font-medium text-foreground mb-4">
              {t('enterCode')}
            </label>
            <OTPInput
              onComplete={handleVerifyCode}
              disabled={isLoading}
              error={!!error}
            />
            {error && (
              <p className="text-destructive text-sm text-center mt-3">{error}</p>
            )}
          </div>

          <div className="flex flex-col gap-4 mt-8 w-full max-w-xs">
            <Button
              onClick={handleCancel}
              variant="outline"
              className="text-foreground"
            >
              {t('cancelSetup')}
            </Button>
          </div>
        </div>

        {/* Right: Instructions */}
        <Card className="flex-1 lg:max-w-sm bg-muted/30 border-border">
          <CardContent className="px-3 py-2 lg:p-8">
            <h3 className="text-lg font-bold text-foreground mb-2 lg:mb-6">
              {t('setupInstructions')}
            </h3>
            <div className="flex flex-col gap-3 lg:gap-6">
              <div className="flex gap-4">
                <div className="flex-shrink-0 size-8 rounded-full bg-background border border-border flex items-center justify-center text-sm font-bold text-primary shadow-sm">
                  1
                </div>
                <div className="flex flex-col gap-1">
                  <h4 className="text-sm font-semibold text-foreground">
                    {t('step1Title')}
                  </h4>
                  <p className="text-sm text-muted-foreground leading-relaxed">
                    {t('step1Description')}
                  </p>
                </div>
              </div>
              <div className="flex gap-4">
                <div className="flex-shrink-0 size-8 rounded-full bg-background border border-border flex items-center justify-center text-sm font-bold text-primary shadow-sm">
                  2
                </div>
                <div className="flex flex-col gap-1">
                  <h4 className="text-sm font-semibold text-foreground">
                    {t('step2Title')}
                  </h4>
                  <p className="text-sm text-muted-foreground leading-relaxed">
                    {t('step2Description')}
                  </p>
                </div>
              </div>
              <div className="flex gap-4">
                <div className="flex-shrink-0 size-8 rounded-full bg-background border border-border flex items-center justify-center text-sm font-bold text-primary shadow-sm">
                  3
                </div>
                <div className="flex flex-col gap-1">
                  <h4 className="text-sm font-semibold text-foreground">
                    {t('step3Title')}
                  </h4>
                  <p className="text-sm text-muted-foreground leading-relaxed">
                    {t('step3Description')}
                  </p>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  // Step 2: Success + Backup Codes
  if (step === 'success' && backupCodes) {
    return (
      <div className="flex flex-col items-center text-center max-w-md mx-auto">
        <div className="inline-flex items-center justify-center size-16 rounded-full bg-primary/20 text-primary mb-6">
          <Check className="h-8 w-8" />
        </div>
        <h1 className="text-2xl lg:text-3xl font-bold text-foreground tracking-tight mb-3">
          {t('successTitle')}
        </h1>
        <p className="text-muted-foreground mb-6">
          {t('successDescription')}
        </p>

        {/* Backup Codes */}
        <Card className="w-full bg-muted/30 border-border mb-6">
          <CardContent className="p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-semibold text-foreground">
                {t('backupCodes')}
              </h3>
              <Button
                variant="outline"
                size="sm"
                onClick={handleCopyBackupCodes}
                className="h-8 text-foreground"
              >
                {copiedCodes ? (
                  <>
                    <Check className="h-4 w-4 mr-1 text-primary" />
                    {t('copied')}
                  </>
                ) : (
                  <>
                    <Copy className="h-4 w-4 mr-1" />
                    {t('copyAll')}
                  </>
                )}
              </Button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {backupCodes.codes.map((code, index) => (
                <code
                  key={index}
                  className="text-xs font-mono bg-background text-foreground px-2 py-1 rounded border border-border"
                >
                  {code}
                </code>
              ))}
            </div>
            <p className="text-xs text-muted-foreground mt-4">
              {t('backupCodesHint')}
            </p>
          </CardContent>
        </Card>

        <Button onClick={handleComplete} size="lg" className="w-full">
          {t('done')}
        </Button>
      </div>
    );
  }

  return null;
}

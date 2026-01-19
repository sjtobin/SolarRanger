'use client';

import { useState, useCallback } from 'react';
import { useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { ShieldCheck, KeyRound } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { OTPInput } from './OTPInput';
import { twoFactor } from '@/lib/twoFactor';
import { auth } from '@/lib/auth';
import { useAppStore } from '@/stores/useAppStore';

export function TwoFactorVerify() {
  const t = useTranslations('twoFactor');
  const router = useRouter();
  const { setUser } = useAppStore();

  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showBackupInput, setShowBackupInput] = useState(false);
  const [backupCode, setBackupCode] = useState('');


  const handleVerifyCode = useCallback(async (code: string) => {
    setIsLoading(true);
    setError(null);
    try {
      const isValid = await twoFactor.verifyCode(code);
      if (isValid) {
        // Get pending user and complete login
        const pendingUser = twoFactor.getPending2FAUser();
        if (pendingUser) {
          auth.setSession(pendingUser);
          setUser(pendingUser);
          twoFactor.clearPending2FAUser();
          router.push(`/${pendingUser.locale || 'en'}/`);
        }
      } else {
        setError(t('invalidCode'));
      }
    } catch {
      setError(t('errorVerifying'));
    } finally {
      setIsLoading(false);
    }
  }, [router, setUser, t]);

  const handleBackupCodeSubmit = async () => {
    if (!backupCode.trim()) return;
    
    setIsLoading(true);
    setError(null);
    try {
      // Mock: any backup code works for demo
      const pendingUser = twoFactor.getPending2FAUser();
      if (pendingUser) {
        auth.setSession(pendingUser);
        setUser(pendingUser);
        twoFactor.clearPending2FAUser();
        router.push(`/${pendingUser.locale || 'en'}/`);
      }
    } catch {
      setError(t('invalidBackupCode'));
    } finally {
      setIsLoading(false);
    }
  };

  const handleCancel = () => {
    twoFactor.clearPending2FAUser();
    router.push('/en/auth/login');
  };

  if (showBackupInput) {
    return (
      <div className="flex flex-col items-center text-center max-w-md mx-auto">
        <div className="inline-flex items-center justify-center size-16 rounded-full bg-primary/10 text-primary mb-6">
          <KeyRound className="h-8 w-8" />
        </div>
        <h1 className="text-2xl lg:text-3xl font-bold text-foreground tracking-tight mb-3">
          {t('useBackupCode')}
        </h1>
        <p className="text-muted-foreground mb-8">
          {t('backupCodeDescription')}
        </p>

        <div className="w-full max-w-xs mb-6">
          <input
            type="text"
            value={backupCode}
            onChange={(e) => setBackupCode(e.target.value.toUpperCase())}
            placeholder="XXXX-XXXX"
            className="w-full h-12 text-center rounded-lg border border-input bg-background text-foreground text-lg font-mono focus:border-primary focus:ring-2 focus:ring-primary/30 outline-none transition-all"
            disabled={isLoading}
          />
          {error && (
            <p className="text-destructive text-sm text-center mt-3">{error}</p>
          )}
        </div>

        <div className="flex flex-col gap-3 w-full max-w-xs">
          <Button
            onClick={handleBackupCodeSubmit}
            disabled={isLoading || !backupCode.trim()}
            size="lg"
            className="w-full"
          >
            {isLoading ? t('verifying') : t('verify')}
          </Button>
          <Button
            onClick={() => setShowBackupInput(false)}
            variant="ghost"
            className="text-muted-foreground"
          >
            {t('useAuthenticatorApp')}
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center text-center max-w-md mx-auto">
      <div className="inline-flex items-center justify-center size-16 rounded-full bg-primary/10 text-primary mb-6">
        <ShieldCheck className="h-8 w-8" />
      </div>
      <h1 className="text-2xl lg:text-3xl font-bold text-foreground tracking-tight mb-3">
        {t('verifyTitle')}
      </h1>
      <p className="text-muted-foreground mb-8">
        {t('verifyDescription')}
      </p>

      <div className="w-full max-w-sm mb-6">
        <OTPInput
          onComplete={handleVerifyCode}
          disabled={isLoading}
          error={!!error}
        />
        {error && (
          <p className="text-destructive text-sm text-center mt-3">{error}</p>
        )}
      </div>

      <div className="flex flex-col gap-3 w-full max-w-xs">
        <Button
          onClick={() => setShowBackupInput(true)}
          variant="outline"
          className="w-full text-foreground"
        >
          {t('useBackupCode')}
        </Button>
        <Button
          onClick={handleCancel}
          variant="outline"
          className="text-foreground"
        >
          {t('cancel')}
        </Button>
      </div>
    </div>
  );
}

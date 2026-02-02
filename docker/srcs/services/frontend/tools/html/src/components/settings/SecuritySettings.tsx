'use client';

import { useState } from 'react';
import { useTranslations, useLocale } from 'next-intl';
import { useRouter } from 'next/navigation';
import { ShieldCheck, ShieldOff } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { useAppStore } from '@/stores/useAppStore';
import { twoFactor } from '@/lib/twoFactor';

export function SecuritySettings() {
  const t = useTranslations('settings');
  const t2fa = useTranslations('twoFactor');
  const router = useRouter();
  const locale = useLocale();
  const { user, setUser } = useAppStore();

  const [isDisableDialogOpen, setIsDisableDialogOpen] = useState(false);
  const [password, setPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const is2FAEnabled = user?.totpEnabled || false;

  const handleToggle2FA = () => {
    if (is2FAEnabled) {
      // Show disable confirmation dialog
      setIsDisableDialogOpen(true);
    } else {
      // Navigate to 2FA setup
      router.push(`/${locale}/auth/2fa/setup`);
    }
  };

  const handleDisable2FA = async () => {
    if (!user || !password) {
      setError(t2fa('passwordRequired'));
      return;
    }

    setIsLoading(true);
    setError(null);
    try {
      const success = await twoFactor.disable2FA(user.id, password);
      if (success) {
        setUser({ ...user, totpEnabled: false });
        setIsDisableDialogOpen(false);
        setPassword('');
      } else {
        setError(t2fa('disableFailed'));
      }
    } catch {
      setError(t2fa('invalidPassword'));
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div className="flex flex-col gap-2 border-b border-surface-border pb-6">
        <h1 className="text-2xl font-bold text-foreground tracking-tight">
          {t('security.title')}
        </h1>
        <p className="text-muted-foreground text-base max-w-2xl">
          {t('security.description')}
        </p>
      </div>

      {/* Two-Factor Authentication */}
      <Card className="bg-surface-dark border-surface-border">
        <CardHeader>
          <div className="flex items-center gap-3">
            {is2FAEnabled ? (
              <div className="p-2 rounded-full bg-primary/10">
                <ShieldCheck className="h-5 w-5 text-primary" />
              </div>
            ) : (
              <div className="p-2 rounded-full bg-muted">
                <ShieldOff className="h-5 w-5 text-muted-foreground" />
              </div>
            )}
            <div>
              <CardTitle className="text-lg">{t('security.twoFactor')}</CardTitle>
              <CardDescription>{t('security.twoFactorDescription')}</CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="flex items-center gap-3">
            <Switch
              id="2fa-toggle"
              checked={is2FAEnabled}
              onCheckedChange={handleToggle2FA}
            />
            <Label htmlFor="2fa-toggle" className="text-sm">
              {is2FAEnabled ? t('security.enabled') : t('security.disabled')}
            </Label>
          </div>
        </CardContent>
      </Card>

      {/* Disable 2FA Dialog */}
      <Dialog open={isDisableDialogOpen} onOpenChange={setIsDisableDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-foreground">{t2fa('disableTitle')}</DialogTitle>
            <DialogDescription>{t2fa('disableDescription')}</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="password" className="text-foreground">{t2fa('confirmPassword')}</Label>
              <Input
                id="password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={t2fa('enterPassword')}
                className="text-foreground"
              />
              {error && <p className="text-sm text-destructive">{error}</p>}
            </div>
          </div>
          <DialogFooter className="gap-2">
            <Button
              variant="outline"
              className="text-foreground"
              onClick={() => {
                setIsDisableDialogOpen(false);
                setPassword('');
                setError(null);
              }}
            >
              {t2fa('cancel')}
            </Button>
            <Button
              variant="destructive"
              onClick={handleDisable2FA}
              disabled={isLoading || !password}
            >
              {isLoading ? t2fa('disabling') : t2fa('disable')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

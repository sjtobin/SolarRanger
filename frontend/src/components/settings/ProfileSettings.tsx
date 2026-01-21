'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { useAppStore } from '@/stores/useAppStore';
import { Camera } from 'lucide-react';
import { getInitials } from '@/lib/utils';

export function ProfileSettings() {
  const { isLoading } = useAppStore();

  if (isLoading) {
    return <ProfileSettingsSkeleton />;
  }

  return <ProfileForm />;
}

function ProfileForm() {
  const t = useTranslations('settings');
  const { user, setUser } = useAppStore();
  
  // Clean initialization: user is guaranteed to be loaded here
  const [fullName, setFullName] = useState(user?.fullName || '');
  const [isSaving, setIsSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  // No useEffect needed anymore!

  const handleSave = async () => {
    if (!user) return;
    
    setIsSaving(true);
    // Simulate API delay
    await new Promise((resolve) => setTimeout(resolve, 500));
    
    // Update user in store
    setUser({ ...user, fullName });
    
    // Also update in localStorage
    const storedUsers = JSON.parse(localStorage.getItem('ecoscout_users') || '[]');
    const updatedUsers = storedUsers.map((u: { email: string }) => 
      u.email === user.email ? { ...u, fullName } : u
    );
    localStorage.setItem('ecoscout_users', JSON.stringify(updatedUsers));
    
    setIsSaving(false);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div className="flex flex-col gap-2 border-b border-surface-border pb-6">
        <h1 className="text-2xl font-bold text-foreground tracking-tight">
          {t('profile.title')}
        </h1>
        <p className="text-muted-foreground text-base max-w-2xl">
          {t('profile.description')}
        </p>
      </div>

      {/* Avatar Section */}
      <div className="rounded-xl bg-surface-dark border border-surface-border p-6">
        <h3 className="text-lg font-bold text-foreground mb-4">{t('profile.avatar')}</h3>
        <div className="flex items-center gap-6">
          <div className="relative">
            <Avatar className="h-20 w-20">
              <AvatarImage src={user?.avatarUrl || undefined} alt={user?.fullName} />
              <AvatarFallback className="bg-primary/20 text-primary text-xl">
                {user?.fullName ? getInitials(user.fullName) : 'U'}
              </AvatarFallback>
            </Avatar>
            <button className="absolute bottom-0 right-0 p-1.5 rounded-full bg-primary text-background-dark hover:bg-primary/90 transition-colors">
              <Camera className="h-4 w-4" />
            </button>
          </div>
          <div className="flex flex-col gap-1">
            <p className="text-sm text-muted-foreground">
              {t('profile.avatarHint')}
            </p>
          </div>
        </div>
      </div>

      {/* Personal Information */}
      <div className="rounded-xl bg-surface-dark border border-surface-border p-6">
        <h3 className="text-lg font-bold text-foreground mb-4">{t('profile.personalInfo')}</h3>
        <div className="grid gap-6 max-w-md">
          <div className="space-y-2">
            <Label htmlFor="fullName" className="text-foreground font-medium">
              {t('profile.fullName')}
            </Label>
            <Input
              id="fullName"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="text-foreground bg-background border-input"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="email" className="text-foreground font-medium">
              {t('profile.email')}
            </Label>
            <Input
              id="email"
              value={user?.email || ''}
              disabled
              className="bg-muted text-foreground opacity-100 border-input"
            />
            <p className="text-[10px] text-muted-foreground">
              {t('profile.emailHint')}
            </p>
          </div>
        </div>
      </div>

      {/* Save Button */}
      <div className="flex justify-end">
        <Button
          onClick={handleSave}
          disabled={isSaving || fullName === user?.fullName}
          className="min-w-[140px]"
        >
          {isSaving ? t('profile.saving') : saved ? t('profile.saved') : t('profile.saveChanges')}
        </Button>
      </div>
    </div>
  );
}

function ProfileSettingsSkeleton() {
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2 border-b border-surface-border pb-6">
        <div className="h-8 w-48 bg-surface-border animate-pulse rounded-lg" />
        <div className="h-5 w-96 bg-surface-border animate-pulse rounded-lg" />
      </div>

      <div className="rounded-xl bg-surface-dark border border-surface-border p-6">
        <div className="h-6 w-32 bg-surface-border animate-pulse rounded-lg mb-4" />
        <div className="flex items-center gap-6">
          <div className="h-20 w-20 rounded-full bg-surface-border animate-pulse" />
          <div className="flex flex-col gap-2">
            <div className="h-4 w-64 bg-surface-border animate-pulse rounded" />
          </div>
        </div>
      </div>

      <div className="rounded-xl bg-surface-dark border border-surface-border p-6">
        <div className="h-6 w-48 bg-surface-border animate-pulse rounded-lg mb-4" />
        <div className="grid gap-6 max-w-md">
          <div className="space-y-2">
            <div className="h-5 w-24 bg-surface-border animate-pulse rounded" />
            <div className="h-10 w-full bg-surface-border animate-pulse rounded-lg" />
          </div>
          <div className="space-y-2">
            <div className="h-5 w-24 bg-surface-border animate-pulse rounded" />
            <div className="h-10 w-full bg-surface-border animate-pulse rounded-lg" />
          </div>
        </div>
      </div>
    </div>
  );
}

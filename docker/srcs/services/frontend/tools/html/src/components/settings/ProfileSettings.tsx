'use client';

import { useState, useRef } from 'react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { useAppStore } from '@/stores/useAppStore';
import { Camera, Loader2, Trash2 } from 'lucide-react';
import { getInitials } from '@/lib/utils';
import { userService } from '@/services/userService';
import { toast } from 'sonner';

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

  const [fullName, setFullName] = useState(user?.fullName || '');
  const [isSaving, setIsSaving] = useState(false);
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);
  const [isRemovingAvatar, setIsRemovingAvatar] = useState(false);
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleSave = async () => {
    if (!fullName.trim() || fullName === user?.fullName) return;

    setIsSaving(true);
    try {
      const updatedUser = await userService.updateProfile({ fullName: fullName.trim() });
      setUser(updatedUser);
      toast.success(t('profile.saveSuccess') || 'Profile updated!');
    } catch (error) {
      console.error('Profile update error:', error);
      toast.error(t('profile.saveError') || 'Failed to update profile');
    } finally {
      setIsSaving(false);
    }
  };

  const handleAvatarClick = () => {
    fileInputRef.current?.click();
  };

  const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Show preview immediately
    const previewUrl = URL.createObjectURL(file);
    setAvatarPreview(previewUrl);

    setIsUploadingAvatar(true);
    try {
      const { avatarUrl } = await userService.uploadAvatar(file);
      if (user) {
        setUser({ ...user, avatarUrl });
      }
      toast.success(t('profile.avatarSuccess') || 'Avatar updated!');
    } catch (error) {
      console.error('Avatar upload error:', error);
      toast.error(t('profile.avatarError') || 'Failed to upload avatar');
      setAvatarPreview(null); // Revert preview on error
    } finally {
      setIsUploadingAvatar(false);
      // Reset file input so the same file can be selected again
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleRemoveAvatar = async () => {
    setIsRemovingAvatar(true);
    try {
      await userService.removeAvatar();
      if (user) setUser({ ...user, avatarUrl: null });
      setAvatarPreview(null);
      toast.success(t('profile.avatarRemoved') || 'Avatar removed');
    } catch (error) {
      console.error('Avatar remove error:', error);
      toast.error(t('profile.avatarRemoveError') || 'Failed to remove avatar');
    } finally {
      setIsRemovingAvatar(false);
    }
  };

  const currentAvatar = avatarPreview ?? user?.avatarUrl ?? undefined;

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
              <AvatarImage src={currentAvatar} alt={user?.fullName} />
              <AvatarFallback className="bg-primary/20 text-primary text-xl">
                {user?.fullName ? getInitials(user.fullName) : 'U'}
              </AvatarFallback>
            </Avatar>
          </div>
          <div className="flex flex-col gap-2">
            <div className="flex items-center gap-2">
              <button
                onClick={handleAvatarClick}
                disabled={isUploadingAvatar || isRemovingAvatar}
                className="flex items-center gap-2 px-3 py-1.5 text-sm rounded-lg bg-primary/10 text-primary hover:bg-primary/20 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isUploadingAvatar
                  ? <Loader2 className="h-4 w-4 animate-spin" />
                  : <Camera className="h-4 w-4" />
                }
                {isUploadingAvatar ? 'Uploading...' : t('profile.changeAvatar') || 'Change photo'}
              </button>
              {currentAvatar && (
                <button
                  onClick={handleRemoveAvatar}
                  disabled={isRemovingAvatar || isUploadingAvatar}
                  className="flex items-center gap-2 px-3 py-1.5 text-sm rounded-lg bg-destructive/10 text-destructive hover:bg-destructive/20 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isRemovingAvatar
                    ? <Loader2 className="h-4 w-4 animate-spin" />
                    : <Trash2 className="h-4 w-4" />
                  }
                  {isRemovingAvatar ? 'Removing...' : t('profile.removeAvatar') || 'Remove'}
                </button>
              )}
            </div>
            <p className="text-xs text-muted-foreground/60">
              JPG, PNG, WEBP accepted
            </p>
          </div>
        </div>

        {/* Hidden file input */}
        <input
          ref={fileInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="hidden"
          onChange={handleAvatarChange}
        />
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
          disabled={!fullName.trim() || fullName === user?.fullName || isSaving}
          className="min-w-[140px]"
        >
          {isSaving
            ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" />{t('profile.saving') || 'Saving...'}</>
            : t('profile.saveChanges')
          }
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

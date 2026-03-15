'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations, useLocale } from 'next-intl';
import { Trash2, AlertTriangle } from 'lucide-react';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useAppStore } from '@/stores/useAppStore';
import { toast } from 'sonner';

export function DeleteAccountModal() {
  const t = useTranslations('settings');
  const locale = useLocale();
  const router = useRouter();
  const { user, logout } = useAppStore();
  
  const [isOpen, setIsOpen] = useState(false);
  const [confirmText, setConfirmText] = useState('');
  const [isDeleting, setIsDeleting] = useState(false);

  const handleDelete = async () => {
    if (confirmText !== 'DELETE') return;
    
    setIsDeleting(true);
    
    try {
      const { userService } = await import('@/services/userService');
      const { useMapStore } = await import('@/stores/useMapStore');
      const { useAppStore } = await import('@/stores/useAppStore');

      // 1. Kill active jobs if any
      const currentJobId = useMapStore.getState().jobId;
      if (currentJobId) {
        try {
          await fetch(`/api/jobs/${currentJobId}`, { method: 'DELETE' });
        } catch (err) {
          console.error('Failed to cancel job during account deletion:', err);
        }
      }

      // 2. Delete account
      await userService.deleteAccount(confirmText);

      // 3. Perform logout and reset all stores
      await logout();
      useMapStore.getState().resetStore();
      useAppStore.getState().resetStore();

      // 4. Redirect
      router.replace(`/${locale || 'en'}/auth/login`);
    } catch (error: any) {
      console.error('Delete account error:', error);
      toast.error(error.message || t('privacy.deleteAccountError') || 'Failed to delete account');
      setIsDeleting(false);
    }
  };

  return (
    <>
      {/* Danger Zone Card */}
      <div className="relative overflow-hidden rounded-xl bg-surface-dark border border-red-500/30 shadow-lg transition-all hover:border-red-500/50 hover:shadow-red-500/5">
        {/* Subtle red shine */}
        <div className="absolute top-0 right-0 w-[400px] h-full bg-gradient-to-l from-red-500/5 to-transparent pointer-events-none" />
        
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6 p-8">
          <div className="flex max-w-xl flex-1 flex-col gap-3">
            <h4 className="text-red-500 text-xl font-bold flex items-center gap-2">
              <AlertTriangle className="h-5 w-5" />
              {t('privacy.deleteAccount')}
            </h4>
            <p className="text-muted-foreground text-base font-medium leading-relaxed">
              {t('privacy.deleteAccountDescription')}
            </p>
          </div>
          <Button
            variant="outline"
            onClick={() => setIsOpen(true)}
            className="shrink-0 flex items-center gap-2 h-12 px-6 border-red-500/30 text-red-500 hover:bg-red-500 hover:text-white hover:border-red-500 transition-all bg-transparent"
          >
            <Trash2 className="h-5 w-5" />
            <span>{t('privacy.deleteAccount')}</span>
          </Button>
        </div>
      </div>

      {/* Confirmation Dialog */}
      <AlertDialog open={isOpen} onOpenChange={setIsOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <div className="flex items-center gap-3 text-red-500 mb-2">
              <AlertTriangle className="h-6 w-6" />
              <AlertDialogTitle className="text-red-500">
                {t('privacy.deleteAccountConfirm')}
              </AlertDialogTitle>
            </div>
            <AlertDialogDescription>
              {t('privacy.deleteAccountWarning')}
            </AlertDialogDescription>
          </AlertDialogHeader>
          
          <div className="py-4">
            <Label htmlFor="confirmDelete" className="text-foreground font-medium">
              {t('privacy.typeDelete')}
            </Label>
            <Input
              id="confirmDelete"
              value={confirmText}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setConfirmText(e.target.value)}
              placeholder="DELETE"
              className="mt-2 text-foreground bg-background border-input"
            />
          </div>

          <AlertDialogFooter>
            <AlertDialogCancel className="text-foreground">
              {t('privacy.cancel')}
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              disabled={confirmText !== 'DELETE' || isDeleting}
              className="bg-red-600 text-white hover:bg-red-700"
            >
              {isDeleting ? t('privacy.deleting') : t('privacy.confirmDelete')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

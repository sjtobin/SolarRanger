'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { UserRole } from '@/types/team';
import { teamService } from '@/lib/team';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Mail } from 'lucide-react';

interface InviteModalProps {
  isOpen: boolean;
  onClose: () => void;
  onInviteSent: () => void;
}

const roleOptions: { value: UserRole; label: string }[] = [
  { value: 'admin', label: 'Admin' },
  { value: 'user', label: 'User' },
];

export function InviteModal({ isOpen, onClose, onInviteSent }: InviteModalProps) {
  const t = useTranslations('team');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<UserRole>('user');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!email || !email.includes('@')) {
      setError(t('inviteModal.errors.invalidEmail'));
      return;
    }

    setIsLoading(true);
    try {
      await teamService.inviteColleague(email, role);
      onInviteSent();
      setEmail('');
      setRole('user');
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : t('inviteModal.errors.failedToSend'));
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-gray-900 dark:text-gray-50">
            <Mail className="h-5 w-5 text-primary" />
            {t('inviteColleague')}
          </DialogTitle>
          <DialogDescription className="dark:text-gray-400">
            {t('inviteModal.inviteDescription')}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit}>
          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label htmlFor="email" className="text-gray-900 dark:text-gray-50">{t('inviteModal.emailAddress')}</Label>
              <Input
                id="email"
                name="email"
                autoComplete="email"
                type="email"
                placeholder="colleague@company.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={isLoading}
                className="text-gray-900 dark:text-gray-50 placeholder:text-gray-400 dark:placeholder:text-gray-500 dark:bg-muted/50"
              />
            </div>

            <div className="grid gap-2">
              <Label htmlFor="role" className="text-gray-900 dark:text-gray-50">{t('role')}</Label>
              <Select
                value={role}
                onValueChange={(value) => setRole(value as UserRole)}
                disabled={isLoading}
              >
                <SelectTrigger id="role" className="text-gray-900 dark:text-gray-50 dark:bg-muted/50">
                  <SelectValue placeholder={t('inviteModal.selectRole')} />
                </SelectTrigger>
                <SelectContent>
                  {roleOptions.map((option) => (
                    <SelectItem key={option.value} value={option.value} className="text-gray-900 dark:text-gray-50">
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {error && (
              <p className="text-sm text-destructive">{error}</p>
            )}
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose} disabled={isLoading} className="text-gray-700 dark:text-gray-300 dark:border-gray-600 dark:hover:bg-muted">
              {t('inviteModal.cancel')}
            </Button>
            <Button type="submit" disabled={isLoading}>
              {isLoading ? t('inviteModal.sending') : t('inviteModal.sendInvitation')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

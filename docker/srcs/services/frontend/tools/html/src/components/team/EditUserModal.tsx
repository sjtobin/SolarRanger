'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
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
import { TeamMember, UserRole } from '@/types/team';
import { toast } from 'sonner';

interface EditUserModalProps {
  user: TeamMember | null;
  isOpen: boolean;
  onClose: () => void;
  onSave: (userId: string, data: { fullName: string; role: UserRole }) => Promise<void>;
}

export function EditUserModal({ user, isOpen, onClose, onSave }: EditUserModalProps) {
  const t = useTranslations('team');
  const [fullName, setFullName] = useState(user?.fullName || '');
  const [role, setRole] = useState<UserRole>(user?.role || 'user');
  const [isLoading, setIsLoading] = useState(false);

  // Reset form when user changes
  if (user && fullName === '' && user.fullName) {
    setFullName(user.fullName);
    setRole(user.role);
  }

  const handleSave = async () => {
    if (!user) return;

    setIsLoading(true);
    try {
      await onSave(user.id, { fullName, role });
      onClose();
    } catch (error: any) {
      const rawMessage = error?.message || 'Failed to update user';
      const isSelfRoleChangeError = /admin can not change its own role/i.test(rawMessage);

      toast.error(
        isSelfRoleChangeError
          ? 'You cannot change your own admin role.'
          : rawMessage
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleOpenChange = (open: boolean) => {
    if (!open) {
      onClose();
      // Reset form state
      setFullName('');
      setRole('user');
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-foreground">{t('editUser.editUserTitle')}</DialogTitle>
          <DialogDescription className="sr-only">
            Edit the selected team member's name and role.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          {/* Full Name */}
          <div className="space-y-2">
            <Label htmlFor="fullName" className="text-foreground font-medium">{t('editUser.fullName')}</Label>
            <Input
              id="fullName"
              value={fullName}
              disabled
              className="bg-muted text-foreground opacity-100 border-input"
            />
            <p className="text-[10px] text-muted-foreground">{t('editUser.nameManagedHint')}</p>
          </div>

          {/* Email (Read-only) */}
          <div className="space-y-2">
            <Label htmlFor="email" className="text-foreground font-medium">{t('editUser.email')}</Label>
            <Input
              id="email"
              value={user?.email || ''}
              disabled
              className="bg-muted text-foreground opacity-100 border-input"
            />
          </div>

          {/* Role */}
          <div className="space-y-2">
            <Label htmlFor="role" className="text-foreground font-medium">{t('editUser.role')}</Label>
            <Select value={role} onValueChange={(value: UserRole) => setRole(value)}>
              <SelectTrigger id="role" className="text-foreground border-input bg-background">
                <SelectValue placeholder="Select role" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="admin">{t('roles.admin')}</SelectItem>
                <SelectItem value="user">{t('roles.user')}</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={isLoading} className="text-foreground border-input hover:bg-muted">
            {t('editUser.cancel')}
          </Button>
          <Button onClick={handleSave} disabled={isLoading}>
            {isLoading ? t('editUser.saving') : t('editUser.saveChanges')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

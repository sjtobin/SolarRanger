'use client';

import { useState, useEffect } from 'react';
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
import { Input } from '@/components/ui/input';
import { TeamMember } from '@/types/team';

interface DeleteUserDialogProps {
  user: TeamMember | null;
  isOpen: boolean;
  onClose: () => void;
  onConfirm: (userId: string) => Promise<void>;
}

export function DeleteUserDialog({ user, isOpen, onClose, onConfirm }: DeleteUserDialogProps) {
  const [confirmText, setConfirmText] = useState('');

  // Reset input when modal opens/closes
  useEffect(() => {
    if (isOpen) {
      setConfirmText('');
    }
  }, [isOpen]);

  const handleConfirm = async () => {
    if (!user || confirmText !== 'DELETE') return;
    await onConfirm(user.id);
    onClose();
  };

  return (
    <AlertDialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle className="text-gray-900 dark:text-gray-50">Delete Team Member</AlertDialogTitle>
          <AlertDialogDescription className="text-gray-500 dark:text-gray-400">
            Are you sure you want to remove <strong className="text-gray-900 dark:text-gray-50">{user?.fullName}</strong> from the team?
            This action cannot be undone.
          </AlertDialogDescription>
          <div className="mt-4 space-y-2">
            <p className="text-sm font-medium text-destructive">
              Please type <strong>DELETE</strong> to confirm.
            </p>
            <Input
              value={confirmText}
              onChange={(e) => setConfirmText(e.target.value)}
              placeholder="DELETE"
              className="mt-2"
            />
          </div>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel onClick={onClose} className="text-gray-700 dark:text-gray-300">Cancel</AlertDialogCancel>
          <AlertDialogAction
            onClick={handleConfirm}
            disabled={confirmText !== 'DELETE'}
            className="bg-destructive text-destructive-foreground hover:bg-destructive/90 disabled:opacity-50"
          >
            Delete
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

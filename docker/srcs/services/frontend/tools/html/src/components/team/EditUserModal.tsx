'use client';

import { useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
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

interface EditUserModalProps {
  user: TeamMember | null;
  isOpen: boolean;
  onClose: () => void;
  onSave: (userId: string, data: { fullName: string; department: string; role: UserRole }) => Promise<void>;
}

export function EditUserModal({ user, isOpen, onClose, onSave }: EditUserModalProps) {
  const [fullName, setFullName] = useState(user?.fullName || '');
  const [department, setDepartment] = useState(user?.department || '');
  const [role, setRole] = useState<UserRole>(user?.role || 'user');
  const [isLoading, setIsLoading] = useState(false);

  // Reset form when user changes
  if (user && fullName === '' && user.fullName) {
    setFullName(user.fullName);
    setDepartment(user.department);
    setRole(user.role);
  }

  const handleSave = async () => {
    if (!user) return;
    
    setIsLoading(true);
    try {
      await onSave(user.id, { fullName, department, role });
      onClose();
    } catch (error) {
      console.error('Failed to update user:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleOpenChange = (open: boolean) => {
    if (!open) {
      onClose();
      // Reset form state
      setFullName('');
      setDepartment('');
      setRole('user');
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-foreground">Edit Team Member</DialogTitle>
        </DialogHeader>

        <div className="space-y-4 py-4">
          {/* Full Name */}
          <div className="space-y-2">
            <Label htmlFor="fullName" className="text-foreground font-medium">Full Name</Label>
            <Input
              id="fullName"
              value={fullName}
              disabled
              className="bg-muted text-foreground opacity-100 border-input"
            />
            <p className="text-[10px] text-muted-foreground">Name is managed by the user in their settings.</p>
          </div>

          {/* Email (Read-only) */}
          <div className="space-y-2">
            <Label htmlFor="email" className="text-foreground font-medium">Email</Label>
            <Input
              id="email"
              value={user?.email || ''}
              disabled
              className="bg-muted text-foreground opacity-100 border-input"
            />
          </div>

          {/* Department */}
          <div className="space-y-2">
            <Label htmlFor="department" className="text-foreground font-medium">Department</Label>
            <Input
              id="department"
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              placeholder="Enter department"
              className="text-foreground border-input bg-background"
            />
          </div>

          {/* Role */}
          <div className="space-y-2">
            <Label htmlFor="role" className="text-foreground font-medium">Role</Label>
            <Select value={role} onValueChange={(value: UserRole) => setRole(value)}>
              <SelectTrigger id="role" className="text-foreground border-input bg-background">
                <SelectValue placeholder="Select role" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="admin">Admin</SelectItem>
                <SelectItem value="user">User</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={isLoading} className="text-foreground border-input hover:bg-muted">
            Cancel
          </Button>
          <Button onClick={handleSave} disabled={isLoading}>
            {isLoading ? 'Saving...' : 'Save Changes'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

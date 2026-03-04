'use client';

import { TeamMember, UserRole } from '@/types/team';
import { OnlineStatus } from './OnlineStatus';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Pencil, Trash2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { cn, getInitials } from '@/lib/utils';

interface TeamListProps {
  members: TeamMember[];
  totalMembers: number;          // total across all pages
  isLoading?: boolean;
  currentPage: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  onEditMember?: (member: TeamMember) => void;
  onDeleteMember?: (member: TeamMember) => void;
  isAdmin?: boolean;
}

const roleColors: Record<UserRole, string> = {
  admin: 'bg-amber-500 text-amber-950 border-amber-600 font-semibold',
  user: 'bg-sky-500 text-sky-950 border-sky-600 font-semibold',
};

const roleLabels: Record<UserRole, string> = {
  admin: 'Admin',
  user: 'User',
};



export function TeamList({
  members,
  totalMembers,
  isLoading,
  currentPage,
  totalPages,
  onPageChange,
  onEditMember,
  onDeleteMember,
  isAdmin = false,
}: TeamListProps) {
  const t = useTranslations('team');


  if (isLoading) {
    return (
      <div className="bg-surface-dark border border-surface-border rounded-xl p-8 text-center">
        <p className="text-muted-foreground">Loading team members...</p>
      </div>
    );
  }

  return (
    <div className="bg-surface-dark border border-surface-border rounded-xl overflow-hidden shadow-lg">
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-surface-border bg-muted/30">
              <th className="px-6 py-4 text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                {t('member')}
              </th>
              <th className="px-6 py-4 text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                {t('role')}
              </th>
              <th className="px-6 py-4 text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                {t('lastActive')}
              </th>
              <th className="px-6 py-4 text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                {t('status')}
              </th>
              <th className="px-6 py-4 text-xs font-semibold text-muted-foreground uppercase tracking-wider text-right">
                {t('actions')}
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-surface-border">
            {members.map((member) => (
              <tr
                key={member.id}
                className="group hover:bg-muted/20 transition-colors"
              >
                {/* Member */}
                <td className="px-6 py-4 whitespace-nowrap">
                  <div className="flex items-center">
                    <Avatar className="h-10 w-10">
                      <AvatarImage src={member.avatarUrl || undefined} alt={member.fullName} />
                      <AvatarFallback className="bg-primary/20 text-primary">
                        {getInitials(member.fullName)}
                      </AvatarFallback>
                    </Avatar>
                    <div className="ml-4">
                      <div className="text-sm font-medium text-foreground group-hover:text-primary transition-colors">
                        {member.fullName}
                      </div>
                      <div className="text-sm text-muted-foreground">
                        {member.email}
                      </div>
                    </div>
                  </div>
                </td>

                {/* Role */}
                <td className="px-6 py-4 whitespace-nowrap">
                  <span
                    className={cn(
                      'inline-flex items-center px-2.5 py-0.5 rounded text-xs font-medium border',
                      roleColors[member.role]
                    )}
                  >
                    {roleLabels[member.role]}
                  </span>
                </td>

                {/* Last Active */}
                <td className="px-6 py-4 whitespace-nowrap">
                  <div className="text-sm text-muted-foreground">
                    {member.lastActive}
                  </div>
                </td>

                {/* Status */}
                <td className="px-6 py-4 whitespace-nowrap">
                  <OnlineStatus status={member.status} />
                </td>

                {/* Actions */}
                <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                  {isAdmin && (
                    <div className="flex justify-end gap-2">
                      <Button
                        variant="ghost"
                        size="icon"
                        className="text-muted-foreground hover:text-primary"
                        onClick={() => onEditMember?.(member)}
                        title="Edit user"
                      >
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="text-muted-foreground hover:text-destructive"
                        onClick={() => onDeleteMember?.(member)}
                        title="Delete user"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      <div className="px-6 py-4 flex items-center justify-between border-t border-surface-border bg-muted/30">
        <div className="text-sm text-muted-foreground">
          Showing{' '}
          <span className="font-medium text-foreground">
            {totalMembers === 0 ? 0 : (currentPage - 1) * 5 + 1}
          </span>{' '}
          to{' '}
          <span className="font-medium text-foreground">
            {Math.min(currentPage * 5, totalMembers)}
          </span>{' '}
          of{' '}
          <span className="font-medium text-foreground">{totalMembers}</span>{' '}
          results
        </div>
        <div className="flex items-center gap-1">
          <Button
            variant="outline"
            size="sm"
            onClick={() => onPageChange(currentPage - 1)}
            disabled={currentPage <= 1}
          >
            Previous
          </Button>
          {/* Page number buttons */}
          {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => (
            <Button
              key={page}
              variant={page === currentPage ? 'default' : 'outline'}
              size="sm"
              onClick={() => onPageChange(page)}
              className="w-8 h-8 p-0"
            >
              {page}
            </Button>
          ))}
          <Button
            variant="outline"
            size="sm"
            onClick={() => onPageChange(currentPage + 1)}
            disabled={currentPage >= totalPages}
          >
            Next
          </Button>
        </div>
      </div>
    </div>
  );
}

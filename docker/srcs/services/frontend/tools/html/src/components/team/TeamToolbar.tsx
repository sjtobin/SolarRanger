'use client';

import { Search } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { useTranslations } from 'next-intl';
import { UserRole, OnlineStatus } from '@/types/team';

interface TeamToolbarProps {
  searchQuery: string;
  onSearchChange: (query: string) => void;
  roleFilter: UserRole | 'all';
  onRoleFilterChange: (role: UserRole | 'all') => void;
  statusFilter: OnlineStatus | 'all';
  onStatusFilterChange: (status: OnlineStatus | 'all') => void;
}

export function TeamToolbar({
  searchQuery,
  onSearchChange,
  roleFilter,
  onRoleFilterChange,
  statusFilter,
  onStatusFilterChange,
}: TeamToolbarProps) {
  const t = useTranslations('team');

  return (
    <div className="flex flex-col md:flex-row gap-4 justify-between items-start md:items-center bg-surface-dark/50 p-2 rounded-xl border border-surface-border">
      {/* Search */}
      <div className="w-full md:w-80 lg:w-96 relative">
        <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
          <Search className="h-5 w-5 text-muted-foreground" />
        </div>
        <Input
          className="pl-10 bg-muted/50"
          placeholder={t('searchPlaceholder')}
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
        />
      </div>

      {/* Filter Chips */}
      <div className="flex gap-2 overflow-x-auto w-full md:w-auto pb-1 md:pb-0">
        {/* Role Filter */}
        <Button
          variant="outline"
          size="sm"
          className="whitespace-nowrap"
          onClick={() => {
            const roles: (UserRole | 'all')[] = ['all', 'admin', 'user'];
            const currentIndex = roles.indexOf(roleFilter);
            const nextIndex = (currentIndex + 1) % roles.length;
            onRoleFilterChange(roles[nextIndex]);
          }}
        >
          {t('role')}: {roleFilter === 'all' ? 'All' : roleFilter.charAt(0).toUpperCase() + roleFilter.slice(1)}
        </Button>

        {/* Status Filter */}
        <Button
          variant="outline"
          size="sm"
          className="whitespace-nowrap"
          onClick={() => {
            const statuses: (OnlineStatus | 'all')[] = ['all', 'online', 'offline', 'away'];
            const currentIndex = statuses.indexOf(statusFilter);
            const nextIndex = (currentIndex + 1) % statuses.length;
            onStatusFilterChange(statuses[nextIndex]);
          }}
        >
          {t('statusHeader')}: {statusFilter === 'all' ? 'All' : statusFilter.charAt(0).toUpperCase() + statusFilter.slice(1)}
        </Button>
      </div>
    </div>
  );
}

'use client';

import { OnlineStatus as Status } from '@/types/team';
import { cn } from '@/lib/utils';
import { useTranslations } from 'next-intl';

interface OnlineStatusProps {
  status: Status;
  showLabel?: boolean;
  className?: string;
}

const statusConfig = {
  online: {
    color: 'bg-primary',
    glow: 'shadow-[0_0_8px_rgba(19,236,91,0.6)]',
    label: 'Online',
  },
  offline: {
    color: 'bg-gray-500',
    glow: '',
    label: 'Offline',
  },
  away: {
    color: 'bg-amber-500',
    glow: 'shadow-[0_0_8px_rgba(245,158,11,0.4)]',
    label: 'Away',
  },
};

export function OnlineStatus({ status, showLabel = true, className }: OnlineStatusProps) {
  const t = useTranslations('team');
  const config = statusConfig[status];

  return (
    <div className={cn('flex items-center gap-2', className)}>
      <div
        className={cn(
          'h-2 w-2 rounded-full',
          config.color,
          config.glow
        )}
      />
      {showLabel && (
        <span
          className={cn(
            'text-sm',
            status === 'online' ? 'text-foreground' : 'text-muted-foreground'
          )}
        >
          {t(`status.${status}`)}
        </span>
      )}
    </div>
  );
}

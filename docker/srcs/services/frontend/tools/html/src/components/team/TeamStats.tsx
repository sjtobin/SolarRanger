'use client';

import { TeamStats as Stats } from '@/types/team';
import { Users, Wifi, Mail } from 'lucide-react';
import { useTranslations } from 'next-intl';

interface TeamStatsProps {
  stats: Stats;
  isLoading?: boolean;
}

export function TeamStats({ stats, isLoading }: TeamStatsProps) {
  const t = useTranslations('team');

  const cards = [
    {
      label: t('totalMembers'),
      value: stats.totalMembers,
      icon: Users,
      pulse: false,
    },
    {
      label: t('onlineNow'),
      value: stats.onlineNow,
      icon: Wifi,
      pulse: true,
    },
    {
      label: t('pendingInvites'),
      value: stats.pendingInvites,
      icon: Mail,
      pulse: false,
    },
  ];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
      {cards.map((card) => (
        <div
          key={card.label}
          className="flex flex-col gap-1 p-4 rounded-xl bg-surface-dark border border-surface-border shadow-sm"
        >
          <div className="flex items-center justify-between">
            <p className="text-muted-foreground text-sm font-medium uppercase tracking-wider">
              {card.label}
            </p>
            <card.icon className="h-6 w-6 text-primary/50" />
          </div>
          <div className="flex items-baseline gap-2 mt-2">
            <p className="text-foreground text-2xl font-bold">
              {isLoading ? '—' : card.value}
            </p>
            {card.pulse && !isLoading && (
              <span className="flex size-2.5 rounded-full bg-primary animate-pulse" />
            )}
          </div>
        </div>
      ))}
    </div>
  );
}

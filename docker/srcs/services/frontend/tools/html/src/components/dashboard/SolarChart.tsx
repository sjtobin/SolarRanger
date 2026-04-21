'use client';

import { useState, useEffect } from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from 'recharts';
import { MonthlyData } from '@/services/mockDashboardData';
import { useTranslations } from 'next-intl';

interface SolarChartProps {
  data: MonthlyData[];
  totalAnnualEnergy?: number; // Optional now as it is used in parent for title
  className?: string;
}

export function SolarChart({ data, className }: SolarChartProps) {
  const t = useTranslations('dashboard');
  const [isMounted, setIsMounted] = useState(false);

  // Delay chart render until after mount to ensure parent container has valid dimensions
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setIsMounted(true);
  }, []);

  // Use a gradient-like coloring for bars based on intensity
  const getBarColor = (energy: number) => {
    // Determine max energy in the set for scaling
    const maxEnergy = Math.max(...data.map(d => d.energy));
    const normalized = energy / maxEnergy;
    
    // Lerp between yellow (low) and red/orange (high)
    if (normalized > 0.8) return '#F97316'; // orange-500
    if (normalized > 0.6) return '#FBBF24'; // amber-400
    return '#FCD34D'; // amber-300
  };

  const formatMonth = (value: any) => {
    if (typeof value === 'string' && value.includes('-')) {
      const parts = value.split('-');
      const month = parseInt(parts[1], 10);
      const monthsKey = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
      const monthIndex = month - 1;
      
      // Safety check just in case
      if (monthIndex >= 0 && monthIndex < 12) {
        return t(`months.${monthsKey[monthIndex]}`);
      }
      return value;
    }
    return value;
  };

  // Don't render chart until mounted to avoid "width(-1)" error from Recharts
  if (!isMounted) {
    return <div className={`min-h-[300px] w-full min-w-0 ${className || ''}`} />;
  }

  return (
    <div className={`min-h-[300px] w-full min-w-0 [&_*]:outline-none ${className || ''}`}>
      <ResponsiveContainer width="100%" height={300} debounce={50}>
        <BarChart
          data={data}
          margin={{
            top: 10,
            right: 0,
            left: -20,
            bottom: 0,
          }}
        >
          <CartesianGrid strokeDasharray="3 3" opacity={0.1} vertical={false} />
          <XAxis 
            dataKey="month" 
            tick={{ fill: '#94a3b8', fontSize: 10 }} 
            axisLine={false}
            tickLine={false}
            interval={0}
            tickFormatter={formatMonth}
          />
          <YAxis 
            tick={{ fill: '#94a3b8', fontSize: 12 }}
            axisLine={false}
            tickLine={false}
            tickFormatter={(value) => `${(value / 1000).toFixed(0)}k`} 
          />
          <Tooltip 
            cursor={false}
            contentStyle={{ 
              backgroundColor: '#1c2e24', 
              borderColor: '#28392e',
              borderRadius: '8px',
              padding: '6px 10px',
              fontSize: '12px',
            }}
            labelStyle={{ color: '#ffffff', fontWeight: 600, marginBottom: '2px', fontSize: '13px' }}
            labelFormatter={formatMonth}
            itemStyle={{ color: '#9db9a6', fontSize: '13px' }}
            formatter={(value) => [
              `${(typeof value === 'number' ? value : 0).toLocaleString(undefined, { 
                minimumFractionDigits: 2, 
                maximumFractionDigits: 2 
              })} kWh`, 
              t('energyLabel')
            ]}
            position={{ y: 0 }}
            offset={20}
          />
          <Bar dataKey="energy" radius={[4, 4, 0, 0]}>
            {data.map((entry, index) => (
              <Cell key={`cell-${index}`} fill={getBarColor(entry.energy)} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

import { getTranslations, setRequestLocale } from 'next-intl/server';
import MapControls from '@/components/Map/MapControls';
import LazyMap3D from '@/components/Map/LazyMap3D';
import { DrawingToolsWrapper } from '@/components/Map/DrawingToolsWrapper';
import { AreaInfoPanel } from '@/components/Map/AreaInfoPanel';

interface PageProps {
  params: Promise<{ locale: string }>;
}

export default async function MapPage({ params }: PageProps) {
  const { locale } = await params;
  
  // Enable static rendering
  setRequestLocale(locale);
  
  const t = await getTranslations({ locale, namespace: 'map' });

  return (
    <div className="relative w-full h-full min-h-[calc(100vh-4rem)] lg:min-h-screen">
      <LazyMap3D className="w-full h-full" />
      <MapControls />
      
      {/* Drawing Tools (renders polygon drawer controls) */}
      <DrawingToolsWrapper />
      
      {/* Area Info Panel (shows selected polygon info) */}
      <AreaInfoPanel />
      
      {/* Overlay Title */}
      <div className="absolute top-4 left-4 z-10 bg-background/80 backdrop-blur px-4 py-2 rounded border border-border">
          <h1 className="text-sm font-semibold text-foreground">{t('title')}</h1>
      </div>
    </div>
  );
}

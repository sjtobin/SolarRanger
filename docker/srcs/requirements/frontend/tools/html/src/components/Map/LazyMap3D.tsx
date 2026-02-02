'use client';

import dynamic from 'next/dynamic';

const Map3D = dynamic(() => import('./Map3D'), { 
  ssr: false,
  loading: () => (
    <div className="w-full h-full bg-muted/10 animate-pulse flex items-center justify-center">
      <span className="text-muted-foreground">Loading Map...</span>
    </div>
  )
});

export default function LazyMap3D(props: React.ComponentProps<typeof Map3D>) {
  return <Map3D {...props} />;
}

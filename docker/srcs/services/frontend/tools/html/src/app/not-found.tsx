'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

export default function GlobalNotFound() {
  const router = useRouter();

  // Attempt to redirect to default locale on global 404
  useEffect(() => {
    router.replace('/en');
  }, [router]);

  return (
    <html lang="en">
      <body>
        <div style={{ display: 'flex', height: '100vh', alignItems: 'center', justifyContent: 'center', background: '#000', color: '#fff' }}>
          <h1>404 - Page Not Found</h1>
        </div>
      </body>
    </html>
  );
}

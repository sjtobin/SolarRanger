'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Copy, Check } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';

interface QRCodeDisplayProps {
  qrCodeUrl: string;
  manualEntryKey: string;
}

export function QRCodeDisplay({ qrCodeUrl, manualEntryKey }: QRCodeDisplayProps) {
  const t = useTranslations('twoFactor');
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(manualEntryKey);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error('Failed to copy key. Please try copying manually.');
    }
  };

  return (
    <div className="flex flex-col items-center gap-6">
      {/* QR Code Container */}
      <div className="bg-white p-3 rounded-xl border-2 border-dashed border-muted-foreground/30 shadow-sm">
        <div className="size-48 bg-white rounded-lg overflow-hidden relative">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={qrCodeUrl}
            alt={t('qrCodeAlt')}
            className="w-full h-full object-cover"
          />
        </div>
      </div>

      {/* Manual Entry Key */}
      <div className="flex flex-col items-center gap-2">
        <p className="text-sm text-muted-foreground">{t('orEnterManually')}</p>
        <div className="flex items-center gap-2">
          <code className="text-sm font-mono bg-muted text-foreground px-3 py-1.5 rounded select-all cursor-pointer hover:bg-muted/80 transition-colors border border-border">
            {manualEntryKey}
          </code>
          <Button
            variant="outline"
            size="icon"
            onClick={handleCopy}
            className="h-8 w-8"
            aria-label={t('copyKey')}
          >
            {copied ? (
              <Check className="h-4 w-4 text-primary" />
            ) : (
              <Copy className="h-4 w-4 text-foreground" />
            )}
          </Button>
        </div>
      </div>
    </div>
  );
}

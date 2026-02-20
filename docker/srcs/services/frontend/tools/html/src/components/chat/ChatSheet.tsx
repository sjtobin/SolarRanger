'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { useTranslations } from 'next-intl';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import { Trash2, Bot } from 'lucide-react';
import { useAppStore } from '@/stores/useAppStore';
import { useChatStore } from '@/stores/useChatStore';
import { useMapStore } from '@/stores/useMapStore';
import { ChatWindow } from './ChatWindow';
import { ChatInput } from './ChatInput';
import { chatService } from '@/lib/chatService';
import type { ChatMessage, ChatContext } from '@/types/chat';

export function ChatSheet() {
  const t = useTranslations('chat');
  const pathname = usePathname();
  const { isChatOpen, setChatOpen } = useAppStore();
  const { selectedPolygon } = useMapStore();
  const {
    messages,
    isLoading,
    isStreaming,
    hasShownGreeting,
    sendMessage,
    addMessage,
    setContext,
    setHasShownGreeting,
    clearHistory,
    initSession,
  } = useChatStore();

  // Initialize chat session (loads/creates sessionId from localStorage)
  useEffect(() => {
    initSession();
  }, [initSession]);

  // Update context based on current page and selected polygon
  useEffect(() => {
    const pageName = (pathname ?? '').split('/').pop() || 'home';
    const context: ChatContext = {
      page: pageName,
    };

    // Add polygon context if on map page with selection
    if (pageName === 'map' && selectedPolygon) {
      // Calculate area from polygon if available
      context.polygonArea = selectedPolygon.coordinates ? 
        Math.abs(selectedPolygon.coordinates[0].reduce((area, coord, i, arr) => {
          if (i === 0) return 0;
          const prev = arr[i - 1];
          return area + (prev[0] * coord[1] - coord[0] * prev[1]);
        }, 0) / 2 / 10000) : undefined; // Convert to hectares
    }

    setContext(context);
  }, [pathname, selectedPolygon, setContext]);

  // Show greeting message on first open
  useEffect(() => {
    if (isChatOpen && !hasShownGreeting && messages.length === 0) {
      const greetingMessage: ChatMessage = {
        id: 'greeting',
        content: chatService.getGreetingMessage(),
        role: 'assistant',
        timestamp: new Date(),
      };
      addMessage(greetingMessage);
      setHasShownGreeting(true);
    }
  }, [isChatOpen, hasShownGreeting, messages.length, addMessage, setHasShownGreeting]);

  const handleClearHistory = () => {
    clearHistory();
  };

  return (
    <Sheet open={isChatOpen} onOpenChange={setChatOpen}>
      <SheetContent
        side="right"
        className="w-[400px] sm:w-[450px] p-0 flex flex-col bg-surface-darker border-l border-surface-border"
      >
        {/* Header */}
        <SheetHeader className="px-4 py-3 border-b border-surface-border flex flex-row items-center justify-between shrink-0">
          <div className="flex items-center gap-2">
            <div className="h-8 w-8 rounded-full bg-primary/20 flex items-center justify-center">
              <Bot className="h-4 w-4 text-primary" />
            </div>
            <div>
              <SheetTitle className="text-foreground text-base font-semibold">
                {t('title')}
              </SheetTitle>
              <SheetDescription className="text-xs text-muted-foreground">
                {t('subtitle')}
              </SheetDescription>
            </div>
          </div>
          <Button
            variant="ghost"
            size="icon"
            onClick={handleClearHistory}
            title={t('clearHistory')}
            className="text-muted-foreground hover:text-foreground"
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        </SheetHeader>

        {/* Messages */}
        <ChatWindow messages={messages} isLoading={isLoading} isStreaming={isStreaming} />

        {/* Input */}
        <ChatInput onSend={sendMessage} isLoading={isLoading} />
      </SheetContent>
    </Sheet>
  );
}

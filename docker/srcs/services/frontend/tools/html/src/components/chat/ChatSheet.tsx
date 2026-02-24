'use client';

import { useEffect } from 'react';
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
import { ChatWindow } from './ChatWindow';
import { ChatInput } from './ChatInput';
import { chatService } from '@/lib/chatService';
import type { ChatMessage } from '@/types/chat';

export function ChatSheet() {
  const t = useTranslations('chat');
  const { isChatOpen, setChatOpen } = useAppStore();
  const {
    messages,
    isLoading,
    isStreaming,
    hasShownGreeting,
    sendMessage,
    addMessage,
    setHasShownGreeting,
    clearHistory,
    initSession,
  } = useChatStore();

  // Initialize chat session (loads/creates sessionId from localStorage)
  useEffect(() => {
    initSession();
  }, [initSession]);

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

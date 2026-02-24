'use client';

import { useEffect, useRef } from 'react';
import { MessageBubble } from './MessageBubble';
import { Loader2, Bot } from 'lucide-react';
import type { ChatMessage } from '@/types/chat';
import { useTranslations } from 'next-intl';

interface ChatWindowProps {
  messages: ChatMessage[];
  isLoading: boolean;
  isStreaming?: boolean;
}

export function ChatWindow({ messages, isLoading, isStreaming }: ChatWindowProps) {
  const t = useTranslations('chat');
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Auto-scroll to bottom when new messages arrive or content is streaming
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isLoading, isStreaming]);

  return (
    <div className="flex-1 overflow-y-auto p-4 space-y-4">
      {messages.length === 0 && !isLoading && (
        <div className="flex flex-col items-center justify-center h-full text-center text-muted-foreground">
          <Bot className="h-12 w-12 mb-4 text-primary/50" />
          <p className="text-sm">{t('emptyState')}</p>
        </div>
      )}

      {messages.map((message) => {
        // Skip rendering the empty placeholder assistant message while waiting for the first token
        if (message.role === 'assistant' && !message.content) {
          return null;
        }
        return <MessageBubble key={message.id} message={message} />;
      })}

      {/* Typing indicator — only show while waiting for the first token */}
      {isLoading && !isStreaming && (
        <div className="flex gap-3 animate-in fade-in-0 duration-300">
          <div className="h-8 w-8 rounded-full bg-primary/10 flex items-center justify-center">
            <Bot className="h-4 w-4 text-primary" />
          </div>
          <div className="bg-surface-dark border border-surface-border rounded-2xl rounded-bl-md px-4 py-2">
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>{t('typing')}</span>
            </div>
          </div>
        </div>
      )}
      <div ref={messagesEndRef} />
    </div>
  );
}

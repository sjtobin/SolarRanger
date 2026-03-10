'use client';

import { formatDistanceToNow } from 'date-fns';
import { cn } from '@/lib/utils';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Bot, User } from 'lucide-react';
import type { ChatMessage } from '@/types/chat';
import ReactMarkdown from 'react-markdown';

interface MessageBubbleProps {
  message: ChatMessage;
}

export function MessageBubble({ message }: MessageBubbleProps) {
  const isUser = message.role === 'user';

  return (
    <div
      className={cn(
        'flex gap-3 animate-in fade-in-0 slide-in-from-bottom-2 duration-300',
        isUser ? 'flex-row-reverse' : 'flex-row'
      )}
    >
      {/* Avatar */}
      <Avatar className={cn('h-8 w-8 shrink-0', isUser ? 'bg-primary/20' : 'bg-primary/10')}>
        <AvatarFallback className={cn(isUser ? 'bg-primary/20 text-primary' : 'bg-primary/10 text-primary')}>
          {isUser ? <User className="h-4 w-4" /> : <Bot className="h-4 w-4" />}
        </AvatarFallback>
      </Avatar>
      {/* Message Content */}
      <div
        className={cn(
          'flex flex-col gap-1 max-w-[80%]',
          isUser ? 'items-end' : 'items-start'
        )}
      >
        <div
          className={cn(
            'rounded-2xl px-4 py-2 text-sm',
            isUser
              ? 'bg-primary text-primary-foreground rounded-br-md'
              : 'bg-surface-dark border border-surface-border text-foreground rounded-bl-md'
          )}
        >
          {isUser ? (
            <p className="whitespace-pre-wrap">{message.content}</p>
          ) : (
            <ReactMarkdown
              components={{
                p: ({ children }) => (
                  <p className="mb-2 last:mb-0">{children}</p>
                ),
                strong: ({ children }) => (
                  <strong className="font-semibold text-primary">{children}</strong>
                ),
                em: ({ children }) => (
                  <em className="italic">{children}</em>
                ),
                code: ({ children }) => (
                  <code className="rounded bg-surface-border/50 px-1 py-0.5 text-xs font-mono">
                    {children}
                  </code>
                ),
                h1: ({ children }) => (
                  <h3 className="text-base font-bold mt-2 mb-1">{children}</h3>
                ),
                h2: ({ children }) => (
                  <h4 className="text-sm font-bold mt-1.5 mb-0.5">{children}</h4>
                ),
                h3: ({ children }) => (
                  <h5 className="text-sm font-semibold mt-1 mb-0.5">{children}</h5>
                ),
                ul: ({ children }) => (
                  <ul className="ml-2 space-y-0.5 mb-2 last:mb-0">{children}</ul>
                ),
                ol: ({ children }) => (
                  <ol className="ml-3 list-decimal space-y-0.5 mb-2 last:mb-0">{children}</ol>
                ),
                li: ({ children }) => (
                  <li className="flex gap-1.5">
                    <span className="text-primary shrink-0">•</span>
                    <span>{children}</span>
                  </li>
                ),
                a: ({ href, children }) => (
                  <a
                    href={href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-primary underline hover:opacity-80"
                  >
                    {children}
                  </a>
                ),
              }}
            >
              {message.content}
            </ReactMarkdown>
          )}
        </div>
        {/* Timestamp */}
        <span className="text-xs text-muted-foreground px-1">
          {formatDistanceToNow(new Date(message.timestamp), { addSuffix: true })}
        </span>
      </div>
    </div>
  );
}


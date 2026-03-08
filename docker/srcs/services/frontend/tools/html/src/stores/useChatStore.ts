import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { ChatMessage } from '@/types/chat';
import { streamChat } from '@/lib/stream-chat';
import { useAppStore } from './useAppStore';
import { chatService } from '@/lib/chatService';

interface ChatState {
  messages: ChatMessage[];
  isLoading: boolean;
  isStreaming: boolean;
  hasShownGreeting: boolean;
  sessionId: string;

  // Actions
  sendMessage: (content: string, currentPage?: string) => Promise<void>;
  cancelStream: () => void;
  addMessage: (message: ChatMessage) => void;
  setHasShownGreeting: (shown: boolean) => void;
  clearHistory: () => void;
  initSession: () => void;
}

// Keep a module-level abort controller so it survives re-renders
let _abortController: AbortController | null = null;
export const useChatStore = create<ChatState>()(
  persist(
    (set, get) => ({
      messages: [],
      isLoading: false,
      isStreaming: false,
      hasShownGreeting: false,
      sessionId: '',

      initSession: async () => {
        if (typeof window === 'undefined') return;
        let storedSessionId = localStorage.getItem('chat_session_id');
        if (!storedSessionId) {
          storedSessionId = crypto.randomUUID();
          localStorage.setItem('chat_session_id', storedSessionId);
        }
        set({ sessionId: storedSessionId });

        // Load chat history from the backend securely
        const history = await chatService.loadHistory(storedSessionId);
        if (history.length > 0) {
           set({ messages: history, hasShownGreeting: true });
        } else {
           set({ messages: [], hasShownGreeting: false });
        }
      },

      cancelStream: () => {
        _abortController?.abort();
        _abortController = null;
        set({ isLoading: false, isStreaming: false });
      },

      sendMessage: async (content: string, currentPage?: string) => {
        const { sessionId } = get();

        // Abort any in-flight stream
        _abortController?.abort();
        _abortController = new AbortController();
        const signal = _abortController.signal;

        // Add user message immediately
        const userMessage: ChatMessage = {
          id: crypto.randomUUID(),
          content,
          role: 'user',
          timestamp: new Date(),
        };

        // Placeholder for streamed assistant response
        const assistantMessage: ChatMessage = {
          id: crypto.randomUUID(),
          content: '',
          role: 'assistant',
          timestamp: new Date(),
        };

        set((state) => ({
          messages: [...state.messages, userMessage, assistantMessage],
          isLoading: true,
          isStreaming: false,
        }));

        const userId = useAppStore.getState().user?.id;

        try {
          for await (const token of streamChat(content, sessionId || undefined, userId, signal, currentPage)) {
            // First token received — switch from "loading" to "streaming"
            set((state) => {
              const msgs = [...state.messages];
              const last = msgs[msgs.length - 1];
              if (last?.role === 'assistant') {
                msgs[msgs.length - 1] = { ...last, content: last.content + token };
              }
              return { messages: msgs, isLoading: false, isStreaming: true };
            });
          }
        } catch (error) {
          if (signal.aborted) return; // user cancelled, nothing to do
          console.error('Chat error:', error);
          set((state) => {
            const msgs = [...state.messages];
            const last = msgs[msgs.length - 1];
            if (last?.role === 'assistant' && !last.content) {
              msgs[msgs.length - 1] = {
                ...last,
                content: 'Sorry, there was an error processing your message. Please try again.',
              };
            }
            return { messages: msgs };
          });
        } finally {
          _abortController = null;
          set({ isLoading: false, isStreaming: false });
        }
      },

      addMessage: (message) => {
        set((state) => ({ messages: [...state.messages, message] }));
      },

      setHasShownGreeting: (hasShownGreeting) => {
        set({ hasShownGreeting });
      },

      clearHistory: () => {
        _abortController?.abort();
        _abortController = null;
        // Generate new session so old history stays separate in the DB
        const newSessionId = crypto.randomUUID();
        if (typeof window !== 'undefined') {
          localStorage.setItem('chat_session_id', newSessionId);
        }
        set({
          messages: [],
          hasShownGreeting: false,
          isLoading: false,
          isStreaming: false,
          sessionId: newSessionId,
        });
      },
    }),
    {
      name: 'solar-chat-storage',
      partialize: (state) => ({
        // We do NOT persist messages or greetings to localStorage anymore, backend handles it
        // and fresh sessions get fresh greetings.
      }),
    },
  ),
);

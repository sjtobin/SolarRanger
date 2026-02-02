import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { ChatMessage, ChatContext } from '@/types/chat';
import { chatService } from '@/lib/chatService';

interface ChatState {
  messages: ChatMessage[];
  isLoading: boolean;
  hasShownGreeting: boolean;
  currentContext: ChatContext | null;
  
  // Actions
  sendMessage: (content: string) => Promise<void>;
  addMessage: (message: ChatMessage) => void;
  setContext: (context: ChatContext | null) => void;
  setHasShownGreeting: (shown: boolean) => void;
  clearHistory: () => void;
}

export const useChatStore = create<ChatState>()(
  persist(
    (set, get) => ({
      messages: [],
      isLoading: false,
      hasShownGreeting: false,
      currentContext: null,

      sendMessage: async (content: string) => {
        const userMessage: ChatMessage = {
          id: crypto.randomUUID(),
          content,
          role: 'user',
          timestamp: new Date(),
          context: get().currentContext || undefined,
        };

        // Add user message immediately
        set((state) => ({
          messages: [...state.messages, userMessage],
          isLoading: true,
        }));

        try {
          // Get AI response (mock for now)
          const response = await chatService.sendMessage(content, get().currentContext);
          
          const assistantMessage: ChatMessage = {
            id: crypto.randomUUID(),
            content: response.message,
            role: 'assistant',
            timestamp: new Date(),
          };

          set((state) => ({
            messages: [...state.messages, assistantMessage],
            isLoading: false,
          }));
        } catch (error) {
          console.error('Chat error:', error);
          set({ isLoading: false });
        }
      },

      addMessage: (message) => {
        set((state) => ({
          messages: [...state.messages, message],
        }));
      },

      setContext: (context) => {
        set({ currentContext: context });
      },

      setHasShownGreeting: (hasShownGreeting) => {
        set({ hasShownGreeting });
      },

      clearHistory: () => {
        set({ messages: [], hasShownGreeting: false });
      },
    }),
    {
      name: 'solar-chat-storage',
      partialize: (state) => ({
        messages: state.messages,
        hasShownGreeting: state.hasShownGreeting,
      }),
    }
  )
);

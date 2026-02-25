/**
 * Chat Service
 *
 * Provides the greeting message and any future client-side chat helpers.
 * Actual chat communication is handled via SSE streaming in stream-chat.tsx.
 */

const RAW_CHAT_URL = process.env.NEXT_PUBLIC_CHAT_API_URL || '/api/chat';

const normalizeChatUrl = (raw: string): string => {
  const trimmed = raw.trim();
  if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
    return new URL(trimmed).pathname || '/api/chat';
  }
  const withSlash = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
  return withSlash === '/chat' ? '/api/chat' : withSlash;
};

const CHAT_URL = normalizeChatUrl(RAW_CHAT_URL);

export const chatService = {
  /**
   * Get greeting message for first-time users
   */
  getGreetingMessage(): string {
    return "👋 Hello! I'm **SolarAssistant**, your AI helper for renewable energy analysis.\n\nI can help you with:\n• Understanding solar potential data\n• German regulations and feed-in tariffs\n• ROI calculations and site feasibility\n\nFeel free to ask me anything about your solar projects!";
  },

  /**
   * Fetch chat history for the given session ID
   */
  async loadHistory(sessionId: string): Promise<any[]> {
    if (!sessionId) return [];
    try {
      const response = await fetch(`${CHAT_URL}/history/${sessionId}`);
      if (!response.ok) {
        if (response.status === 404) return []; // No history yet
        throw new Error(`Failed to load history (HTTP ${response.status})`);
      }
      
      const data = await response.json();
      if (!Array.isArray(data)) return [];

      return data.map((msg: any) => ({
        id: crypto.randomUUID(),
        role: msg.role === 'ai' ? 'assistant' : msg.role, // normalize 'ai' from backend to 'assistant' for UI
        content: msg.content,
        timestamp: new Date(msg.created_at || Date.now()),
      }));
    } catch (error) {
      console.error('Failed to load chat history:', error);
      return [];
    }
  }
};

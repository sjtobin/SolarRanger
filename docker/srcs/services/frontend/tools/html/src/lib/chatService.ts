/**
 * Chat Service
 *
 * Provides the greeting message and any future client-side chat helpers.
 * Actual chat communication is handled via SSE streaming in stream-chat.tsx.
 */

export const chatService = {
  /**
   * Get greeting message for first-time users
   */
  getGreetingMessage(): string {
    return "👋 Hello! I'm **SolarAssistant**, your AI helper for renewable energy analysis.\n\nI can help you with:\n• Understanding solar potential data\n• German regulations and feed-in tariffs\n• ROI calculations and site feasibility\n\nFeel free to ask me anything about your solar projects!";
  },
};

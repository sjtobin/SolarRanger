/**
 * Chat Message Types
 */

export interface ChatMessage {
  id: string;
  content: string;
  role: 'user' | 'assistant';
  timestamp: Date;
  context?: ChatContext;
}

export interface ChatContext {
  page?: string;
  polygonArea?: number;
  location?: {
    lat: number;
    lng: number;
    name?: string;
  };
  assessmentId?: string;
}

export interface ChatResponse {
  message: string;
  suggestions?: string[];
}


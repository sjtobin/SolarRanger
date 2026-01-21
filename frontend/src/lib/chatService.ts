/**
 * Chat Service (Mock Implementation)
 * 
 * Provides mock AI responses for frontend development.
 * When backend is ready, set USE_MOCK = false and connect to /api/v1/chat
 */

import type { ChatContext, ChatResponse } from '@/types/chat';

const USE_MOCK = true;

// Simulate typing delay
const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

// Mock responses based on keywords
const getMockResponse = (message: string, context: ChatContext | null): string => {
  const lowerMessage = message.toLowerCase();
  
  // Context-aware responses
  if (context?.page === 'map' && context?.polygonArea) {
    if (lowerMessage.includes('area') || lowerMessage.includes('size')) {
      return `The selected area is approximately ${context.polygonArea.toFixed(2)} hectares. This is ${context.polygonArea > 1 ? 'a good size' : 'a small area'} for solar panel installation. Would you like me to explain the solar potential analysis?`;
    }
  }
  
  if (context?.location?.name) {
    if (lowerMessage.includes('location') || lowerMessage.includes('where')) {
      return `You're currently viewing ${context.location.name}. This area in Germany has good solar potential based on the Global Solar Atlas data.`;
    }
  }

  // General responses
  if (lowerMessage.includes('hello') || lowerMessage.includes('hi') || lowerMessage.includes('hallo')) {
    return "Hello! I'm SolarAssistant, your AI helper for solar energy analysis. How can I help you today?";
  }
  
  if (lowerMessage.includes('solar') && lowerMessage.includes('regulation')) {
    return "In Germany, solar installations are regulated by the EEG (Erneuerbare-Energien-Gesetz). Key points:\n\n• Systems up to 10 kWp are exempt from EEG surcharge for self-consumption\n• Feed-in tariffs are guaranteed for 20 years\n• Building permits may be required for ground-mounted systems\n\nWould you like more details on any of these topics?";
  }
  
  if (lowerMessage.includes('feed-in') || lowerMessage.includes('tariff')) {
    return "Current feed-in tariffs in Germany (as of 2024):\n\n• Up to 10 kWp: ~8.2 ct/kWh\n• 10-40 kWp: ~7.1 ct/kWh\n• 40-100 kWp: ~5.8 ct/kWh\n\nThese rates are fixed for 20 years from installation date.";
  }
  
  if (lowerMessage.includes('roi') || lowerMessage.includes('return') || lowerMessage.includes('payback')) {
    return "ROI for solar installations in Germany typically ranges from 5-10% annually. Key factors affecting ROI:\n\n• Installation costs (currently ~1,000-1,400 €/kWp)\n• Self-consumption rate\n• Electricity prices\n• Feed-in tariff\n\nMost systems achieve payback within 8-12 years.";
  }
  
  if (lowerMessage.includes('help') || lowerMessage.includes('what can you do')) {
    return "I can help you with:\n\n🌞 **Solar Analysis** - Understanding irradiance data and energy potential\n📜 **Regulations** - German solar laws (EEG, building permits)\n💰 **Economics** - ROI, feed-in tariffs, costs\n🗺️ **Site Assessment** - Analyzing your selected areas\n📊 **Dashboard** - Explaining analysis results\n\nJust ask me anything about solar energy!";
  }
  
  if (lowerMessage.includes('irradiance') || lowerMessage.includes('ghi')) {
    return "GHI (Global Horizontal Irradiance) measures total solar radiation on a horizontal surface. In Germany:\n\n• Northern regions: ~900-1000 kWh/m²/year\n• Southern regions: ~1100-1200 kWh/m²/year\n• Best months: May-August\n\nThe solar heatmap on the map shows this data from the Global Solar Atlas.";
  }

  // Default response
  return "I understand you're asking about solar energy. Could you be more specific? I can help with:\n\n• Solar potential analysis\n• German regulations (EEG)\n• Feed-in tariffs\n• ROI calculations\n• Site feasibility\n\nWhat would you like to know more about?";
};

export const chatService = {
  /**
   * Send a message and get AI response
   */
  async sendMessage(message: string, context: ChatContext | null): Promise<ChatResponse> {
    if (USE_MOCK) {
      // Simulate network delay (1-2 seconds)
      await delay(1000 + Math.random() * 1000);
      
      return {
        message: getMockResponse(message, context),
        suggestions: getSuggestions(message),
      };
    }
    
    // Real API call (when backend is ready)
    const response = await fetch('/api/v1/chat', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        message,
        context,
      }),
    });
    
    if (!response.ok) {
      throw new Error('Chat request failed');
    }
    
    return response.json();
  },

  /**
   * Get greeting message for first-time users
   */
  getGreetingMessage(): string {
    return "👋 Hello! I'm **SolarAssistant**, your AI helper for renewable energy analysis.\n\nI can help you with:\n• Understanding solar potential data\n• German regulations and feed-in tariffs\n• ROI calculations and site feasibility\n\nFeel free to ask me anything about your solar projects!";
  },
};

// Suggestion chips based on context
function getSuggestions(message: string): string[] {
  const lowerMessage = message.toLowerCase();
  
  if (lowerMessage.includes('regulation')) {
    return ['Feed-in tariffs', 'Building permits', 'EEG details'];
  }
  
  if (lowerMessage.includes('roi') || lowerMessage.includes('cost')) {
    return ['Payback period', 'Installation costs', 'Self-consumption'];
  }
  
  return ['Solar potential', 'German regulations', 'What can you do?'];
}

'use client';

import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { ChatSheet } from '../ChatSheet';
import { useAppStore } from '@/stores/useAppStore';

// Mock dependencies
jest.mock('next/navigation', () => ({
  usePathname: () => '/en/map',
}));

jest.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}));

jest.mock('@/lib/chatService', () => ({
  chatService: {
    sendMessage: jest.fn().mockResolvedValue({
      message: 'This is a mock response.',
      suggestions: ['Solar Potential', 'Regulations']
    }),
    getGreetingMessage: jest.fn().mockReturnValue('Hello! I am SolarAssistant.'),
  },
}));

// Mock child components to avoid circular dependency issues
// Mock child components to avoid circular dependency issues
jest.mock('../ChatWindow', () => ({
  ChatWindow: ({ messages }: { messages: { id: string; content: string }[] }) => (
    <div data-testid="chat-window">
      {messages.map((m) => (
        <div key={m.id}>{m.content}</div>
      ))}
    </div>
  )
}));

jest.mock('../ChatInput', () => ({
  ChatInput: ({ onSend }: { onSend: (msg: string) => void }) => (
    <div data-testid="chat-input">
      <input 
        id="mock-chat-input"
        placeholder="Ask about solar energy..." 
        onChange={() => {}} 
        data-testid="mock-input"
      />
      <button onClick={() => {
        const input = document.getElementById('mock-chat-input') as HTMLInputElement;
        onSend(input.value);
      }}>Send</button>
    </div>
  )
}));

// Mock lucide-react
jest.mock('lucide-react', () => ({
  Bot: () => <div data-testid="bot-icon" />,
  Trash2: () => <div data-testid="trash-icon" />,
  X: () => <div data-testid="close-icon" />,
  Send: () => <div data-testid="send-icon" />,
  Loader2: () => <div data-testid="loader-icon" />,
}));

// Mock Sheet components
jest.mock('@/components/ui/sheet', () => ({
  Sheet: ({ children, open }: { children: React.ReactNode; open: boolean }) => (
    open ? <div data-testid="sheet">{children}</div> : null
  ),
  SheetContent: ({ children }: { children: React.ReactNode }) => <div data-testid="sheet-content">{children}</div>,
  SheetHeader: ({ children }: { children: React.ReactNode }) => <div data-testid="sheet-header">{children}</div>,
  SheetTitle: ({ children }: { children: React.ReactNode }) => <div data-testid="sheet-title">{children}</div>,
  SheetDescription: ({ children }: { children: React.ReactNode }) => <div data-testid="sheet-description">{children}</div>,
}));

jest.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, ...props }: React.ButtonHTMLAttributes<HTMLButtonElement>) => (
    <button onClick={onClick} {...props}>{children}</button>
  ),
}));

describe('ChatSheet', () => {
  beforeEach(() => {
    // Reset store state
    useAppStore.setState({ isChatOpen: true });
  });

  const renderChat = () => {
    return render(<ChatSheet />);
  };

  it('renders chat interface when open', () => {
    renderChat();
    // Check for title - mock returns translation key
    expect(screen.getByText('title')).toBeInTheDocument();
    // Check for input
    expect(screen.getByPlaceholderText('Ask about solar energy...')).toBeInTheDocument();
  });

  it('displays greeting message on first open', async () => {
    renderChat();
    await waitFor(() => {
      expect(screen.getByText('Hello! I am SolarAssistant.')).toBeInTheDocument();
    });
  });

  it('sends a message and displays user input', async () => {
    renderChat();
    
    const input = screen.getByPlaceholderText('Ask about solar energy...');
    // The send button usually has an icon, we can find it by role button
    const buttons = screen.getAllByRole('button');
    const sendButton = buttons[buttons.length - 1]; // Assuming it's the last button or look for specific attribute if possible

    fireEvent.change(input, { target: { value: 'How much solar power?' } });
    fireEvent.click(sendButton);

    await waitFor(() => {
      expect(screen.getByText('How much solar power?')).toBeInTheDocument();
    });
  });

  it('displays AI response after sending message', async () => {
    renderChat();
    
    const input = screen.getByPlaceholderText('Ask about solar energy...');
    const buttons = screen.getAllByRole('button');
    const sendButton = buttons[buttons.length - 1];

    fireEvent.change(input, { target: { value: 'Test message' } });
    fireEvent.click(sendButton);

    await waitFor(() => {
      expect(screen.getByText('This is a mock response.')).toBeInTheDocument();
    });
  });
});

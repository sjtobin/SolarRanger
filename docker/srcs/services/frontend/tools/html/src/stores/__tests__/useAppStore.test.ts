import { renderHook, act } from '@testing-library/react';
import { useAppStore } from '../useAppStore';
import type { User } from '@/types/user';

// Mock auth service
jest.mock('@/services/authService', () => ({
  authService: {
    getMe: jest.fn(),
    login: jest.fn(),
    register: jest.fn(),
    logout: jest.fn().mockResolvedValue(undefined),
  },
}));

describe('useAppStore', () => {
  // Reset store before each test
  beforeEach(() => {
    useAppStore.setState({
      user: null,
      isLoading: false,
      isAuthenticated: false,
      locale: 'en',
      sidebarOpen: true,
    });
  });

  it('should have correct initial state', () => {
    const { result } = renderHook(() => useAppStore());
    
    expect(result.current.user).toBeNull();
    expect(result.current.isLoading).toBe(false);
    expect(result.current.isAuthenticated).toBe(false);
    expect(result.current.locale).toBe('en');
    expect(result.current.sidebarOpen).toBe(true);
  });

  it('should set user and update isAuthenticated', () => {
    const { result } = renderHook(() => useAppStore());
    
    const mockUser: User = {
      id: '1',
      email: 'test@example.com',
      fullName: 'Test User',
      avatarUrl: null,
      locale: 'en',
      oauthProvider: null,
      totpEnabled: false,
      isActive: true,
      isVerified: true,
      isOnline: true,
      lastSeen: null,
      createdAt: new Date().toISOString(),
      updatedAt: null,
      role: 'user',
    };

    act(() => {
      result.current.setUser(mockUser);
    });

    expect(result.current.user).toEqual(mockUser);
    expect(result.current.isAuthenticated).toBe(true);
  });

  it('should set isAuthenticated to false when user is null', () => {
    const { result } = renderHook(() => useAppStore());
    
    act(() => {
      result.current.setUser(null);
    });

    expect(result.current.user).toBeNull();
    expect(result.current.isAuthenticated).toBe(false);
  });

  it('should update loading state', () => {
    const { result } = renderHook(() => useAppStore());
    
    act(() => {
      result.current.setLoading(true);
    });

    expect(result.current.isLoading).toBe(true);

    act(() => {
      result.current.setLoading(false);
    });

    expect(result.current.isLoading).toBe(false);
  });

  it('should update locale', () => {
    const { result } = renderHook(() => useAppStore());
    
    act(() => {
      result.current.setLocale('de');
    });

    expect(result.current.locale).toBe('de');

    act(() => {
      result.current.setLocale('fr');
    });

    expect(result.current.locale).toBe('fr');
  });

  it('should toggle sidebar', () => {
    const { result } = renderHook(() => useAppStore());
    
    expect(result.current.sidebarOpen).toBe(true);

    act(() => {
      result.current.toggleSidebar();
    });

    expect(result.current.sidebarOpen).toBe(false);

    act(() => {
      result.current.toggleSidebar();
    });

    expect(result.current.sidebarOpen).toBe(true);
  });

  it('should logout and clear user state', async () => {
    const { result } = renderHook(() => useAppStore());
    
    const mockUser: User = {
      id: '1',
      email: 'test@example.com',
      fullName: 'Test User',
      avatarUrl: null,
      locale: 'en',
      oauthProvider: null,
      totpEnabled: false,
      isActive: true,
      isVerified: true,
      isOnline: true,
      lastSeen: null,
      createdAt: new Date().toISOString(),
      updatedAt: null,
      role: 'user',
    };

    act(() => {
      result.current.setUser(mockUser);
    });

    expect(result.current.isAuthenticated).toBe(true);

    await act(async () => {
      await result.current.logout();
    });

    expect(result.current.user).toBeNull();
    expect(result.current.isAuthenticated).toBe(false);
  });
});

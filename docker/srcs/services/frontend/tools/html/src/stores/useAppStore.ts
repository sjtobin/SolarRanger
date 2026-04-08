import { create } from 'zustand';
import type { User, LoginRequest, RegisterRequest } from '@/types/user';
import { authService } from '@/services/authService';

interface AppState {
  user: User | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  locale: 'en' | 'de' | 'fr';
  sidebarOpen: boolean;
  isChatOpen: boolean;
  error: string | null;
  setUser: (user: User | null) => void;
  setLoading: (loading: boolean) => void;
  setLocale: (locale: 'en' | 'de' | 'fr') => void;
  setSidebarOpen: (open: boolean) => void;
  toggleSidebar: () => void;
  toggleChat: () => void;
  setChatOpen: (open: boolean) => void;
  login: (data: LoginRequest) => Promise<any>;
  register: (data: RegisterRequest) => Promise<void>;
  logout: () => Promise<void>;
  checkAuth: (silent?: boolean) => Promise<void>;
  resetStore: () => void;
}

export const useAppStore = create<AppState>((set) => ({
  user: null,
  isLoading: true,
  isAuthenticated: false,
  locale: 'en',
  sidebarOpen: true,
  isChatOpen: false,
  error: null,
  setUser: (user) => set({ user, isAuthenticated: !!user }),
  setLoading: (isLoading) => set({ isLoading }),
  setLocale: (locale) => set({ locale }),
  setSidebarOpen: (sidebarOpen) => set({ sidebarOpen }),
  toggleSidebar: () => set((state) => ({ sidebarOpen: !state.sidebarOpen })),
  toggleChat: () => set((state) => ({ isChatOpen: !state.isChatOpen })),
  setChatOpen: (isChatOpen) => set({ isChatOpen }),

  checkAuth: async (silent = false) => {
    if (!silent) set({ isLoading: true });
    try {
      const user = await authService.getMe();
      set({ user, isAuthenticated: true, error: null });
    } catch {
      set({ user: null, isAuthenticated: false, error: null });
    } finally {
      if (!silent) set({ isLoading: false });
    }
  },

  login: async (data: LoginRequest) => {
    set({ isLoading: true, error: null });
    try {
      const response = await authService.login(data);
      if ('require2fa' in response) {
        set({ isLoading: false }); 
        return response;
      }

      // Successful login - clear any stale state from previous users
      useAppStore.getState().resetStore();

      set({ user: response, isAuthenticated: true, isLoading: false, error: null });
      return response;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Login failed';
      set({ error: message, isLoading: false, isAuthenticated: false });
      throw err;
    }
  },

  register: async (data: RegisterRequest) => {
    set({ isLoading: true, error: null });
    try {
      await authService.register(data);
      set({ isLoading: false, error: null });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Registration failed';
      set({ error: message, isLoading: false });
      throw err;
    }
  },

  logout: async () => {
    set({ isLoading: true });
    try {
      await authService.logout();
    } catch (e) {
      console.error('Logout error', e);
    } finally {
      useAppStore.getState().resetStore();
    }
  },

  resetStore: () => {
    // 1. Reset App state
    set({
      user: null,
      isAuthenticated: false,
      isLoading: false,
      error: null,
      sidebarOpen: true,
      isChatOpen: false,
    });

    // 2. Trigger other stores' reset (dynamic imports to avoid circular deps)
    import('./useMapStore').then(m => m.useMapStore.getState().resetStore()).catch(() => {});
    import('./useChatStore').then(m => m.useChatStore.getState().clearHistory()).catch(() => {});
  },
}));


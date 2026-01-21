import { create } from 'zustand';
import type { User } from '@/types/user';
import { auth } from '@/lib/auth';

interface AppState {
  user: User | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  locale: 'en' | 'de' | 'fr';
  sidebarOpen: boolean;
  isChatOpen: boolean;
  setUser: (user: User | null) => void;
  setLoading: (loading: boolean) => void;
  setLocale: (locale: 'en' | 'de' | 'fr') => void;
  setSidebarOpen: (open: boolean) => void;
  toggleSidebar: () => void;
  toggleChat: () => void;
  setChatOpen: (open: boolean) => void;
  login: (user: User) => void;
  logout: () => Promise<void>;
  checkAuth: () => Promise<void>;
}

export const useAppStore = create<AppState>((set) => ({
  user: null, // Initialize as null to match Server-Side Rendering (avoids hydration mismatch)
  isLoading: true, // Start loading to show skeleton/loading state
  isAuthenticated: false,
  locale: 'en',
  sidebarOpen: true,
  isChatOpen: false,
  setUser: (user) => set({ user, isAuthenticated: !!user }),
  setLoading: (isLoading) => set({ isLoading }),
  setLocale: (locale) => set({ locale }),
  setSidebarOpen: (sidebarOpen) => set({ sidebarOpen }),
  toggleSidebar: () => set((state) => ({ sidebarOpen: !state.sidebarOpen })),
  toggleChat: () => set((state) => ({ isChatOpen: !state.isChatOpen })),
  setChatOpen: (isChatOpen) => set({ isChatOpen }),
  checkAuth: async () => {
    try {
      const user = await auth.getCurrentUser();
      set({ user, isAuthenticated: !!user });
    } catch {
      set({ user: null, isAuthenticated: false });
    } finally {
      set({ isLoading: false });
    }
  },
  login: async (user: User) => {
    set({ user, isAuthenticated: true, isLoading: false });
  },
  logout: async () => {
    await auth.logout();
    set({ user: null, isAuthenticated: false });
  },
}));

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
  user: null,
  isLoading: false,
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
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
    } catch (error) {
      set({ user: null, isAuthenticated: false });
    }
  },
  login: async (user: User) => {
    // Note: Actual login API call happens in component, this just updates state
    set({ user, isAuthenticated: true });
  },
  logout: async () => {
    await auth.logout();
    set({ user: null, isAuthenticated: false });
  },
}));

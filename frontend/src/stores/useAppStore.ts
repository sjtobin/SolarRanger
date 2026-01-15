import { create } from 'zustand';
import type { User } from '@/types/user';

interface AppState {
  user: User | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  locale: 'en' | 'de' | 'fr';
  sidebarOpen: boolean;
  setUser: (user: User | null) => void;
  setLoading: (loading: boolean) => void;
  setLocale: (locale: 'en' | 'de' | 'fr') => void;
  setSidebarOpen: (open: boolean) => void;
  toggleSidebar: () => void;
  logout: () => void;
}

export const useAppStore = create<AppState>((set) => ({
  user: null,
  isLoading: false,
  isAuthenticated: false,
  locale: 'en',
  sidebarOpen: true,
  setUser: (user) => set({ user, isAuthenticated: !!user }),
  setLoading: (isLoading) => set({ isLoading }),
  setLocale: (locale) => set({ locale }),
  setSidebarOpen: (sidebarOpen) => set({ sidebarOpen }),
  toggleSidebar: () => set((state) => ({ sidebarOpen: !state.sidebarOpen })),
  logout: () => set({ user: null, isAuthenticated: false }),
}));

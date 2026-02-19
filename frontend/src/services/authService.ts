import { type UserLogin, type UserCreate, type UserResponse } from '@/types/user';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000/api/v1/auth';

export const authService = {
  async register(data: UserCreate): Promise<UserResponse> {
    const response = await fetch(`${API_URL}/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });

    if (!response.ok) {
      const error = await response.json();
      console.error('Registration error response:', error);
      throw new Error(error.detail || error.message || 'Registration failed');
    }

    return response.json();
  },

  async login(data: UserLogin): Promise<UserResponse | { require2fa: boolean; userId: string }> {
    const response = await fetch(`${API_URL}/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
      credentials: 'include', // Important for cookies
    });

    // 202 = 2FA required (backend returns { require2fa, userId })
    if (response.status === 202) {
      return response.json();
    }

    if (!response.ok) {
      const error = await response.json();
      console.error('Login error response:', error);
      throw new Error(error.detail || error.message || 'Login failed');
    }

    return response.json();
  },

  async logout(): Promise<void> {
    try {
      await fetch(`${API_URL}/logout`, {
        method: 'POST',
        credentials: 'include',
      });
    } catch {
      // Backend unreachable — that's okay, we still clear client-side state
    }
    // Always delete cookie client-side as fallback
    document.cookie = 'auth_token=; Max-Age=0; path=/;';
  },

  async getMe(): Promise<UserResponse> {
    const response = await fetch(`${API_URL}/me`, {
      method: 'GET',
      credentials: 'include',
    });

    if (!response.ok) {
      throw new Error('Not authenticated');
    }

    return response.json();
  },

  async deleteAccount(confirmation: string): Promise<void> {
    const response = await fetch(`${API_URL}/me`, {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ confirmation }),
      credentials: 'include',
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.detail || error.message || 'Failed to delete account');
    }

    // Backend returns 200 OK with message, but we just need to know it succeeded
    // Also clear client-side auth state
    document.cookie = 'auth_token=; Max-Age=0; path=/;';
  },
};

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

    if (!response.ok) {
        // Handle 202 for 2FA if needed, but the current backend returns 202 for 2FA
        if (response.status === 202) {
            return response.json();
        }
      const error = await response.json();
      console.error('Login error response:', error);
      throw new Error(error.detail || error.message || 'Login failed');
    }

    return response.json();
  },

  async logout(): Promise<void> {
    await fetch(`${API_URL}/logout`, {
      method: 'POST',
      credentials: 'include',
    });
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
};
